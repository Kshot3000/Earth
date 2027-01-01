import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// Headings accumulate: yaw grows with every mouse orbit and h with every
// turn of the car, so the difference between them can pass several whole
// turns. The wrap used to be ((d + 5π) % 2π) − π, which only holds while
// d > −5π (JS % keeps the sign): orbit the camera three turns one way,
// then walk, and the player turned the long way round with an extra
// spin. three/models are stubbed by angle-wrap-stubs.mjs.
register('./angle-wrap-stubs.mjs', import.meta.url);
const { Player } = await import('../src/sim/player.js');

const world = { waterAt: () => null, floor: () => 0, collide: (x, z) => ({ x, z }), blocked: () => false };
const camera = { position: { set() {} }, up: { set() {} }, lookAt() {} };
const player = () => new Player({}, world, {}, camera);
const keys = { x: 0, y: 1, run: false, jump: false, lx: 0, ly: 0 };

test('walking turns the short way after the camera orbits three turns', () => {
  const p = player();
  p.h = 0; p.yaw = -6 * Math.PI + 0.5; // same view as yaw 0.5, three turns on
  p.walk(0.1, keys);
  assert.ok(Math.abs(p.h - 0.5) < 1e-9, `heading should settle on 0.5, got ${p.h}`);
});

test('walking still turns the short way within one turn', () => {
  const p = player();
  p.h = 0; p.yaw = -0.5;
  p.walk(0.1, keys);
  assert.ok(Math.abs(p.h + 0.5) < 1e-9, `heading should settle on -0.5, got ${p.h}`);
});

test('the driving camera aligns the short way after three orbits', () => {
  const p = player();
  p.mode = 'car'; p.type = 'sedan'; p.v = 10; p.h = 0; p.idle = 2;
  p.yaw = 6 * Math.PI - 0.5; // same view as yaw -0.5, three turns on
  const before = p.yaw;
  p.follow(0.1, keys);
  assert.ok(p.yaw > before, `camera should swing +0.5 toward the heading, moved ${p.yaw - before}`);
  assert.ok(p.yaw - before < 0.5, 'and not overshoot it');
});
