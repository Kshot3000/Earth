// The flat ground drawing: road widths, strip geometry and junction nodes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DRIVABLE, Paint, buildNodes, drawRoads, lineLength, miter, pointAt, roadWidth, trim } from '../src/worker/ground.js';

const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
const pair = (v) => v.map((x) => x + 0); // -0 is still 0

test('road widths follow the class, one-way majors narrow', () => {
  assert.equal(roadWidth({ cls: 'residential' }), 8.8);
  assert.equal(roadWidth({ cls: 'primary', oneway: 1 }), 8.4);
  assert.equal(roadWidth({ cls: 'primary', oneway: -1 }), 8.4);
  assert.equal(roadWidth({ cls: 'primary' }), 13.6);
  assert.equal(roadWidth({ cls: 'residential', oneway: 1 }), 8.8); // only trunk..tertiary narrow
  assert.equal(roadWidth({ cls: 'motorway', oneway: 1 }), 11.5);
  assert.equal(roadWidth({ cls: 'something_new' }), 5);
  assert.ok(DRIVABLE.test('residential') && DRIVABLE.test('driveway') && DRIVABLE.test('parking_aisle'));
  assert.ok(!DRIVABLE.test('footway') && !DRIVABLE.test('cycleway') && !DRIVABLE.test('rail'));
});

test('miter keeps the strip width round a bend and caps sharp corners', () => {
  assert.deepEqual(pair(miter([0, 0, 10, 0, 20, 0], 2)), [0, 1]); // straight east, right hand is +z
  assert.deepEqual(pair(miter([0, 0, 10, 0, 10, 10], 2)), [-1, 1]); // right angle: offset corner stays square
  const sharp = miter([0, 0, 10, 0, 10 - 8.66, 5], 2); // ~150 degree turn
  assert.ok(near(Math.hypot(...sharp), 1.8, 1e-6), `miter capped at 1.8, got ${sharp}`);
  assert.deepEqual(pair(miter([0, 0, 10, 0, 0, 0.1], 2)), [0, 1]); // hairpin falls back to the incoming normal
  assert.deepEqual(pair(miter([0, 0, 0, 10], 0)), [-1, 0]); // start point uses the first segment
  assert.deepEqual(pair(miter([0, 0, 0, 10], 2)), [-1, 0]); // end point uses the last
});

test('pointAt walks the line and clamps at the far end', () => {
  const p = [0, 0, 30, 0, 30, 40];
  assert.equal(lineLength(p), 70);
  assert.deepEqual(pointAt(p, 0), [0, 0, 1, 0]);
  assert.deepEqual(pointAt(p, 50), [30, 20, 0, 1]);
  assert.deepEqual(pointAt(p, 999), [30, 40, 0, 1]);
});

test('trim cuts both ends, keeps inner vertices, refuses to eat the line', () => {
  const p = [0, 0, 10, 0, 20, 0];
  assert.equal(trim(p, 0, 0), p);
  assert.deepEqual(trim(p, 5, 5), [5, 0, 10, 0, 15, 0]);
  assert.deepEqual(trim(p, 12, 2), [12, 0, 18, 0]);
  assert.equal(trim(p, 10, 10), null);
  assert.equal(trim(p, 19.9, 0), null); // 0.2 m of line is not a line
});

test('buildNodes joins roads at shared raw endpoints only', () => {
  const roads = [
    { cls: 'residential', pts: [0, 0, 100, 0], raw: [0, 0, 10, 0] },
    { cls: 'residential', pts: [100, 0, 100, 100], raw: [10, 0, 10, 10] },
    { cls: 'footway', pts: [100, 0, 100, 50], raw: [10, 0, 10, 5] },
  ];
  const nodes = buildNodes(roads);
  assert.equal(nodes.size, 3); // the footway makes no node
  const join = nodes.get('10,0');
  assert.equal(join.roads.length, 2);
  assert.deepEqual([join.x, join.z], [100, 0]);
  assert.deepEqual(join.roads.map((e) => [e.end, e.dx, e.dz]), [[1, -1, 0], [0, 0, 1]]);
  assert.equal(roads[0].len, 100);
  assert.equal(roads[0].width, 8.8);
  assert.equal(roads[2].drive, false);
  assert.equal(roads[2].ends, undefined);
});

test('Paint quads, discs and dashed strips land where they should', () => {
  const paint = new Paint();
  paint.quad(0, 0, 10, 0, 10, 10, 0, 10, [1, 2, 3, 255]);
  assert.equal(paint.n, 4);
  assert.deepEqual(paint.i, [0, 1, 2, 0, 2, 3]);
  paint.disc(0, 0, 5, [9, 9, 9, 255], 14);
  assert.equal(paint.n, 4 + 16); // centre plus a closed ring
  assert.equal(paint.i.length, 6 + 14 * 3);
  const dash = new Paint();
  dash.strip([0, 0, 100, 0], -1, 1, [7, 7, 7, 255], 0, 0, 3, 9); // centreline dashes
  assert.equal(dash.n, 9 * 4);
  assert.deepEqual(dash.p.slice(0, 8), [0, -1, 0, 1, 3, -1, 3, 1]);
  const done = dash.done();
  assert.ok(done.pos instanceof Float32Array && done.col instanceof Uint8Array && done.idx instanceof Uint32Array);
});

test('Paint polygon triangulates a hole without filling it', () => {
  const paint = new Paint();
  paint.polygon([[0, 0, 10, 0, 10, 10, 0, 10], [3, 3, 7, 3, 7, 7, 3, 7]], [5, 5, 5, 128]);
  let area = 0;
  for (let k = 0; k < paint.i.length; k += 3) {
    const [a, b, c] = [paint.i[k], paint.i[k + 1], paint.i[k + 2]].map((i) => [paint.p[i * 2], paint.p[i * 2 + 1]]);
    area += ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
  }
  assert.ok(near(Math.abs(area), 100 - 16, 1e-6), `painted area ${area}`);
});

test('drawRoads paints a signalised junction with crosswalks', () => {
  const mk = (pts, raw) => ({ cls: 'residential', level: 0, pts, raw });
  const roads = [
    mk([0, 500, 500, 500], [0, 50, 50, 50]),
    mk([500, 500, 1000, 500], [50, 50, 100, 50]),
    mk([500, 0, 500, 500], [50, 0, 50, 50]),
    mk([500, 500, 500, 1000], [50, 50, 50, 100]),
  ];
  const nodes = buildNodes(roads);
  nodes.get('50,50').signal = true;
  const paint = new Paint();
  drawRoads(paint, roads, nodes, true);
  assert.ok(paint.n > 500, `junction painted ${paint.n} vertices`);
  let white = 0;
  for (let k = 0; k < paint.c.length; k += 4) if (paint.c[k] === 214 && paint.c[k + 1] === 214) white++;
  assert.ok(white > 20, `crosswalk and stop-line vertices ${white}`);
  for (const r of roads) assert.ok(r.walk && r.back[0] >= 0 && r.back[1] >= 0);
});
