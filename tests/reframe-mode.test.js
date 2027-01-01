import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// Past 24 km from the frame origin the game reloads around the player,
// carrying the vehicle mode in the URL so you stay in your car or plane.
// On foot it carried p.type anyway — whatever vehicle you last got out
// of — so driving most of the way, getting out and walking the rest put
// you back in that sedan (or plane) after the reload. Only a vehicle
// you are actually in crosses the reload now. main.js's imports are
// stubbed (reframe-mode-stubs.mjs); the game object it leaves on window
// is driven directly.
register('./reframe-mode-stubs.mjs', import.meta.url);
const el = () => ({ textContent: '', innerHTML: '', style: {}, classList: { add() {} } });
globalThis.window = globalThis;
globalThis.document = { getElementById: el, baseURI: 'http://localhost/', documentElement: { dataset: {} } };
globalThis.location = { search: '', href: 'http://localhost/play.html' };
globalThis.fetch = async () => { throw new Error('offline in tests'); };
await import('../src/main.js');
const game = globalThis.game;

function reframe(mode, type) {
  globalThis.location.href = 'http://localhost/play.html';
  Object.assign(game, {
    weather: { wet: 0, ground: 0 }, density: 1, st: 0, ut: 99, wd: 99, nearInfo: {},
    input: { poll() {}, x: 0, y: 0 },
    ui: { opts: null, prompt() {} },
    audio: { update() {} },
    traffic: { update() {}, cars: [], t: 0 },
    peds: { list: [], update() {} },
    air: { parked: [], update() {} },
    quests: { update() {}, near: () => null },
    furniture: { signals() {} },
    world: {
      tiles: new Map(), stream() {}, height: () => 0, nearestStreet: () => null, waterAt: () => null,
      frame: { toLonLat: () => [-87.8152, 42.5836] },
    },
    player: { x: 25000, y: 0, z: 0, h: 0, v: 0, mode, type, update() {} },
  });
  game.update(0.016);
  return new URL(String(globalThis.location.href)).searchParams.get('mode');
}

test('on foot after a car, the reload stays on foot', () => {
  assert.equal(reframe('foot', 'sedan'), '');
});

test('on foot after a plane, the reload stays on foot', () => {
  assert.equal(reframe('foot', 'plane'), '');
});

test('in a car, the reload keeps the car', () => {
  assert.equal(reframe('car', 'sedan'), 'sedan');
});

test('in a plane, the reload keeps the plane', () => {
  assert.equal(reframe('plane', 'plane'), 'plane');
});
