import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// furniture.js (a dependency) paints canvases; stub 2d headless.
const ctx = new Proxy({}, {
  get: (t, k) => (k in t ? t[k] : () => ({ addColorStop: () => {} })),
  set: (t, k, v) => { t[k] = v; return true; },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
// No manifest reachable: loadModels must fall back to the built-in shapes.
globalThis.fetch = async () => { throw new Error('offline'); };
const { MAT, COLORS, TRAFFIC, setHeadlights, loadModels, vehicleObject, Fleet } = await import('../src/sim/models.js');

const near = (a, b, eps = 1e-5) => assert.ok(Math.abs(a - b) < eps, `${a} ~ ${b}`);
const models = await loadModels('https://example.invalid/');

test('catalogue: traffic types, colours, materials', () => {
  assert.deepEqual(TRAFFIC, ['sedan', 'suv', 'pickup', 'hatchback', 'van', 'bus']);
  assert.equal(COLORS.length, 12);
  assert.equal(new Set(COLORS).size, 12);
  assert.deepEqual(Object.keys(MAT).sort(),
    ['glass', 'light_front', 'light_rear', 'paint', 'pane', 'rim', 'tire', 'trim', 'window']);
  assert.equal(MAT.window.transparent, true);
  assert.equal(MAT.window.depthWrite, false);
  assert.equal(MAT.pane.opacity, 0.35);
});

test('setHeadlights: day floor, night boost, linear between', () => {
  setHeadlights(0);
  near(MAT.light_front.emissiveIntensity, 0.05);
  near(MAT.light_rear.emissiveIntensity, 0.08);
  setHeadlights(1);
  near(MAT.light_front.emissiveIntensity, 9.05);
  near(MAT.light_rear.emissiveIntensity, 2.28);
  setHeadlights(0.5);
  near(MAT.light_front.emissiveIntensity, 4.55);
  near(MAT.light_rear.emissiveIntensity, 1.18);
  setHeadlights(0);
});

test('loadModels offline: built-ins for every type, empty fixed/people', () => {
  assert.deepEqual(Object.keys(models).sort(),
    ['airliner', 'bicycle', 'bus', 'fixed', 'hatchback', 'people', 'pickup', 'plane', 'sedan', 'suv', 'van']);
  assert.deepEqual(models.fixed, {});
  assert.deepEqual(models.people, {});
  for (const k of TRAFFIC) {
    const v = models[k];
    assert.deepEqual(Object.keys(v.parts).sort(), ['glass', 'light_front', 'light_rear', 'paint', 'trim'], k);
    assert.equal(v.wheels.length, 4, k);
    assert.ok(v.wheel.tire && v.wheel.rim, k);
    for (const g of Object.values(v.parts)) {
      assert.ok(g.attributes.position.count > 0, k);
      assert.equal(g.attributes.position.count, g.attributes.normal.count, k);
    }
  }
});

test('built-in sizes and wheelbases', () => {
  const want = {
    sedan: [[1.84, 1.43, 4.75], 2.8], suv: [[1.92, 1.76, 4.8], 2.85],
    pickup: [[1.98, 1.82, 5.8], 3.6], hatchback: [[1.78, 1.5, 4.1], 2.6],
    van: [[2, 2.5, 5.9], 3.7], bus: [[2.54, 3, 11.8], 6.2],
    plane: [[11, 2.9, 8], 2], bicycle: [[0.6, 1.05, 1.75], 1.05],
  };
  for (const [k, [size, wb]] of Object.entries(want)) {
    assert.deepEqual(models[k].size, size, k);
    near(models[k].wb, wb);
  }
  assert.deepEqual(models.airliner.size, [34, 11, 38]);
  assert.equal(models.airliner.wheels.length, 0);
  assert.equal(models.plane.wheels.length, 3);
  assert.equal(models.plane.spin.length, 1); // propeller
  assert.equal(models.bicycle.wheels.length, 2);
});

test('lofted bodies: paint spans the stated width and length, sits above ground', () => {
  for (const k of TRAFFIC) {
    const g = models[k].parts.paint;
    g.computeBoundingBox();
    const s = g.boundingBox.getSize(new THREE.Vector3());
    near(s.x, models[k].size[0], 0.02);
    assert.ok(s.z <= models[k].size[2] + 0.02 && s.z > models[k].size[2] - 0.15, `${k} length ${s.z}`);
    assert.ok(g.boundingBox.min.y > 0, `${k} sill above ground`);
    assert.ok(Math.abs(g.boundingBox.max.y - models[k].size[1]) < 0.06, `${k} roof`);
    // wheels touch the ground: centre height equals the tyre radius reach
    for (const w of models[k].wheels) assert.ok(w.y > 0.25 && w.y < 0.55, `${k} wheel y ${w.y}`);
    const zs = models[k].wheels.map((w) => w.z).sort((a, b) => a - b);
    near(zs[3] - zs[0], models[k].wb); // front pair minus rear pair
  }
});

test('vehicleObject: coloured paint clone, parts, steerable front wheels', () => {
  const vo = vehicleObject(models.sedan, 0xff0000);
  assert.equal(vo.userData.body.children.length, 5);
  assert.equal(vo.children.length, 5); // body + 4 wheel steer groups
  assert.deepEqual(vo.userData.wheels.map((w) => w.front), [true, true, false, false]);
  assert.deepEqual(vo.userData.spin, []);
  const paint = vo.userData.body.children.find((o) => o.material.color?.getHex() === 0xff0000);
  assert.ok(paint, 'paint mesh carries the chosen colour');
  assert.notEqual(paint.material, MAT.paint); // a clone, shared MAT untouched
  assert.equal(MAT.paint.color.getHex(), 0xffffff);
  for (const o of vo.userData.body.children) {
    assert.equal(o.castShadow, true);
    assert.equal(o.receiveShadow, true);
  }
  // left wheels are flipped so the rim faces out
  const left = vo.userData.wheels[1].roll.children[0];
  const right = vo.userData.wheels[0].roll.children[0];
  near(Math.abs(left.rotation.y), Math.PI);
  near(right.rotation.y, 0);
  // a second vehicle in another colour does not disturb the first
  const vo2 = vehicleObject(models.sedan, 0x0000ff);
  assert.equal(paint.material.color.getHex(), 0xff0000);
  assert.ok(vo2.userData.body.children.some((o) => o.material.color?.getHex() === 0x0000ff));
});

test('vehicleObject: plane propeller spins, bicycle front wheel steers', () => {
  const plane = vehicleObject(models.plane, 0xffffff);
  assert.equal(plane.userData.spin.length, 1);
  assert.ok(plane.userData.body.children.includes(plane.userData.spin[0]));
  near(plane.userData.spin[0].position.z, 2.45);
  const bike = vehicleObject(models.bicycle, 0x123456);
  assert.deepEqual(bike.userData.wheels.map((w) => w.front), [true, false]);
});

test('Fleet constructor: a set per traffic type, capacities, shadows', () => {
  const scene = new THREE.Scene();
  const fleet = new Fleet(scene, models, 10);
  assert.deepEqual(Object.keys(fleet.sets), TRAFFIC);
  assert.equal(fleet.max, 10);
  for (const k of TRAFFIC) {
    const s = fleet.sets[k];
    assert.deepEqual(s.hi.map(([r]) => r), ['paint', 'glass', 'trim', 'light_front', 'light_rear'], k);
    assert.equal(s.lo, undefined, k); // built-ins carry no LOD
    assert.equal(s.wheels.length, 2, k); // tyre + rim
    assert.equal(s.driver, undefined, k); // no seat on built-ins
    for (const [r, m] of s.hi) {
      assert.equal(m.instanceMatrix.count, 10, k);
      assert.equal(m.count, 0, k);
      assert.equal(m.frustumCulled, false, k);
      assert.equal(m.castShadow, r === 'paint' || r === 'trim', `${k} ${r}`);
      assert.ok(scene.children.includes(m), k);
    }
    for (const m of s.wheels) {
      assert.equal(m.instanceMatrix.count, 40, k); // four wheels per vehicle
      assert.equal(m.castShadow, false, k);
    }
  }
});

test('Fleet add/end: counts, colours, lamp state, far vehicles skip wheels', () => {
  const scene = new THREE.Scene();
  const fleet = new Fleet(scene, models, 10);
  fleet.begin(new THREE.Vector3(0, 0, 0));
  fleet.add('sedan', new THREE.Matrix4().makeTranslation(5, 0, 5), 0x00ff00, 0.5, 0.2, true);
  fleet.add('sedan', new THREE.Matrix4().makeTranslation(8, 0, 5), 0x0000ff); // parked
  fleet.add('bus', new THREE.Matrix4().makeTranslation(500, 0, 0), 0x111111);
  fleet.end();
  const s = fleet.sets.sedan;
  assert.equal(s.n, 2);
  assert.equal(s.nw, 8);
  assert.equal(s.nd, 0);
  for (const [, m] of s.hi) { assert.equal(m.count, 2); assert.equal(m.visible, true); }
  const paint = s.hi.find(([r]) => r === 'paint')[1];
  const c = new THREE.Color();
  paint.getColorAt(0, c); assert.equal(c.getHex(), 0x00ff00);
  paint.getColorAt(1, c); assert.equal(c.getHex(), 0x0000ff);
  const front = s.hi.find(([r]) => r === 'light_front')[1];
  front.getColorAt(0, c); assert.deepEqual(c.toArray(), [1, 1, 1]); // driven: lamps on
  front.getColorAt(1, c); assert.deepEqual(c.toArray(), [0, 0, 0]); // parked: lamps off
  const bus = fleet.sets.bus;
  assert.equal(bus.n, 1);
  assert.equal(bus.nw, 0); // beyond 160 m: no wheel instances
  for (const m of bus.wheels) { assert.equal(m.count, 0); assert.equal(m.visible, false); }
  // an untouched type stays hidden
  for (const [, m] of fleet.sets.van.hi) { assert.equal(m.count, 0); assert.equal(m.visible, false); }
  // begin() resets the counters for the next frame
  fleet.begin(new THREE.Vector3(0, 0, 0));
  fleet.end();
  assert.equal(fleet.sets.sedan.n, 0);
  assert.equal(fleet.sets.sedan.hi[0][1].visible, false);
});

test('Fleet: capacity cap and LOD swap past 32 m', () => {
  const lod = { parts: { paint: models.sedan.parts.paint, window: models.sedan.parts.glass }, mats: {}, wheels: [] };
  const withLod = { ...models, sedan: { ...models.sedan, lod } };
  const scene = new THREE.Scene();
  const fleet = new Fleet(scene, withLod, 2);
  const s = fleet.sets.sedan;
  assert.deepEqual(s.lo.map(([r]) => r), ['paint', 'window']);
  assert.equal(s.lo[1][1].material, MAT.glass); // LOD window drawn as plain glass
  fleet.begin(new THREE.Vector3(0, 0, 0));
  fleet.add('sedan', new THREE.Matrix4().makeTranslation(10, 0, 0), 0x111111); // near: hi
  fleet.add('sedan', new THREE.Matrix4().makeTranslation(40, 0, 0), 0x222222); // far: lo
  fleet.add('sedan', new THREE.Matrix4().makeTranslation(50, 0, 0), 0x333333); // far: lo
  fleet.add('sedan', new THREE.Matrix4().makeTranslation(60, 0, 0), 0x444444); // over cap: dropped
  fleet.add('sedan', new THREE.Matrix4().makeTranslation(11, 0, 0), 0x555555); // near
  fleet.add('sedan', new THREE.Matrix4().makeTranslation(12, 0, 0), 0x666666); // over cap: dropped
  fleet.end();
  assert.equal(s.n, 2);
  assert.equal(s.nl, 2);
  assert.equal(s.hi[0][1].count, 2);
  assert.equal(s.lo[0][1].count, 2);
  assert.equal(s.nw, 8); // only the two near cars contribute wheels; the wheel-less LOD skips them
});
