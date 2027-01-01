import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// exit() used to try only the two sides of the vehicle: if the first side
// was blocked it flipped to the other, without checking that one. Parked
// tight between two walls or fences, you stepped out inside the second
// wall. It now tries the corners and the front and back too, sides first
// as before. three/models are stubbed by exit-clear-side-stubs.mjs.
register('./exit-clear-side-stubs.mjs', import.meta.url);
const { Player } = await import('../src/sim/player.js');

const camera = { position: { set() {} }, up: { set() {} }, lookAt() {} };
// A sedan 1.84 m wide and 4.75 m long, heading north (h = 0, so forward
// is +z and the sides are at x = +/-1.62). `walls` decides what is solid.
const driver = (walls) => {
  const world = { waterAt: () => null, floor: () => 0, collide: (x, z) => ({ x, z }), blocked: walls };
  const p = new Player({ add() {}, remove() {} }, world, {}, camera);
  p.mode = 'car'; p.type = 'sedan'; p.model = { size: [1.84, 1.45, 4.75] };
  p.x = p.z = p.y = p.h = 0;
  return p;
};

test('a clear first side is still where you get out', () => {
  const p = driver(() => false);
  p.exit();
  assert.equal(p.mode, 'foot');
  assert.ok(Math.abs(p.x - 1.62) < 1e-9 && p.z === 0, `expected (1.62, 0), got (${p.x}, ${p.z})`);
});

test('one blocked side still flips to the other', () => {
  const p = driver((x) => x > 0.5);
  p.exit();
  assert.ok(Math.abs(p.x + 1.62) < 1e-9 && p.z === 0, `expected (-1.62, 0), got (${p.x}, ${p.z})`);
});

test('both sides blocked: out at a corner, not inside a wall', () => {
  // Walls along both sides of the car, clear past its bumpers.
  const p = driver((x, z) => Math.abs(x) > 0.5 && Math.abs(z) < 2.2);
  p.exit();
  assert.equal(p.mode, 'foot');
  assert.ok(!p.world.blocked(p.x, p.z, p.y), `stepped out inside a wall at (${p.x}, ${p.z})`);
  assert.ok(Math.abs(p.x) > 0.5 && Math.abs(p.z) > 2.2, `expected a corner past a bumper, got (${p.x}, ${p.z})`);
});

test('boxed in on every side but the back: out the back', () => {
  const p = driver((x, z) => z > -3);
  p.exit();
  assert.ok(p.x === 0 && p.z < -3, `expected behind the car, got (${p.x}, ${p.z})`);
});
