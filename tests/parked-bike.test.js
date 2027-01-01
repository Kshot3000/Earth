import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// A parked bicycle was never drawn: draw() only sent TRAFFIC types to
// the Fleet, and the bikes group it created was never filled. Getting
// off a bike left it invisible, though walking up to the spot still
// offered "Ride this bike". main.js's imports are stubbed
// (parked-bike-stubs.mjs); the game object it leaves on window is
// driven directly.
register('./parked-bike-stubs.mjs', import.meta.url);
const el = () => ({ textContent: '', innerHTML: '', style: {}, classList: { add() {} } });
globalThis.window = globalThis;
globalThis.document = { getElementById: el, baseURI: 'http://localhost/', documentElement: { dataset: {} } };
globalThis.location = { search: '' };
globalThis.fetch = async () => { throw new Error('offline in tests'); };
await import('../src/main.js');
const game = globalThis.game;
const bike = { x: 3, y: 10, z: -4, h: 1.2, type: 'bicycle', color: 0x7a1518 };
const sedan = { x: 6, y: 10, z: 0, h: 0, type: 'sedan', color: 0 };
const tile = { x: -100, z: -100, S: 200, parked: [bike, sedan] };
const fleetAdds = [];
Object.assign(game, {
  player: { x: 0, y: 10, z: 0, mode: 'foot', yaw: 0, h: 0, first: true },
  camera: { position: { x: 0, y: 12, z: 0 } },
  world: { tiles: new Map([['t', tile]]), updateClips() {}, height: () => 10 },
  fixed: { update() {} }, trees: { update() {} }, grass: null,
  fleet: { begin() {}, add: (type) => fleetAdds.push(type), end() {} },
  traffic: { draw() {} }, crowd: { begin() {}, end() {} }, peds: { draw() {} },
  furniture: { update() {} }, quests: { litter: [], target: () => null },
  models: { bicycle: { size: [0.6, 1.05, 1.75] } },
  scene: { add(o) { o.parent = this; } },
  sky: { sun: { shadow: { camera: { updateProjectionMatrix() {} }, mapSize: { x: 2048 }, normalBias: 0 }, target: { position: { set() {} } }, position: { copy: () => ({ addScaledVector() {} }) }, intensity: 0 }, dir: {} },
  renderer: { info: { reset() {} }, render() {} },
  ui: { marker() {} },
  quality: 1, lights() {},
});
globalThis.innerWidth = 800; globalThis.innerHeight = 600;

test('a parked bicycle is drawn where it stands, cars still go to the fleet', () => {
  game.draw();
  assert.equal(game.bikes.children.length, 1);
  const o = game.bikes.children[0];
  assert.deepEqual([o.position.x, o.position.z], [3, -4]);
  assert.equal(o.rotation.y, 1.2);
  assert.equal(o.color, 0x7a1518);
  assert.deepEqual(fleetAdds, ['sedan']);
});

test('the same bike is reused next frame, and removed once it is gone', () => {
  const made = globalThis.__bikesMade.length;
  game.draw();
  assert.equal(globalThis.__bikesMade.length, made, 'no new object per frame');
  assert.equal(game.bikes.children.length, 1);
  tile.parked = [sedan]; // ridden away
  game.draw();
  assert.equal(game.bikes.children.length, 0);
});
