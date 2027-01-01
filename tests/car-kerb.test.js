import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// The Get around menu car spawn (ride() in src/main.js) and the quest
// kerb (kerb() in src/sim/quests.js) picked the nearest edge excluding
// only motorway/alley, so both could land on a footway, track, railway
// or tram line: a menu Sedan could spawn on the rails, and a ride or
// parcel kerb could sit where a car cannot go. Cars now need a road a
// car can use; a bicycle may still start on a footpath.
// main.js's imports are stubbed (car-kerb-stubs.mjs); the game object
// it leaves on window is driven directly, capturing the edge filter
// ride() hands to nearestStreet.
register('./car-kerb-stubs.mjs', import.meta.url);
const el = () => ({ textContent: '', innerHTML: '', style: {}, classList: { add() {} } });
globalThis.window = globalThis;
globalThis.document = { getElementById: el, baseURI: 'http://localhost/', documentElement: { dataset: {} } };
globalThis.location = { search: '' };
globalThis.fetch = async () => { throw new Error('offline in tests'); };
globalThis.localStorage = { getItem: () => '{}', setItem: () => {} };
await import('../src/main.js');
const game = globalThis.game;
const { Quests } = await import('../src/sim/quests.js');

function rideFilter(kind) {
  let filter = null;
  Object.assign(game, {
    models: { sedan: 'sedan-model', bicycle: 'bike-model' },
    audio: { burst() {}, start() {} },
    world: {
      tileAt: () => ({ parked: [] }),
      nearestStreet: (x, z, reach, testFn) => { filter = testFn; return null; },
      height: () => 0, tiles: new Map(),
    },
    player: {
      x: 0, y: 0, z: 0, h: 0, mode: 'foot', v: 0,
      place() {}, leaveObject() {},
      enter(type) { this.mode = type === 'bicycle' ? 'bike' : 'car'; },
    },
  });
  game.ride(kind);
  return filter;
}

test('a menu car spawns only on roads a car can use', () => {
  const f = rideFilter('sedan');
  for (const cls of ['residential', 'tertiary', 'service', 'driveway', 'parking_aisle', 'primary_link'])
    assert.equal(f({ cls }), true, cls);
  for (const cls of ['motorway', 'alley', 'footway', 'track', 'rail', 'tram'])
    assert.equal(f({ cls }), false, cls);
});

test('a menu bicycle may start on a footpath, never on the rails', () => {
  const f = rideFilter('bicycle');
  assert.equal(f({ cls: 'footway' }), true);
  assert.equal(f({ cls: 'track' }), true);
  assert.equal(f({ cls: 'rail' }), false);
  assert.equal(f({ cls: 'tram' }), false);
  assert.equal(f({ cls: 'motorway' }), false);
});

test('the quest kerb is on a road a car can reach', () => {
  let filter = null;
  const q = new Quests({
    ui: { job() {}, goodwill() {} }, audio: { blip() {} },
    world: { nearestStreet: (x, z, reach, testFn) => { filter = testFn; return { x: 1, z: 2 }; } },
  });
  assert.deepEqual(q.kerb({ x: 0, z: 0 }), { x: 1, z: 2 });
  for (const cls of ['residential', 'service', 'alley'])
    assert.equal(filter({ cls }), true, cls);
  for (const cls of ['motorway', 'footway', 'track', 'rail', 'tram'])
    assert.equal(filter({ cls }), false, cls);
});
