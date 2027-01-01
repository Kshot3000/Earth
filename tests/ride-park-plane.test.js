import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// A landed plane vanished through the menu: ride() (the Get around
// shortcuts) bypassed getOut() for planes, so landing, opening the
// menu and picking Walk or Sedan deleted the plane instead of leaving
// it parked like a car. ride() now goes through getOut() for a landed
// plane; airborne it keeps the old vanish, so nothing parks mid-air.
// main.js's imports are stubbed (ride-park-plane-stubs.mjs); the game
// object it leaves on window is driven directly.
register('./ride-park-plane-stubs.mjs', import.meta.url);
const el = () => ({ textContent: '', innerHTML: '', style: {}, classList: { add() {} } });
globalThis.window = globalThis;
globalThis.document = { getElementById: el, baseURI: 'http://localhost/', documentElement: { dataset: {} } };
globalThis.location = { search: '' };
globalThis.fetch = async () => { throw new Error('offline in tests'); };
await import('../src/main.js');
const game = globalThis.game;

function inPlane(air) {
  const tile = { parked: [], planes: [] };
  const added = [], entered = [];
  Object.assign(game, {
    models: { plane: 'plane-model', sedan: 'sedan-model' },
    scene: { add: (o) => added.push(o) },
    air: { parked: [] },
    audio: { burst() {}, start() {} },
    world: { tileAt: () => tile, nearestStreet: () => null, height: () => 0, tiles: new Map() },
    player: {
      x: 10, y: air ? 300 : 4, z: 20, h: 1.2, mode: 'plane', type: 'plane', color: 0xf2f2ee, air, v: 0,
      exit() { this.mode = 'foot'; this.x += 1.8; return { type: 'plane', color: this.color, x: 10, y: this.y, z: 20, h: this.h }; },
      leaveObject() { this.left = true; },
      place(x, z, h) { this.placed = [x, z, h]; },
      enter(type, model, color, x, z, h) { entered.push([type, x, z, h]); this.mode = 'car'; },
    },
  });
  return { tile, added, entered };
}

test('Walk from a landed plane leaves it parked', () => {
  const { tile, added } = inPlane(false);
  game.ride('foot');
  assert.equal(game.air.parked.length, 1);
  assert.equal(added.length, 1);
  assert.equal(tile.planes.length, 1);
  const o = game.air.parked[0];
  assert.deepEqual([o.position.x, o.position.y, o.position.z, o.rotation.y], [10, 4, 20, 1.2]);
  assert.equal(game.player.mode, 'foot');
});

test('Sedan from a landed plane parks it and sits in the car', () => {
  const { entered } = inPlane(false);
  game.ride('sedan');
  assert.equal(game.air.parked.length, 1);
  assert.equal(entered.length, 1);
  assert.equal(entered[0][0], 'sedan');
});

test('Walk while airborne parks nothing mid-air', () => {
  const { tile, added } = inPlane(true);
  game.ride('foot');
  assert.equal(game.air.parked.length, 0);
  assert.equal(added.length, 0);
  assert.equal(tile.planes.length, 0);
  assert.equal(game.player.mode, 'foot');
  assert.ok(game.player.placed);
});
