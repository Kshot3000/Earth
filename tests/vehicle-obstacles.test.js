import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// A vehicle the player can bump into is a row of obstacle circles along
// its length. The row used to be three circles at +/-1.35 m whatever the
// vehicle, so a traffic bus (11.8 m long, ends at +/-5.9 m) was only
// solid out to about +/-2.3 m and its front and rear halves could be
// driven through; a van or pickup lost its ends the same way. The row
// now spreads along the model's own length. main.js's imports are
// stubbed (vehicle-obstacles-stubs.mjs); the game object it leaves on
// window is driven directly.
register('./vehicle-obstacles-stubs.mjs', import.meta.url);
const el = () => ({ textContent: '', innerHTML: '', style: {}, classList: { add() {} } });
globalThis.window = globalThis;
globalThis.document = { getElementById: el, baseURI: 'http://localhost/', documentElement: { dataset: {} } };
globalThis.location = { search: '' };
globalThis.fetch = async () => { throw new Error('offline in tests'); };
await import('../src/main.js');
const game = globalThis.game;
game.player = { x: 0, z: 0 };
game.models = {
  sedan: { size: [1.84, 1.45, 4.75] },
  van: { size: [2, 2.5, 5.9] },
  bus: { size: [2.54, 3, 11.8] },
};
const tile = (parked) => new Map([['t', { ready: true, x: -100, z: -100, S: 200, trees: [], lamps: [], signals: [], parked }]]);

test('a traffic bus is solid along its whole length', () => {
  game.world = { tiles: new Map() };
  game.traffic = { cars: [{ x: 0, z: 0, h: 0, type: 'bus', v: 0 }] };
  const zs = game.obstacles().map((o) => o.z).sort((a, b) => a - b);
  assert.ok(zs[0] <= -4.9, `rear circle at ${zs[0]}, bus rear is -5.9`);
  assert.ok(zs[zs.length - 1] >= 4.9, `front circle at ${zs[zs.length - 1]}, bus front is 5.9`);
  for (let i = 1; i < zs.length; i++) assert.ok(zs[i] - zs[i - 1] <= 1.9, 'no gap a car circle can slip through');
});

test('a parked van keeps its ends, a sedan stays a short row', () => {
  game.traffic = { cars: [] };
  game.world = { tiles: tile([{ x: 0, z: 0, h: 0, type: 'van' }]) };
  let zs = game.obstacles().map((o) => o.z);
  assert.ok(Math.max(...zs) >= 2 && Math.min(...zs) <= -2, `van circles ${zs}`);
  game.world = { tiles: tile([{ x: 0, z: 0, h: 0, type: 'sedan' }]) };
  zs = game.obstacles().map((o) => o.z);
  assert.ok(Math.max(...zs) <= 1.6 && Math.min(...zs) >= -1.6, `sedan circles ${zs}`);
  assert.ok(zs.length >= 3);
});

test('bicycles and far vehicles still add no obstacles', () => {
  game.world = { tiles: tile([{ x: 0, z: 0, h: 0, type: 'bicycle' }, { x: 40, z: 0, h: 0, type: 'van' }]) };
  game.traffic = { cars: [{ x: 40, z: 0, h: 0, type: 'bus', v: 0 }] };
  assert.equal(game.obstacles().length, 0);
});
