import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// Street parking picked side [1] for every one-way road. That is the
// right-hand side only when traffic follows the point order (oneway 1);
// on a oneway -1 street traffic runs against the points, so the cars
// parked on the left of the traffic, facing it. They now park on the
// side the sign of oneway names. earcut/buildings are stubbed by
// parked-oneway-side-stubs.mjs; 151 stub buildings make the tile urban,
// which street parking requires.
register('./parked-oneway-side-stubs.mjs', import.meta.url);
const { buildTile } = await import('../src/worker/tile.js');

const S = 1200;
// One eastbound residential street across the middle of the tile, so a
// car parked with the traffic sits south of the centre line (z > 600)
// heading east (h = PI/2), and one parked against it sits north
// heading west.
const parked = (oneway) => {
  const f = {
    areas: [], objects: [], trees: [], places: [],
    buildings: Array.from({ length: 151 }, (_, i) => {
      const x = 20 + (i % 20) * 12, z = 20 + Math.floor(i / 20) * 12;
      return { kind: 'house', ring: [x, z, x + 8, z, x + 8, z + 8, x, z + 8] };
    }),
    roads: [{ cls: 'residential', name: 'Test Street', oneway, speed: 0, level: 0, pts: [0, 600, S, 600], raw: [0, 600, S, 600] }],
  };
  const out = buildTile(f, new Float32Array(131 * 131), S, 3, 4, { lat: 42 });
  const cars = [];
  for (let i = 0; i < out.cars.length; i += 5) cars.push({ x: out.cars[i], z: out.cars[i + 2], h: out.cars[i + 3] });
  return cars;
};

test('oneway -1: parked cars sit on the traffic side, facing with it', () => {
  const cars = parked(-1);
  assert.ok(cars.length > 3, `expected some parked cars, got ${cars.length}`);
  for (const c of cars) { assert.ok(c.z < 600, `car at z=${c.z} is on the wrong side`); assert.ok(Math.abs(c.h + Math.PI / 2) < 0.01, `car heading ${c.h} faces the traffic`); }
});

test('oneway 1: parked cars still sit on the traffic side', () => {
  const cars = parked(1);
  assert.ok(cars.length > 3, `expected some parked cars, got ${cars.length}`);
  for (const c of cars) { assert.ok(c.z > 600, `car at z=${c.z} is on the wrong side`); assert.ok(Math.abs(c.h - Math.PI / 2) < 0.01, `car heading ${c.h} faces the traffic`); }
});

test('two-way: cars park on both sides, each facing its traffic', () => {
  const cars = parked(0);
  assert.ok(cars.some((c) => c.z > 600 && Math.abs(c.h - Math.PI / 2) < 0.01), 'no eastbound-side car');
  assert.ok(cars.some((c) => c.z < 600 && Math.abs(c.h + Math.PI / 2) < 0.01), 'no westbound-side car');
});
