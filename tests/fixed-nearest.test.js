import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// Fixed building sets cap at 160 instances per kind (4 for landmarks).
// They used to fill in tile/array order, so in a dense suburb a house
// beside the player could be capped out by farther houses of the same
// kind visited first. Placement is now nearest-first under the same
// caps and reach. three/materials are stubbed by
// fixed-nearest-stubs.mjs; the stub records each instance's position.
register('./fixed-nearest-stubs.mjs', import.meta.url);
const { Fixed } = await import('../src/render/fixed.js');

const scene = { add() {} };
const part = () => ({ name: 'roof', geo: {}, mat: {} });
const model = (name, x, z = 0) => ({ name, x, y: 0, z, h: 0, s: [1, 1, 1], seed: 0 });
const tile = (models, x = 0, z = 0) => ({ ready: true, x, z, models });

test('a full house set keeps the nearest houses, however the tiles order them', () => {
  const f = new Fixed(scene, { house: { kind: 'building', parts: [part()] } });
  // 200 houses in reach, farthest first, split across two tiles
  const far = Array.from({ length: 100 }, (_, i) => model('house', 200 - i));
  const near = Array.from({ length: 100 }, (_, i) => model('house', 100 - i));
  f.update({ x: 0, z: 0 }, [tile(far), tile(near)]);
  const o = f.sets.house.list[0];
  assert.equal(o.count, 160);
  const xs = o.placed.slice(0, o.count).map((p) => p.x).sort((a, b) => a - b);
  assert.equal(xs[0], 1); // the house beside the player is placed
  assert.equal(xs[xs.length - 1], 160); // and the farthest 40 are the ones dropped
});

test('landmarks keep the nearest four', () => {
  const f = new Fixed(scene, { lighthouse: { kind: 'building', landmark: true, parts: [part()] } });
  f.update({ x: 0, z: 0 }, [tile([900, 500, 300, 100, 50, 10].map((x) => model('lighthouse', x)))]);
  const o = f.sets.lighthouse.list[0];
  assert.equal(o.count, 4);
  assert.deepEqual(o.placed.slice(0, o.count).map((p) => p.x), [10, 50, 100, 300]);
});

test('reach, unknown kinds and unready tiles still filter as before', () => {
  const f = new Fixed(scene, { house: { kind: 'building', parts: [part()] } });
  f.update({ x: 0, z: 0 }, [
    tile([model('house', 202), model('house', 203), model('nope', 1)]),
    { ready: false, x: 0, z: 0, models: [model('house', 1)] },
  ]);
  const o = f.sets.house.list[0];
  assert.equal(o.count, 1);
  assert.equal(o.placed[0].x, 202);
});
