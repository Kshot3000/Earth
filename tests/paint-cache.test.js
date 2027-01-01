import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// vehicleObject() cloned a fresh paint material for every vehicle built —
// each car the player gets into, each parked plane a tile brings in, each
// air-traffic spawn — and none of those clones was disposed when the object
// left the scene. The palette is a handful of colours and nothing changes a
// vehicle's paint after it is built, so one material per colour is shared.
const src = readFileSync(new URL('../src/sim/models.js', import.meta.url), 'utf8');
const start = src.indexOf('const PAINTS');
const body = src.slice(start < 0 ? src.indexOf('export function vehicleObject') : start,
  src.indexOf('/** Draws every parked'));

function build() {
  let clones = 0;
  const paint = {
    onBeforeCompile: () => {}, customProgramCacheKey: () => 'paint',
    clone() { clones++; return { color: { value: null, set(c) { this.value = c; } } }; },
  };
  const MAT = { paint, trim: { name: 'trim' } };
  class Group { constructor() { this.children = []; } add(o) { this.children.push(o); } }
  class Mesh { constructor(geo, mat) { this.geo = geo; this.material = mat; } }
  const THREE = { Group, Mesh };
  const vehicleObject = new Function('THREE', 'MAT', 'DRIVER', 'DRIVER_MAT',
    `${body.replace('export function vehicleObject', 'function vehicleObject')}; return vehicleObject;`)(
    THREE, MAT, {}, {});
  const model = { parts: { paint: {}, trim: {} }, wheels: [], spin: [] };
  const paintOf = (color) => vehicleObject(model, color).children[0].children[0].material;
  return { paintOf, clones: () => clones, paint };
}

test('vehicles of one colour share a single paint material', () => {
  const { paintOf, clones } = build();
  const a = paintOf(0x7a1518), b = paintOf(0x7a1518), c = paintOf(0x7a1518);
  assert.equal(a, b);
  assert.equal(b, c);
  assert.equal(clones(), 1, 'three red vehicles clone paint once');
});

test('different colours get different materials, coloured and patched as before', () => {
  const { paintOf, clones, paint } = build();
  const red = paintOf(0x7a1518), blue = paintOf(0x1f3a5f);
  assert.notEqual(red, blue);
  assert.equal(clones(), 2);
  assert.equal(red.color.value, 0x7a1518);
  assert.equal(blue.color.value, 0x1f3a5f);
  assert.equal(red.onBeforeCompile, paint.onBeforeCompile);
  assert.equal(red.customProgramCacheKey, paint.customProgramCacheKey);
});
