// Conversations and errands: compass/distance wording, Goodwill, places, jobs, litter.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Quests, compass, distanceText } from '../src/sim/quests.js';

test('compass names the eight directions, north being -z', () => {
  assert.equal(compass(0, -1), 'north');
  assert.equal(compass(1, -1), 'northeast');
  assert.equal(compass(1, 0), 'east');
  assert.equal(compass(1, 1), 'southeast');
  assert.equal(compass(0, 1), 'south');
  assert.equal(compass(-1, 1), 'southwest');
  assert.equal(compass(-1, 0), 'west');
  assert.equal(compass(-1, -1), 'northwest');
  // Just either side of the north/northeast boundary at 22.5 degrees.
  assert.equal(compass(Math.sin(0.39), -Math.cos(0.39)), 'north');
  assert.equal(compass(Math.sin(0.4), -Math.cos(0.4)), 'northeast');
});

test('distance wording rounds metres, then switches to kilometres', () => {
  assert.equal(distanceText(0, true), '0 m');
  assert.equal(distanceText(94, true), '90 m');
  assert.equal(distanceText(95, true), '100 m');
  assert.equal(distanceText(949, true), '950 m');
  assert.equal(distanceText(1500, true), '1.5 km');
  assert.equal(distanceText(12345, true), '12.3 km');
});

test('distance wording rounds feet, then switches to miles', () => {
  assert.equal(distanceText(0, false), '0 ft');
  assert.equal(distanceText(100, false), '350 ft');
  assert.equal(distanceText(299, false), '1000 ft');
  assert.equal(distanceText(300, false), '0.2 mi');
  assert.equal(distanceText(1609, false), '1.0 mi');
});

// A tiny localStorage stand-in; Quests reads it in its constructor.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
};

const makeGame = (over = {}) => ({
  player: { x: 0, z: 0 },
  world: { tiles: new Map(), nearestStreet: () => null },
  ui: { goodwill() {}, job() {}, note() {} },
  audio: { blip() {} },
  waypoint: null,
  ...over,
});

test('goodwill and stamps load from the save, defaulting to empty', () => {
  store.clear();
  const fresh = new Quests(makeGame());
  assert.equal(fresh.goodwill, 0);
  assert.equal(fresh.stamps.size, 0);
  store.set('earth-save', JSON.stringify({ goodwill: 7, stamps: ['a@1,2', 'b@3,4'] }));
  const loaded = new Quests(makeGame());
  assert.equal(loaded.goodwill, 7);
  assert.deepEqual([...loaded.stamps], ['a@1,2', 'b@3,4']);
});

test('goodwill never drops below zero, and every change is saved', () => {
  store.set('earth-save', JSON.stringify({ goodwill: 2, stamps: [] }));
  const seen = [];
  const q = new Quests(makeGame({ ui: { goodwill: (total, n, why) => seen.push([total, n, why]) } }));
  q.add(3, 'Helped');
  q.add(-9, 'Careless driving');
  assert.equal(q.goodwill, 0);
  assert.deepEqual(seen, [[5, 3, 'Helped'], [0, -9, 'Careless driving']]);
  assert.equal(JSON.parse(store.get('earth-save')).goodwill, 0);
});

test('saving keeps only the newest 3000 stamps', () => {
  store.clear();
  const q = new Quests(makeGame());
  for (let i = 0; i < 3005; i++) q.stamps.add(`place${i}`);
  q.save();
  const saved = JSON.parse(store.get('earth-save')).stamps;
  assert.equal(saved.length, 3000);
  assert.equal(saved[0], 'place5');
  assert.equal(saved[2999], 'place3004');
});

test('places are the interesting ones in range, in world coordinates', () => {
  const tiles = new Map([
    ['a', { x: 1000, z: 0, places: [
      { name: 'Cafe', cat: 'cafe', x: -900, z: 0 },        // world (100, 0), 100 m
      { name: 'Depot', cat: 'warehouse', x: -900, z: 0 },  // not an interesting kind
      { name: 'Far Park', cat: 'park', x: 0, z: 0 },       // 1000 m away
    ] }],
    ['b', { x: 0, z: 0, places: [{ name: 'Library', cat: 'library', x: 0, z: -40 }] }],
    ['c', { x: 0, z: 0 }], // a tile with no places at all
  ]);
  const q = new Quests(makeGame({ world: { tiles, nearestStreet: () => null } }));
  assert.deepEqual(q.places(40, 900).map((p) => [p.name, p.x, p.z, p.d]),
    [['Cafe', 100, 0, 100], ['Library', 0, -40, 40]]); // both range ends inclusive
  assert.deepEqual(q.places(41, 99), []);
});

test('kerb snaps to a nearby street, never a motorway, else the place itself', () => {
  let pred = null;
  const world = { tiles: new Map(), nearestStreet: (x, z, r, p) => { pred = p; return { x: x + 5, z: z - 5 }; } };
  const q = new Quests(makeGame({ world }));
  assert.deepEqual(q.kerb({ x: 10, z: 20 }), { x: 15, z: 15 });
  assert.equal(pred({ cls: 'motorway' }), false);
  assert.equal(pred({ cls: 'residential' }), true);
  const nowhere = new Quests(makeGame());
  const place = { x: 1, z: 2 };
  assert.equal(nowhere.kerb(place), place);
});

test('job text and target follow the errand; cancel clears it', () => {
  const jobs = [];
  const q = new Quests(makeGame({ ui: { goodwill() {}, job: (t) => jobs.push(t) }, waypoint: { x: 9, z: 9, name: 'Home' } }));
  assert.equal(q.text(), null);
  assert.equal(q.target().name, 'Home'); // no job: head for the waypoint
  const ped = { x: 1, z: 1, talk: true }, to = { x: 50, z: 0, name: 'the bakery' };
  q.job = { kind: 'ride', name: 'Maya', ped, to, picked: false };
  assert.equal(q.text(), 'Pick up Maya');
  assert.equal(q.target(), ped);
  q.job.picked = true;
  assert.equal(q.text(), 'Drive Maya to the bakery');
  assert.equal(q.target(), to);
  q.job = { kind: 'parcel', name: 'Theo', ped, to };
  assert.equal(q.text(), 'Take the parcel to the bakery');
  q.cancel();
  assert.equal(q.job, null);
  assert.equal(ped.talk, false);
  assert.deepEqual(jobs, [null]);
  q.cancel(); // cancelling nothing is harmless
  assert.deepEqual(jobs, [null]);
});

test('litter nearby can be picked up for goodwill; bumps count only on a job', () => {
  store.clear();
  let blips = 0;
  const q = new Quests(makeGame({ audio: { blip: () => blips++ } }));
  const can = { x: 1, z: 0 }, bottle = { x: 30, z: 0 };
  q.litter = [can, bottle];
  assert.equal(q.near(), can);
  assert.equal(q.near(0.5), undefined);
  q.pick(can);
  assert.deepEqual(q.litter, [bottle]);
  assert.equal(blips, 1);
  assert.equal(q.goodwill, 1);
  q.bump({});
  assert.equal(q.job, null);
  q.job = { kind: 'ride' };
  q.bump({}); q.bump({});
  assert.equal(q.job.bumps, 2);
});
