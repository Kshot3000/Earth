import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { World } from '../src/world.js';

// A far tile whose worker request fails (the worker replies with only an
// error, no tile data) must not stay in the far map as a never-ready
// placeholder: stream() only loads far tiles that are absent, so a kept
// placeholder would leave that patch of horizon empty until the player
// moves far enough away for it to be dropped. Detail tiles already delete
// the placeholder and retry on the next stream; far tiles now do the same.

function world(ask) {
  const w = Object.create(World.prototype);
  w.far = new Map();
  w.cities = [];
  w.status = { live: true, missing: 0 };
  w.frame = { S: 100, tileOrigin: () => [0, 0], toLonLat: () => [0, 0] };
  w.ask = ask;
  w.turn = async () => {};
  return w;
}

test('a failed far tile is dropped so the next stream retries it', async () => {
  const w = world(async () => ({ error: 'Error: DEM fetch failed' }));
  const warn = console.warn; console.warn = () => {};
  try { await w.loadFar('10/20'); } finally { console.warn = warn; }
  assert.equal(w.far.has('10/20'), false, 'placeholder kept, so stream() would never retry');
  assert.equal(w.status.missing, 1);
});

test('a far tile dropped while loading is not resurrected or counted', async () => {
  let w;
  w = world(async () => { w.far.delete('10/20'); return { error: 'Error: DEM fetch failed' }; });
  await w.loadFar('10/20');
  assert.equal(w.far.has('10/20'), false);
  assert.equal(w.status.missing, 0);
});

test('a far tile that loads still lands ready in the map', async () => {
  const out = {
    terrain: { pos: new Float32Array([0, 5, 0, 10, 5, 0, 0, 5, 10]), nor: new Int8Array(12), idx: new Uint32Array([0, 1, 2]) },
    water: { idx: [], bankIdx: [] },
  };
  const w = world(async () => ({ out }));
  w.flatten = (t) => { t.tex = { texture: new THREE.Texture() }; };
  w.addWater = () => {};
  w.scene = { add() {} };
  await w.loadFar('10/20');
  assert.equal(w.far.get('10/20')?.ready, true);
  assert.equal(w.status.missing, 0);
});
