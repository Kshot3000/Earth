import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesh } from '../src/worker/mesh.js';

const INFO = [0, 0, 0, 0], COL = [255, 255, 255];
// normals are stored scaled by 127, so read them back as unit vectors
const normalAt = (m, i) => m.nor.slice(i * 3, i * 3 + 3).map((v) => v / 127);
const near = (a, b, eps = 0.01) => Math.abs(a - b) < eps;

test('a cone narrowing to the top has normals tilted up, like a roof', () => {
  // the lighthouse roof cone: r 1.35 -> 0.1 over 1.1 m of height
  const m = new Mesh();
  m.tube(0, 0, 0, 1.35, 0.1, 1.1, INFO, COL, 16);
  const [nx, ny, nz] = normalAt(m, 0); // first ring vertex sits at +x
  assert.ok(ny > 0.7, `roof normal should point mostly up, got ny=${ny}`);
  assert.ok(near(Math.hypot(nx, ny, nz), 1), 'normal stays unit length');
  assert.ok(near(nx, Math.sqrt(1 - ny * ny)), 'the rest of the normal points outward');
  assert.equal(nz, 0);
});

test('a tube flaring out towards the top has normals tilted down', () => {
  // the lighthouse gallery flare: r 1.6 -> 2.4 over 0.5 m, an underside
  const m = new Mesh();
  m.tube(0, 0, 0, 1.6, 2.4, 0.5, INFO, COL, 16);
  const [, ny] = normalAt(m, 0);
  assert.ok(ny < -0.8, `flare normal should point mostly down, got ny=${ny}`);
});

test('a straight tube keeps purely horizontal normals', () => {
  const m = new Mesh();
  m.tube(0, 0, 0, 2, 2, 3, INFO, COL, 4);
  for (let i = 0; i < m.n; i++) assert.equal(normalAt(m, i)[1], 0);
  assert.deepEqual(normalAt(m, 0), [1, 0, 0]);
});
