import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// A car stopped behind the player honks after about four seconds. The
// timer only ever accumulated, so two separate short waits — blocked,
// clear for a while, blocked again — added up and the second wait
// honked almost at once. Separate waits must not add up, and the quiet
// spell after a honk must run down while the road is clear.
register('./honk-timer-stubs.mjs', import.meta.url);
const { Traffic } = await import('../src/sim/traffic.js');

function rig() {
  const traffic = new Traffic({ edges: new Set(), nodes: new Map() }, { floor: () => 0 }, {});
  traffic.pool = [];
  const car = {
    e: { ctl: [0, 0], ids: [0, 0], speed: 30, w: 7 }, dir: 1,
    path: [0, 0, 0, 200], acc: [0, 200], s: 10, seg: 1,
    v: 0, wait: 0, roll: 0, type: 'sedan', color: 0, h: 0, steer: 0, pitch: 0,
    x: 0, y: 0, z: 10,
  };
  traffic.cars = [car];
  let honks = 0;
  traffic.onHonk = () => { honks++; };
  const player = { x: 0, y: 0, z: 15, r: 0.5, player: true };
  // Run `seconds` of frames; blocked puts the player 5 m ahead of the
  // stopped car, clear leaves the road empty. The car is reset to the
  // same spot each phase so only its honk timer carries over.
  const run = (seconds, blocked) => {
    car.s = 10; car.v = 0; car.x = 0; car.z = 10; car.h = 0;
    for (let t = 0; t < seconds; t += 0.1) {
      player.z = car.z + 5;
      traffic.update(0.1, { x: 0, z: 10 }, blocked ? [player] : [], 1, 1);
    }
    return honks;
  };
  return { run };
}

test('two separate short waits do not add up to a honk', () => {
  const { run } = rig();
  assert.equal(run(3, true), 0, 'first wait is under the honk time');
  run(2, false);
  assert.equal(run(3, true), 0, 'second wait starts its own four seconds');
});

test('a continuous wait still honks, and the quiet spell runs down', () => {
  const { run } = rig();
  assert.equal(run(5, true), 1, 'honks once after about four seconds');
  run(8, false);
  assert.equal(run(5, true), 2, 'after a clear spell the next wait honks on the same timing');
});
