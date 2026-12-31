import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Fixed } from '../src/render/fixed.js';

const scene = () => { const added = []; return { added, add: (o) => added.push(o) }; };
const part = (name = 'brick') => ({ name, geo: new THREE.BoxGeometry(2, 3, 4), mat: new THREE.MeshBasicMaterial() });
const model = (name, x = 0, z = 0, extra = {}) => ({ name, x, y: 1, z, h: 0, s: [1, 1, 1], seed: 0, ...extra });
const tile = (models, extra = {}) => ({ ready: true, x: 0, z: 0, models, ...extra });

test('only building kinds get instanced sets, sized 160 (4 for landmarks)', () => {
  const s = scene();
  const f = new Fixed(s, {
    house: { kind: 'building', parts: [part()] },
    lighthouse: { kind: 'building', landmark: true, parts: [part()] },
    car: { kind: 'vehicle', parts: [part()] },
  });
  assert.deepEqual(Object.keys(f.sets).sort(), ['house', 'lighthouse']);
  assert.equal(f.sets.house.max, 160); assert.equal(f.sets.lighthouse.max, 4);
  assert.equal(s.added.length, 2);
  for (const o of s.added) { assert.equal(o.count, 0); assert.equal(o.frustumCulled, false); assert.equal(o.castShadow, true); assert.equal(o.receiveShadow, true); }
});

test('L-shaped houses also get a mirrored set with x flipped and winding swapped', () => {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([1, 0, 0, 2, 0, 0, 3, 1, 0]), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0.6, 0.8, 0, 0.6, 0.8, 0, 0.6, 0.8, 0]), 3));
  geo.setIndex([0, 1, 2]);
  const f = new Fixed(scene(), { house_l_wing: { kind: 'building', parts: [{ name: 'roof', geo, mat: new THREE.MeshBasicMaterial() }] } });
  assert.ok(f.sets['house_l_wing'] && f.sets['house_l_wing~']);
  const g = f.sets['house_l_wing~'].list[0].geometry;
  assert.deepEqual([...g.attributes.position.array], [-1, 0, 0, -2, 0, 0, -3, 1, 0]);
  assert.ok(Math.abs(g.attributes.normal.getX(0) + 0.6) < 1e-6);
  assert.deepEqual([...g.index.array], [0, 2, 1]);
  // original geometry untouched
  assert.equal(geo.attributes.position.getX(0), 1);
});

test('brick and siding parts carry tints; landmarks and other parts do not', () => {
  const f = new Fixed(scene(), {
    a: { kind: 'building', parts: [part('brick'), part('siding'), part('roof')] },
    b: { kind: 'building', landmark: true, parts: [part('brick')] },
  });
  const [brick, siding, roof] = f.sets.a.list;
  assert.equal(brick.userData.tint.length, 5);
  assert.equal(siding.userData.tint.length, 8);
  assert.equal(roof.userData.tint, undefined);
  assert.equal(f.sets.b.list[0].userData.tint, undefined);
});

test('update places instances at tile offset with heading and scale, sets count/visibility', () => {
  const f = new Fixed(scene(), { house: { kind: 'building', parts: [part()] }, empty: { kind: 'building', parts: [part()] } });
  f.update({ x: 0, z: 0 }, [tile([model('house', 10, 20, { h: Math.PI / 2, s: [2, 1, 1] })], { x: 100, z: -50 })]);
  const o = f.sets.house.list[0];
  assert.equal(o.count, 1); assert.equal(o.visible, true);
  const m = new THREE.Matrix4(); o.getMatrixAt(0, m);
  const pos = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  m.decompose(pos, q, sc);
  assert.deepEqual(pos.toArray(), [110, 1, -30]);
  assert.deepEqual(sc.toArray(), [2, 1, 1]);
  assert.ok(Math.abs(new THREE.Vector3(1, 0, 0).applyQuaternion(q).z + 1) < 1e-6);
  assert.equal(f.sets.empty.list[0].count, 0); assert.equal(f.sets.empty.list[0].visible, false);
});

test('mirrored placements go to the ~ set, unknown names and unready tiles are skipped', () => {
  const f = new Fixed(scene(), { house_l_wing: { kind: 'building', parts: [part()] } });
  f.update({ x: 0, z: 0 }, [
    tile([model('house_l_wing', 0, 0, { mirror: true }), model('nope'), model('house_l_wing', 5, 5)]),
    tile([model('house_l_wing', 9, 9)], { ready: false }),
  ]);
  assert.equal(f.sets['house_l_wing~'].list[0].count, 1);
  assert.equal(f.sets['house_l_wing'].list[0].count, 1);
});

test('non-landmarks beyond MODEL_REACH + 32 are culled; landmarks are not', () => {
  const f = new Fixed(scene(), {
    house: { kind: 'building', parts: [part()] },
    lighthouse: { kind: 'building', landmark: true, parts: [part()] },
  });
  f.update({ x: 0, z: 0 }, [tile([model('house', 202, 0), model('house', 203, 0), model('lighthouse', 5000, 0)])]);
  assert.equal(f.sets.house.list[0].count, 1);
  assert.equal(f.sets.lighthouse.list[0].count, 1);
});

test('capacity caps instances per set', () => {
  const f = new Fixed(scene(), { lighthouse: { kind: 'building', landmark: true, parts: [part()] } });
  f.update({ x: 0, z: 0 }, [tile(Array.from({ length: 6 }, (_, i) => model('lighthouse', i, 0)))]);
  assert.equal(f.sets.lighthouse.list[0].count, 4);
});

test('update is gated by 15 m of movement unless dirty', () => {
  const f = new Fixed(scene(), { house: { kind: 'building', parts: [part()] } });
  f.update({ x: 0, z: 0 }, [tile([model('house')])]);
  assert.equal(f.sets.house.list[0].count, 1);
  f.update({ x: 14, z: 0 }, [tile([])]); // too close: stale placement kept
  assert.equal(f.sets.house.list[0].count, 1);
  f.update({ x: 15, z: 0 }, [tile([])]);
  assert.equal(f.sets.house.list[0].count, 0);
  f.dirty = true;
  f.update({ x: 15, z: 0 }, [tile([model('house', 15, 0)])]);
  assert.equal(f.sets.house.list[0].count, 1);
});

test('tint is chosen from the seed high byte, wrapping the palette', () => {
  const f = new Fixed(scene(), { house: { kind: 'building', parts: [part('brick')] } });
  f.update({ x: 0, z: 0 }, [tile([model('house', 0, 0, { seed: 3 << 8 }), model('house', 1, 0, { seed: 7 << 8 })])]);
  const o = f.sets.house.list[0], c = new THREE.Color();
  const close = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6));
  o.getColorAt(0, c); close(c.toArray(), o.userData.tint[3].toArray());
  o.getColorAt(1, c); close(c.toArray(), o.userData.tint[7 % 5].toArray());
});
