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

import { tileMetres, moonPosition, rng, hash2, isDry, Z } from '../src/geo.js';
import { toScene as sceneOf, fallbackWeather, PRESETS, CODES } from '../src/weather.js';
test('tile maths at the edges of the map', () => {
  assert.deepEqual(lonLatToTile(0, 0), [2 ** (Z - 1), 2 ** (Z - 1)]); // equator/Greenwich is the middle tile corner
  const [wx, wy] = lonLatToTile(-180, 85.05112878), [ex, ey] = lonLatToTile(180, -85.05112878);
  assert.equal(wx, 0); assert.ok(Math.abs(wy) < 1e-4, `mercator north limit y=${wy}`);
  assert.equal(ex, 2 ** Z); assert.ok(Math.abs(ey - 2 ** Z) < 1e-4, `mercator south limit y=${ey}`);
  for (const [lon, lat] of [[179.9, -16.8], [-179.9, 65], [0, -85], [139.7, 35.7]]) {
    const [x, y] = lonLatToTile(lon, lat), [lo, la] = tileToLonLat(x, y);
    assert.ok(Math.abs(lo - lon) < 1e-9 && Math.abs(la - lat) < 1e-9, `round trip ${lon},${lat}`);
  }
  assert.ok(Math.abs(tileMetres(60) * 2 - tileMetres(0)) < 1e-6, 'a tile at 60 degrees is half as wide');
});
test('a frame round-trips and east is +x, south is +z', () => {
  const f = new Frame(139.7, 35.7), [x, z] = f.toWorld(139.71, 35.69), [lon, lat] = f.toLonLat(x, z);
  assert.ok(x > 0 && z > 0, 'east and south of the origin');
  assert.ok(Math.abs(lon - 139.71) < 1e-9 && Math.abs(lat - 35.69) < 1e-9);
  assert.deepEqual(f.toWorld(139.7, 35.7), [0, 0]);
});
test('the sun circles the pole without setting in June', () => {
  for (const h of [0, 6, 12, 18]) {
    const s = sunPosition(new Date(`2026-06-21T${String(h).padStart(2, '0')}:00:00Z`), 0, 90);
    assert.ok(Math.abs(s.el / deg - 23.44) < 0.5, `pole elevation at ${h}Z is ${s.el / deg}`);
    assert.ok(s.az >= 0 && s.az < 2 * Math.PI);
  }
  assert.ok(sunPosition(new Date('2026-12-21T12:00:00Z'), 0, 90).el < -23 * deg, 'polar night in December');
});
test('the moon phase matches known new and full moons', () => {
  const full = moonPosition(new Date('2026-01-03T10:00:00Z'), 0, 0).phase; // full moon 3 Jan 2026
  const fresh = moonPosition(new Date('2026-01-18T19:00:00Z'), 0, 0).phase; // new moon 18 Jan 2026
  assert.ok(Math.abs(full - 0.5) < 0.05, `full phase ${full}`);
  assert.ok(fresh > 0.95 || fresh < 0.05, `new phase ${fresh}`);
});
test('the seeded random and hash are stable and in range', () => {
  const a = rng(42), b = rng(42), seq = [a(), a(), a()];
  assert.deepEqual(seq, [b(), b(), b()]); assert.ok(seq.every((v) => v >= 0 && v < 1));
  assert.notEqual(rng(43)(), seq[0]);
  assert.equal(hash2(1, 2), hash2(1, 2)); assert.notEqual(hash2(1, 2), hash2(2, 1));
  assert.ok(Number.isInteger(hash2(-5, -7)) && hash2(-5, -7) >= 0);
});
test('dry-region boxes cover the Sahara and outback, not Kenosha', () => {
  assert.ok(isDry(20, 25) && isDry(133, -25) && isDry(-110, 35));
  assert.ok(!isDry(-87.8152, 42.5836) && !isDry(0, 0));
});
test('fog, storms and unknown codes set the scene safely', () => {
  assert.equal(sceneOf({ weather_code: 45, visibility: 20000 }).visibility, 900, 'fog caps visibility');
  assert.equal(sceneOf({ weather_code: 48, visibility: 100 }).visibility, 150, 'visibility floor');
  const storm = sceneOf({ weather_code: 95, cloud_cover: 10 });
  assert.ok(storm.storm === 1 && storm.rain === 1 && storm.cloud >= 0.85 && storm.wet === 1);
  assert.equal(sceneOf({ weather_code: 4 }).label, 'Fair', 'unknown code still labels');
  assert.equal(sceneOf({}).code, 1, 'missing code defaults to mostly clear');
  for (const code of Object.keys(CODES)) assert.equal(sceneOf({ weather_code: +code }).label, CODES[code]);
});
test('wind direction is where it blows from', () => {
  const north = sceneOf({ wind_direction_10m: 0, wind_speed_10m: 36 }).wind; // from the north: blows south (+z)
  const east = sceneOf({ wind_direction_10m: 90, wind_speed_10m: 36 }).wind; // from the east: blows west (-x)
  assert.ok(Math.abs(north[0]) < 0.01 && Math.abs(north[1] - 10) < 0.01);
  assert.ok(Math.abs(east[0] + 10) < 0.01 && Math.abs(east[1]) < 0.01);
});
test('presets and the offline fallback stay usable', () => {
  for (const [name, p] of Object.entries(PRESETS)) assert.ok(sceneOf(p).label, name);
  assert.ok(sceneOf(PRESETS.rain).rain > 0 && sceneOf(PRESETS.snow).snow > 0 && sceneOf(PRESETS.fog).visibility <= 900);
  assert.equal(fallbackWeather(-87.8152).offset, -6 * 3600);
  assert.equal(fallbackWeather(179).offset, 12 * 3600);
  assert.equal(fallbackWeather(0).live, false);
});
