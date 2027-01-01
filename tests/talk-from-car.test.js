import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// Talking from a stopped car was unreachable: option() returned null
// when a person stood within 5 m of a stopped car, so E did nothing
// and no prompt showed. offerRide() even has an in-car branch (the
// passenger hops straight in) that could never be reached, because a
// conversation could only start on foot. main.js's imports are stubbed
// (talk-from-car-stubs.mjs); the game object it leaves on window is
// driven directly.
register('./talk-from-car-stubs.mjs', import.meta.url);
const el = () => ({ textContent: '', innerHTML: '', style: {}, classList: { add() {} } });
globalThis.window = globalThis;
globalThis.document = { getElementById: el, baseURI: 'http://localhost/', documentElement: { dataset: {} } };
globalThis.location = { search: '' };
globalThis.fetch = async () => { throw new Error('offline in tests'); };
await import('../src/main.js');
const game = globalThis.game;
const talked = [];
Object.assign(game, {
  player: { x: 0, z: 0, mode: 'car', v: 0, air: false },
  ui: { opts: null },
  peds: { list: [] },
  quests: { near: () => null, talk: (q) => talked.push(q) },
  audio: { blip() {} },
  world: { tiles: new Map() },
  air: { parked: [] },
});
const person = (x, extra = {}) => ({ x, z: 0, name: 'Maya', ...extra });

test('a person beside a stopped car can be talked to', () => {
  game.peds.list = [person(3)];
  const o = game.option();
  assert.equal(o?.text, 'Talk to Maya');
  o.go();
  assert.equal(talked.length, 1);
  assert.equal(talked[0].name, 'Maya');
});

test('nobody near, or a waiting passenger, still offers getting out', () => {
  game.peds.list = [person(9)];
  assert.equal(game.option()?.text, 'Get out');
  game.peds.list = [person(3, { waits: true })];
  assert.equal(game.option()?.text, 'Get out');
});

test('a moving car offers neither', () => {
  game.peds.list = [person(3)];
  game.player.v = 8;
  assert.equal(game.option(), null);
  game.player.v = 0;
});
