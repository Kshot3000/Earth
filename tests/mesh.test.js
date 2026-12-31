// The growing vertex buffers every solid in a tile is built into.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesh } from '../src/worker/mesh.js';

const INFO = [7, 1, 2, 3], COL = [10, 20, 30];
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

test('v appends one vertex to every buffer and returns its index', () => {
  const m = new Mesh();
  assert.equal(m.n, 0);
  assert.equal(m.v(1, 2, 3, 0, 1, 0, 0.25, 0.5, INFO, COL), 0);
  assert.equal(m.v(4, 5, 6, 1, 0, 0, 1, 1, INFO, COL), 1);
  assert.equal(m.n, 2);
  assert.deepEqual(m.pos, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(m.nor, [0, 127, 0, 127, 0, 0]); // normals stored scaled by 127
  assert.deepEqual(m.uv, [0.25, 0.5, 1, 1]);
  assert.deepEqual(m.info, [...INFO, ...INFO]);
  assert.deepEqual(m.col, [...COL, ...COL]);
});

test('face fans a quad, derives the normal and runs uv in metres', () => {
  const m = new Mesh();
  m.face([[0, 0, 0], [4, 0, 0], [4, 3, 0], [0, 3, 0]], INFO, COL);
  assert.equal(m.n, 4);
  assert.deepEqual(m.idx, [0, 1, 2, 0, 2, 3]);
  assert.deepEqual(m.uv, [0, 0, 4, 0, 4, 3, 0, 3]); // width 4, height 3, in metres
  for (let i = 0; i < 4; i++) assert.deepEqual(m.nor.slice(i * 3, i * 3 + 3), [0, 0, 127]);
});

test('face winding flips the normal, and extra corners fan from the first', () => {
  const m = new Mesh();
  m.face([[0, 0, 0], [0, 3, 0], [4, 3, 0], [4, 0, 0]], INFO, COL); // reversed order
  assert.deepEqual(m.nor.slice(0, 3), [0, 0, -127]);
  const p = new Mesh();
  p.face([[0, 0, 0], [2, 0, 0], [3, 1, 0], [1, 2, 0], [-1, 1, 0]], INFO, COL, [[0, 0], [2, 0], [3, 1], [1, 2], [-1, 1]]); // >4 corners need their own uv
  assert.equal(p.n, 5);
  assert.deepEqual(p.idx, [0, 1, 2, 0, 2, 3, 0, 3, 4]);
});

test('face honours supplied uv and a degenerate face gets a zero normal, not NaN', () => {
  const m = new Mesh();
  m.face([[0, 0, 0], [1, 0, 0], [1, 1, 0]], INFO, COL, [[5, 6], [7, 6], [7, 8]]);
  assert.deepEqual(m.uv, [5, 6, 7, 6, 7, 8]);
  const d = new Mesh();
  d.face([[1, 1, 1], [1, 1, 1], [1, 1, 1]], INFO, COL);
  assert.deepEqual(d.nor, [0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.ok(d.pos.every(Number.isFinite));
});

test('box is five faces standing on y, six with a bottom, sized w x h x d', () => {
  const m = new Mesh();
  m.box(10, 2, -5, 4, 3, 6, 1, 0, INFO, COL);
  assert.equal(m.n, 20); assert.equal(m.idx.length, 30);
  const xs = [], ys = [], zs = [];
  for (let i = 0; i < m.n; i++) { xs.push(m.pos[i * 3]); ys.push(m.pos[i * 3 + 1]); zs.push(m.pos[i * 3 + 2]); }
  assert.deepEqual([Math.min(...xs), Math.max(...xs)], [8, 12]);
  assert.deepEqual([Math.min(...ys), Math.max(...ys)], [2, 5]);
  assert.deepEqual([Math.min(...zs), Math.max(...zs)], [-8, -2]);
  const b = new Mesh();
  b.box(0, 0, 0, 2, 2, 2, 1, 0, INFO, COL, true);
  assert.equal(b.n, 24); assert.equal(b.idx.length, 36);
});

test('box turns with its direction and its top face points up', () => {
  const m = new Mesh();
  m.box(0, 0, 0, 4, 1, 2, 0, 1, INFO, COL); // local x now along +z, so depth lies along x
  const xs = [], zs = [];
  for (let i = 0; i < m.n; i++) { xs.push(m.pos[i * 3]); zs.push(m.pos[i * 3 + 2]); }
  assert.deepEqual([Math.min(...xs), Math.max(...xs)], [-1, 1]);
  assert.deepEqual([Math.min(...zs), Math.max(...zs)], [-2, 2]);
  // last face added is the top: its four normals are +y
  for (let i = 16; i < 20; i++) assert.deepEqual(m.nor.slice(i * 3, i * 3 + 3), [0, 127, 0]);
});

test('tube tapers, closes its seam with a duplicate ring and wraps uv round', () => {
  const m = new Mesh();
  m.tube(0, 1, 0, 2, 1, 3, INFO, COL, 4);
  assert.equal(m.n, 10); // (4 + 1) rings of two, seam duplicated
  assert.equal(m.idx.length, 24); // two triangles per segment
  // first and last ring share a position (the seam), at the base radius
  assert.deepEqual(m.pos.slice(0, 3), [2, 1, 0]);
  assert.ok(near(m.pos[24], 2, 1e-5) && near(m.pos[26], 0, 1e-5));
  // top ring is the smaller radius, one height up
  assert.deepEqual(m.pos.slice(3, 6), [1, 4, 0]);
  assert.ok(near(m.uv[m.uv.length - 2], 6.283 * 2, 1e-9)); // u runs the base circumference
  assert.equal(m.uv[m.uv.length - 1], 3);
});

test('done freezes the buffers into typed arrays of matching lengths', () => {
  const m = new Mesh();
  m.box(0, 0, 0, 1, 1, 1, 1, 0, INFO, COL, true);
  const d = m.done();
  assert.ok(d.pos instanceof Float32Array && d.uv instanceof Float32Array && d.info instanceof Float32Array);
  assert.ok(d.nor instanceof Int8Array && d.col instanceof Uint8Array && d.idx instanceof Uint32Array);
  assert.equal(d.pos.length, 72); assert.equal(d.nor.length, 72);
  assert.equal(d.uv.length, 48); assert.equal(d.info.length, 96); assert.equal(d.col.length, 72);
  assert.equal(d.idx.length, 36);
  assert.ok(Math.max(...d.idx) < 24);
});
