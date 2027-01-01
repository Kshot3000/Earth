import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world.js';

// nearestStreet only searched the tile under the player, so near a tile
// border the closest street could sit in the next tile and be missed
// entirely: the kerb a ride or parcel aims for (reach 150), the street
// name in the HUD, and the spawn search (reach 900) all got a farther
// street or none. It now searches every ready tile within reach.

const street = (name, x) => ({ name, cls: 'residential', w: 7, pts: [x, -100, x, 100] });
const tile = (x, edges, ready = true) => ({ x, z: 0, S: 1000, ready, edges });

function world(tiles) {
  const w = Object.create(World.prototype);
  w.frame = { ox: 0, oy: 0, S: 1000 };
  w.tiles = new Map(tiles.map((t, i) => [`${i}/0`, t]));
  return w;
}

test('a street just across the border beats a farther one in the home tile', () => {
  const w = world([tile(0, [street('West Street', 900)]), tile(1000, [street('East Street', 20)])]);
  const s = w.nearestStreet(990, 0, 150);
  assert.equal(s?.e.name, 'East Street');
  assert.equal(s.d, 30);
  assert.equal(s.x, 1020);
});

test('a street across the border is found when the home tile has none in reach', () => {
  const w = world([tile(0, [street('West Street', 100)]), tile(1000, [street('East Street', 20)])]);
  const s = w.nearestStreet(990, 0, 150);
  assert.equal(s?.e.name, 'East Street');
  assert.equal(s.d, 30);
});

test('the home tile street still wins when it is the closer one', () => {
  const w = world([tile(0, [street('West Street', 980)]), tile(1000, [street('East Street', 20)])]);
  const s = w.nearestStreet(990, 0, 150);
  assert.equal(s?.e.name, 'West Street');
  assert.equal(s.d, 10);
});

test('unready and out-of-reach tiles are not searched', () => {
  const w = world([tile(0, []), tile(1000, [street('East Street', 20)], false), tile(5000, [street('Far Street', 20)])]);
  assert.equal(w.nearestStreet(990, 0, 150), null);
});
