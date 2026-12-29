import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Frame, lonLatToTile, tileToLonLat, sunPosition } from '../src/geo.js';
import { fromBaked, clipLine, splitAtJunctions } from '../src/worker/source.js';
import { buildTile } from '../src/worker/tile.js';
import { addBuilding, fitModel, foundation, rectangles, ringArea } from '../src/worker/buildings.js';
import { Mesh } from '../src/worker/mesh.js';
import { N, sampler } from '../src/worker/dem.js';
import { toScene } from '../src/weather.js';

const deg = Math.PI / 180;
test('tile maths round trips', () => {
  const [x, y] = lonLatToTile(-87.8152, 42.5836); const [lon, lat] = tileToLonLat(x, y); assert.ok(Math.abs(lon + 87.8152) < 1e-9 && Math.abs(lat - 42.5836) < 1e-9);
  const f = new Frame(-87.8152, 42.5836), [ex, ez] = f.toWorld(-87.8152, 42.5926); assert.ok(Math.abs(ex) < 1e-6); assert.ok(Math.abs(ez + 1002) < 5, `1 km north is ${ez}`);
});
test('the sun is where an almanac puts it', () => {
  const s = sunPosition(new Date('2026-06-21T17:52:00Z'), -87.8152, 42.5836); // solar noon in Kenosha
  assert.ok(Math.abs(s.el / deg - (90 - 42.5836 + 23.43)) < 0.3); assert.ok(Math.abs(s.az / deg - 180) < 2);
  assert.ok(sunPosition(new Date('2026-12-28T06:00:00Z'), -87.8152, 42.5836).el < -60 * deg);
});
test('lines are cut at the tile edge', () => {
  const out = clipLine([[-100, 50], [100, 50], [100, -50], [200, -50], [200, 50]], 1000); assert.equal(out.length, 2); assert.deepEqual(out[0][0], [0, 50]); assert.deepEqual(out[1][0], [200, 0]);
});
test('streets that touch become a junction', () => {
  const out = splitAtJunctions([{ cls: 'residential', level: 0, pts: [[0, 500], [1000, 500]] }, { cls: 'residential', level: 0, pts: [[500, 503], [500, 1000]] }]);
  assert.equal(out.length, 3); assert.equal(out.filter((l) => l.pts.some(([x, y]) => x === 500 && y === 500)).length, 3);
});
test('an L-shaped house is covered by two roofs', () => {
  const r = rectangles([0, 0, 12, 0, 12, 6, 6, 6, 6, 14, 0, 14]); assert.equal(r.rects.length, 2); assert.ok(r.cover > 0.99);
});
test('weather codes set the scene', () => {
  const s = toScene({ weather_code: 73, cloud_cover: 40, snow_depth: 0.1, visibility: 20000, wind_speed_10m: 36, wind_direction_10m: 270 }); assert.ok(s.snow > 0 && s.rain === 0 && s.cloud >= 0.85 && s.ground === 1); assert.ok(s.wind[0] > 9.9 && Math.abs(s.wind[1]) < 0.01, 'a west wind blows east');
});
for (const id of ['4193/6046', '4194/6045', '4195/6046', '4196/6044']) test(`Kenosha tile ${id} builds cleanly`, () => {
  const S = 1801, [x, y] = id.split('/').map(Number), f = fromBaked(JSON.parse(fs.readFileSync(new URL(`../public/data/us/wi/kenosha/14/${id}.json`, import.meta.url))), S), g = new Float32Array((N + 3) ** 2).fill(180), t = buildTile(f, g, S, x, y, { waterLevel: 176.3, lat: 42.58 });
  for (const b of [...t.buildings, t.decks]) { assert.ok(!b.pos.some(Number.isNaN)); assert.ok(b.idx.every((i) => i < b.pos.length / 3)); } assert.ok(!t.pave.pos.some(Number.isNaN)); for (const s of t.solids) assert.ok(ringArea(s.ring) > 0 && s.top > s.base);
  const keys = new Map(); for (const e of t.edges) for (const k of [e.a, e.b]) keys.set(k, (keys.get(k) || 0) + 1); if (t.edges.length > 50) assert.ok([...keys.values()].filter((v) => v > 2).length > t.edges.length * 0.15, 'streets connect');
});
test('a building no roof fits still builds', () => { // Paris has footprints with too many corners to split into roofs
  const ring = []; for (let k = 0; k < 64; k++) ring.push(Math.cos((k / 64) * 6.283) * 25 + 50, Math.sin((k / 64) * 6.283) * 25 + 50);
  assert.equal(rectangles(ring).rects.length, 0); for (const kind of ['house', 'church', 'garage']) addBuilding(new Mesh(), { kind, ring, h: 0, min: 0 }, () => 0, null, 5);
});
test('a delivered house stands on a footprint of its size, facing the street', () => {
  const m = fitModel({ kind: 'house', ring: [0, 0, 8, 0, 8, 13, 0, 13], h: 0 }, () => 5, [0, 1], 1, { bungalow: [8, 6.2, 13] }); assert.equal(m.name, 'bungalow'); assert.ok(Math.abs(m.x - 4) < 1e-6 && Math.abs(m.z - 6.5) < 1e-6 && Math.abs(m.h) < 1e-6 && m.y === 5);
  assert.equal(fitModel({ kind: 'house', ring: [0, 0, 20, 0, 20, 13, 0, 13], h: 0 }, () => 5, [0, 1], 1, { bungalow: [8, 6.2, 13] }), null);
});
test('an L-shaped lot gets the L-shaped house, mirrored when the wing is on the left', () => {
  const sizes = { house_l_ranch: [16, 5, 16], ranch_house: [16, 5, 16] }, fit = (ring) => fitModel({ kind: 'house', ring, h: 0 }, () => 5, [0, 1], 1, sizes);
  const right = fit([0, 0, 16, 0, 16, 16, 9, 16, 9, 9, 0, 9]), left = fit([0, 0, 16, 0, 16, 9, 7, 9, 7, 16, 0, 16]);
  assert.equal(right.name, 'house_l_ranch'); assert.equal(right.mirror, false); assert.equal(left.name, 'house_l_ranch'); assert.equal(left.mirror, true); assert.equal(fit([0, 0, 16, 0, 16, 16, 0, 16]).name, 'ranch_house');
});
test('height lookup matches grid corners', () => { const g = new Float32Array((N + 3) ** 2).map((_, i) => i % 97), H = sampler(g, 1280); assert.equal(H(10, 20), g[3 * (N + 3) + 2]); });

test('buildings look the same wherever the player starts, and boats float at the docks', () => {
  const id = '4195/6045', [x, y] = id.split('/').map(Number), g = new Float32Array((N + 3) ** 2).fill(177), raw = JSON.parse(fs.readFileSync(new URL(`../public/data/us/wi/kenosha/14/${id}.json`, import.meta.url)));
  const models = Object.fromEntries(JSON.parse(fs.readFileSync(new URL('../public/models/manifest.json', import.meta.url))).models.map((m) => [m.name, m.size]));
  const [a, b] = [1801, 1801.3].map((S) => buildTile(fromBaked(raw, S), g.slice(), S, x, y, { waterLevel: 176.3, lat: 42.6, models }));
  assert.ok(a.models.length > 100); const A = new Set(a.models.map((m) => m.seed)), same = b.models.filter((m) => A.has(m.seed)).length; assert.ok(same > b.models.length * 0.98, `${same} of ${b.models.length}`);
  const boats = a.misc.filter((m) => /boat/.test(m.kind)); assert.ok(boats.length > 50); for (const m of boats) assert.ok(Math.abs(m.y - 175.85) < 0.01);
});

test('a house on a slope has its floor at the street and a foundation below it that faces outward', () => {
  const ring = [0, 0, 8, 0, 8, 13, 0, 13], H = (x, z) => 5 + z * 0.08, sizes = { bungalow: [8, 6.2, 13] };
  const fit = fitModel({ kind: 'house', ring, h: 0 }, H, [0, 1], 1, sizes), down = fitModel({ kind: 'house', ring, h: 0 }, H, [0, -1], 1, sizes);
  assert.ok(Math.abs(fit.y - H(0, 13)) < 0.1, 'street above: the floor is level with it'); assert.ok(down.y >= H(0, 13) - 0.61 && down.y < H(0, 13) - 0.4, 'street below: the back stands in the slope');
  assert.equal(fitModel({ kind: 'house', ring, h: 0 }, (x, z) => z * 0.2, [0, 1], 1, sizes), null, 'too steep');
  for (const r of [ring, [0, 13, 8, 13, 8, 0, 0, 0]]) {
    const m = new Mesh(); foundation(m, r, fit); assert.equal(m.idx.length, 24);
    for (let i = 0; i < m.idx.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => m.pos.slice(m.idx[i + k] * 3, m.idx[i + k] * 3 + 3)), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), nx = u[1] * w[2] - u[2] * w[1], nz = u[0] * w[1] - u[1] * w[0];
      assert.ok(nx * ((a[0] + b[0] + c[0]) / 3 - 4) + nz * ((a[2] + b[2] + c[2]) / 3 - 6.5) > 0, 'a wall faces inward');
    }
    for (let i = 0; i < m.pos.length; i += 3) assert.ok(m.pos[i] > 0.3 && m.pos[i] < 7.7 && m.pos[i + 2] > 0.3 && m.pos[i + 2] < 12.7);
  }
});
