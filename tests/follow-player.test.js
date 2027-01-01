import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// A traffic car behind the player's car must follow it, not brake for it
// as if it were parked. The cars loop already leads with the other car's
// speed; the others loop (player + pedestrians) used to set the leader
// speed to zero unconditionally, so following the player at a steady
// speed meant braking hard. three/models/people are stubbed by
// follow-player-stubs.mjs; only the following logic runs here.
register('./follow-player-stubs.mjs', import.meta.url);
const { Traffic } = await import('../src/sim/traffic.js');

// One car at 8 m/s heading +z on a straight road, obstacle 18 m ahead.
function run(obstacle) {
  const net = { edges: new Set(), nodes: new Map() };
  const world = { floor: () => 0 };
  const t = new Traffic(net, world, {});
  t.scan = 10; t.pool = []; t.warm = true; // no spawning in this test
  const car = {
    e: { gone: false, speed: 36, ctl: [0, 0], ids: [0, 0] },
    dir: 1, path: [0, 0, 0, 200], acc: [0, 200], s: 0, seg: 1,
    x: 0, z: 0, y: 0, h: 0, v: 8, wait: 0, roll: 0, steer: 0, pitch: 0,
  };
  t.cars = [car];
  t.update(0.1, { x: 0, z: 0 }, [obstacle], 1, 1);
  return car.v;
}
const player = (v, fz) => ({ x: 0, z: 18, y: 0, r: 1.6, player: true, v, fx: 0, fz });

test('a car follows the player moving at the same speed', () => {
  assert.ok(run(player(8, 1)) > 7.9, 'should hold speed behind a moving player');
});

test('a car still brakes for a stopped player', () => {
  assert.ok(run(player(0, 1)) < 7.7, 'should brake behind a stopped player');
});

test('a car still brakes for the player coming the other way', () => {
  assert.ok(run(player(8, -1)) < 7.7, 'oncoming player is no leader to follow');
});

test('a car still brakes for a pedestrian ahead', () => {
  assert.ok(run({ x: 0, z: 18, y: 0 }) < 7.7, 'pedestrians count as stationary');
});
