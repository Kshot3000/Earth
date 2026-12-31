import test from 'node:test';
import assert from 'node:assert/strict';
import { REACH, beyond } from '../tools/unreal/beyond.mjs';
import { drape } from '../tools/unreal/drape.mjs';
import { borderMarks, borderPaint, onNeighbour, roadsAround } from '../tools/unreal/borders.mjs';

// The geometry helpers behind the Unreal export: the 60 km ring beyond the
// last tiles, road markings draped onto the terrain triangles, and the
// streets that reach over a tile border. Pure functions of their inputs, so
// they pin down exactly here; the export itself is covered elsewhere.

const verts = (mesh) => {
  const out = [];
  for (let i = 0; i < mesh.pos.length; i += 3) out.push([mesh.pos[i], mesh.pos[i + 1], mesh.pos[i + 2]]);
  return out;
};

test('beyond: flat dry rim gives a flat ring out to REACH, no water', () => {
  assert.equal(REACH, 60000);
  const { land, water } = beyond([0, 0], [[0, 0]], () => 10, 0, 1000);
  const p = verts(land);
  assert.equal(Math.min(...p.map((v) => v[0])), -REACH);
  assert.equal(Math.max(...p.map((v) => v[0])), 1000 + REACH);
  assert.ok(p.every((v) => v[1] === 10));
  assert.equal(water.idx.length, 0);
  // Nothing is drawn inside the tile itself.
  assert.equal(p.filter((v) => v[0] > 0 && v[0] < 1000 && v[2] > 0 && v[2] < 1000).length, 0);
  assert.ok(land.idx.every((i) => i < p.length));
});

test('beyond: rim heights are kept at the edge and even out to the dry mean', () => {
  // Height rises eastward: 10 at the west edge, 20 at the east.
  const { land } = beyond([0, 0], [[0, 0]], (x) => 10 + x / 100, 0, 1000);
  const p = verts(land);
  assert.ok(p.filter((v) => v[0] === 1000 && v[2] >= 0 && v[2] <= 1000).every((v) => Math.abs(v[1] - 20) < 1e-6));
  assert.ok(p.filter((v) => v[0] === 0 && v[2] >= 0 && v[2] <= 1000).every((v) => Math.abs(v[1] - 10) < 1e-6));
  // Far out both sides settle on the same flat land level (the rim mean, 10,
  // sampled along all four edges — east/west edges pull it to 15/5, so the
  // settled value sits between, identical on both sides).
  const east = new Set(p.filter((v) => v[0] === 1000 + REACH).map((v) => v[1].toFixed(4)));
  const west = new Set(p.filter((v) => v[0] === -REACH).map((v) => v[1].toFixed(4)));
  assert.equal(east.size, 1);
  assert.deepEqual([...east], [...west]);
  const flat = Number([...east][0]);
  assert.ok(flat > 10 && flat < 20);
});

test('beyond: a rim under water sinks to a lake bed and gets a water sheet', () => {
  const { land, water } = beyond([0, 0], [[0, 0]], () => -5, 0, 1000);
  const p = verts(land);
  assert.ok(p.every((v) => v[1] <= -2.5 && v[1] >= -5));
  // At the rim the real height is kept; far out the bed is waterLevel - 2.5.
  assert.ok(p.some((v) => Math.abs(v[1] + 5) < 1e-6));
  assert.ok(p.filter((v) => v[0] === -REACH).every((v) => Math.abs(v[1] + 2.5) < 1e-6));
  assert.ok(water.idx.length > 0);
  assert.ok(verts(water).every((v) => v[1] === 0));
});

test('beyond: no rim heights at all falls back to waterLevel + 5, dry', () => {
  const { land, water } = beyond([0, 0], [[0, 0]], () => null, 2, 1000);
  assert.ok(verts(land).every((v) => v[1] === 7));
  assert.equal(water.idx.length, 0);
});

test('beyond: an L-shaped map fills the missing corner', () => {
  const one = beyond([0, 0], [[0, 0]], () => 10, 0, 1000);
  const ell = beyond([0, 0], [[0, 0], [1, 0], [0, 1]], () => 10, 0, 1000);
  assert.ok(ell.land.idx.length > one.land.idx.length);
  // The missing south-east tile area is covered by ring vertices.
  assert.ok(verts(ell.land).some((v) => v[0] > 1000 && v[0] < 2000 && v[2] > 1000 && v[2] < 2000));
  assert.ok(verts(ell.land).every((v) => v[1] === 10));
});

// drape: sampler grid is (128+3)^2 with a one-cell apron; size 1280 => 10 m cells.
const flatGrid = (h) => new Float32Array(131 * 131).fill(h);
const mark = (pts, col = [200, 100, 50, 255]) => ({
  pos: new Float32Array(pts),
  col: new Uint8Array([...col, ...Array(8).fill(0)]),
  idx: new Uint32Array([0, 1, 2]),
});

test('drape: a flat marking is lifted 15 mm, painted, coloured from its first point', () => {
  const d = drape(mark([0, 0, 20, 0, 0, 20]), flatGrid(7), 1280, 128);
  assert.ok(d.idx.length > 3); // cut along the ground triangles, not one piece
  assert.ok(verts(d).every((v) => Math.abs(v[1] - 7.015) < 1e-6));
  for (let i = 0; i < d.nor.length; i += 3) assert.ok(Math.abs(d.nor[i]) < 1e-9 && d.nor[i + 1] === 1 && Math.abs(d.nor[i + 2]) < 1e-9);
  for (let i = 0; i < d.info.length; i += 4) assert.deepEqual([...d.info.slice(i, i + 4)], [23, 0, 0, 0]);
  for (let i = 0; i < d.col.length; i += 3) assert.deepEqual([...d.col.slice(i, i + 3)], [200, 100, 50]);
  // uv is the plan position.
  for (let i = 0, j = 0; i < d.pos.length; i += 3, j += 2) {
    assert.equal(d.uv[j], d.pos[i]);
    assert.equal(d.uv[j + 1], d.pos[i + 2]);
  }
});

test('drape: cutting preserves area and upward winding either way round', () => {
  const area = (d) => {
    let a = 0;
    for (let t = 0; t < d.idx.length; t += 3) {
      const p = [0, 1, 2].map((i) => [d.pos[d.idx[t + i] * 3], d.pos[d.idx[t + i] * 3 + 2]]);
      a += Math.abs((p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1])) / 2;
    }
    return a;
  };
  for (const pts of [[0, 0, 25, 0, 0, 25], [0, 0, 0, 25, 25, 0]]) {
    const d = drape(mark(pts), flatGrid(7), 1280, 128);
    assert.ok(Math.abs(area(d) - 312.5) < 1e-4);
    assert.ok([...d.nor].filter((_, i) => i % 3 === 1).every((y) => y > 0));
  }
});

test('drape: vertices follow the sampled slope and normals tilt with it', () => {
  const grid = new Float32Array(131 * 131);
  for (let j = 0; j < 131; j++) for (let i = 0; i < 131; i++) grid[j * 131 + i] = i; // rises 1 m per 10 m cell eastward
  const d = drape(mark([0, 0, 10, 0, 0, 10]), grid, 1280, 128);
  const p = verts(d);
  // Grid apron offset: height at plan x is 1 + x/10, plus the 15 mm lift.
  for (const v of p) assert.ok(Math.abs(v[1] - (1 + v[0] / 10 + 0.015)) < 1e-5);
  const n = [...d.nor.slice(0, 3)];
  assert.ok(Math.abs(n[0] + 0.0995) < 1e-3 && Math.abs(n[1] - 0.995) < 1e-3 && Math.abs(n[2]) < 1e-6);
});

test('drape: markings outside the tile are dropped', () => {
  const d = drape(mark([-50, -50, -40, -50, -50, -40]), flatGrid(7), 1280, 128);
  assert.equal(d.pos.length, 0);
  assert.equal(d.idx.length, 0);
});

// borders
const S = 1000;
const road = (pts, over = {}) => ({
  pts: new Float32Array(pts), raw: pts.slice(), cls: 'primary', width: 13.6, drive: 1, level: 0, ...over,
});
const mapsWith = (own, east) => (dx, dy) =>
  dx === 0 && dy === 0 && own ? own : dx === 1 && dy === 0 && east ? east : null;

test('roadsAround: neighbours shift into this tile, far roads are culled, flags set', () => {
  const roads = roadsAround(mapsWith(
    { buildings: [], roads: [road([400, 400, 600, 400]), road([-500, 100, -400, 100])] },
    { buildings: Array(200), roads: [road([-50, 500, 100, 500])] },
  ), S);
  assert.equal(roads.length, 2); // the road 400 m west of the border is culled
  const [own, neighbour] = roads;
  assert.deepEqual([...own.pts], [400, 400, 600, 400]);
  assert.equal(own.own, true);
  assert.equal(own.inner, true); // wholly more than 60 m from every border
  assert.equal(own.town, false);
  assert.deepEqual([...neighbour.pts], [950, 500, 1100, 500]);
  assert.equal(neighbour.own, false);
  assert.equal(neighbour.inner, false);
  assert.equal(neighbour.town, true); // >150 buildings next door
  assert.deepEqual(neighbour.seed, [-50, 500]); // seed stays in its own tile's metres
  assert.equal(neighbour.raw[0], -50 + 16384); // raw shifts by whole tiles of map steps
});

test('borderPaint: only border roads are painted, band is 16 m', () => {
  const innerOnly = borderPaint(roadsAround(mapsWith({ buildings: [], roads: [road([400, 400, 600, 400])] }, null), S));
  assert.equal(innerOnly.band, 16);
  assert.equal(innerOnly.pos.length, 0);
  const withNeighbour = borderPaint(roadsAround(mapsWith(
    { buildings: [], roads: [road([400, 400, 600, 400])] },
    { buildings: Array(200), roads: [road([-50, 500, 100, 500])] },
  ), S));
  assert.ok(withNeighbour.pos.length > 0 && withNeighbour.idx.length > 0);
  assert.ok(withNeighbour.idx.every((i) => i < withNeighbour.pos.length / 2));
});

test('borderMarks: neighbour markings reaching in are appended, own marks kept first', () => {
  const roads = roadsAround(mapsWith(
    { buildings: [], roads: [road([400, 400, 600, 400])] },
    { buildings: Array(200), roads: [road([-50, 500, 100, 500])] },
  ), S);
  const marks = {
    pos: new Float32Array([10, 10, 20, 10, 10, 20]),
    col: new Uint8Array(12).fill(3),
    idx: new Uint32Array([0, 1, 2]),
  };
  const joined = borderMarks(roads, marks, S);
  assert.deepEqual([...joined.pos.slice(0, 6)], [...marks.pos]);
  assert.deepEqual([...joined.idx.slice(0, 3)], [0, 1, 2]);
  assert.ok(joined.idx.length > 3);
  assert.ok(Math.min(...joined.idx.slice(3)) >= 3); // appended indices offset past own vertices
  assert.ok(Math.max(...joined.idx) < joined.pos.length / 2);
  assert.equal(joined.col.length, (joined.pos.length / 2) * 4);
});

test('onNeighbour: true on a neighbour street near the border, false inland and for rail', () => {
  const roads = roadsAround(mapsWith(null, { buildings: [], roads: [road([-50, 500, 100, 500], { cls: 'residential', width: 8.8 })] }), S);
  const on = onNeighbour(roads, S);
  assert.equal(on(990, 500), true);
  assert.equal(on(990, 503), true); // within half width + 0.3
  assert.equal(on(990, 510), false);
  assert.equal(on(500, 500), false); // more than 16 m from any border: not checked
  const rail = roadsAround(mapsWith(null, { buildings: [], roads: [road([-50, 500, 100, 500], { cls: 'rail', width: 3 })] }), S);
  assert.equal(onNeighbour(rail, S)(990, 500), false);
});
