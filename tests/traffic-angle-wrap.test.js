import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// Car and pedestrian headings accumulate turn by turn and are never
// renormalised, so after about two net turns the same way round blocks
// the heading difference passes the old wraps' range: turnTo used
// ((b - a + 3π) % 2π) − π and the steer ((h - c.h + 9.42) % 6.283) −
// 3.14159, and JS % keeps the sign, so both returned the long way round
// — the car turned away from its road heading with the wheels steered
// the wrong way, and a pedestrian turned away from whoever they were
// talking to. Same defect class as player.js (#255). three/models/
// people are stubbed by traffic-angle-wrap-stubs.mjs.
register('./traffic-angle-wrap-stubs.mjs', import.meta.url);
const { Traffic, Pedestrians } = await import('../src/sim/traffic.js');

// One car heading 0.5 rad off its road, after `turns` whole turns of
// accumulated heading. Returns the car after one update.
function car(turns) {
  const net = { edges: new Set(), nodes: new Map() };
  const t = new Traffic(net, { floor: () => 0 }, {});
  t.scan = 10; t.pool = []; t.warm = true; // no spawning in this test
  const c = {
    e: { gone: false, speed: 36, ctl: [0, 0], ids: [0, 0] },
    dir: 1, path: [0, 0, Math.sin(0.5) * 200, Math.cos(0.5) * 200], acc: [0, 200], s: 0, seg: 1,
    x: 0, z: 0, y: 0, h: turns * 2 * Math.PI, v: 8, wait: 0, roll: 0, steer: 0, pitch: 0,
  };
  t.cars = [c];
  t.update(0.1, { x: 0, z: 0 }, [], 1, 1);
  return c;
}

test('a car turns toward its road after two whole turns of heading', () => {
  const c = car(2);
  assert.ok(c.h > 4 * Math.PI, `heading should turn +0.5 toward the road, got ${c.h - 4 * Math.PI}`);
  assert.ok(c.steer > 0, `wheels should steer toward the road, got ${c.steer}`);
});

test('a car still turns toward its road within one turn', () => {
  const c = car(0);
  assert.ok(c.h > 0 && c.h <= 0.5, `heading should turn +0.5 toward the road, got ${c.h}`);
  assert.ok(c.steer > 0, `wheels should steer toward the road, got ${c.steer}`);
});

test('a pedestrian turns toward who they are talking to after two whole turns', () => {
  const net = { edges: new Set(), nodes: new Map() };
  const world = { floor: () => 0, blocked: () => false, collide: (x, z) => ({ x, z }) };
  const peds = new Pedestrians(net, world);
  peds.scan = 10; peds.pool = []; peds.age = 10; // no spawning in this test
  const p = {
    e: { gone: false, len: 100, p: new Float64Array([0, 0, 0, 100]), w: 8, walk: true },
    x: 0, z: 0, y: 0, h: 4 * Math.PI, talk: true, wave: 0, stride: 0, phase: 0, v: 1.2,
  };
  peds.list = [p];
  // The player stands 0.5 rad off the pedestrian's facing.
  peds.update(0.1, { x: Math.sin(0.5) * 10, z: Math.cos(0.5) * 10 }, 1, []);
  assert.ok(p.h > 4 * Math.PI, `pedestrian should turn +0.5 toward the player, got ${p.h - 4 * Math.PI}`);
});
