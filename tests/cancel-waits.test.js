import { test } from 'node:test';
import assert from 'node:assert/strict';

// Quests reads the save from localStorage when constructed.
globalThis.localStorage = { getItem: () => '{}', setItem: () => {} };
const { Quests } = await import('../src/sim/quests.js');

const game = () => ({ ui: { job: () => {}, goodwill: () => {} }, audio: { blip: () => {} } });

// Accepting a ride on foot leaves the passenger standing where they are,
// flagged both talk and waits, until a car comes back for them.
test('cancelling a waiting ride releases the passenger', () => {
  const q = new Quests(game());
  const ped = { name: 'Maya', x: 0, z: 0, talk: true, waits: true };
  q.job = { kind: 'ride', name: 'Maya', ped, picked: false, pay: 15, to: { x: 10, z: 0, name: 'the library' } };
  q.cancel();
  assert.equal(q.job, null);
  assert.equal(ped.talk, false);
  // waits must clear too: menu() skips waits people when ending
  // conversations, so a stuck flag leaves them facing the player for good.
  assert.equal(ped.waits, false);
});

test('cancelling a parcel or nothing is harmless', () => {
  const q = new Quests(game());
  q.cancel();
  q.job = { kind: 'parcel', name: 'Theo', picked: true, pay: 10, to: { x: 1, z: 1, name: 'the bakery' } };
  q.cancel();
  assert.equal(q.job, null);
});
