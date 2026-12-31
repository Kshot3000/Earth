// People: look() palettes, delivered-model bone/part mapping, and the Crowd sets.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { look, personGeometry, Crowd } from '../src/sim/people.js';

const KINDS = ['man', 'woman', 'man_2', 'woman_2', 'man_3', 'man_4'];
const LOOK = { skin: '#f0cdb4', hair: '#1a1512', top: '#2b3a4d', leg: '#1f2530', h: 1, kind: 'man' };
// One distinct near/far geometry per kind, so which set a person lands in is visible.
const delivered = () => Object.fromEntries(KINDS.map((k) => [k, { near: new THREE.BoxGeometry(1, 1, 1), far: new THREE.BoxGeometry(1, 1, 1) }]));

test('look picks the first palette entries at zero and the last near one', () => {
  assert.deepEqual(look(() => 0), { skin: '#f0cdb4', hair: '#1a1512', top: '#2b3a4d', leg: '#1f2530', h: 0.92, kind: 'man' });
  const last = look(() => 0.999999);
  assert.equal(last.skin, '#432f27'); assert.equal(last.hair, '#3b2f2a'); assert.equal(last.top, '#6b2f4a'); assert.equal(last.leg, '#39465a'); assert.equal(last.kind, 'man_4');
  assert.ok(last.h > 1.01 && last.h < 1.02, `height ${last.h}`);
});

test('look height stays in range and the plain kinds turn up most often', () => {
  let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const counts = {};
  for (let i = 0; i < 6000; i++) { const L = look(r); assert.ok(L.h >= 0.92 && L.h < 1.02); assert.match(L.skin, /^#[0-9a-f]{6}$/); counts[L.kind] = (counts[L.kind] || 0) + 1; }
  assert.deepEqual(Object.keys(counts).sort(), [...KINDS].sort());
  // KINDS weights man/woman 2/10 and 3/10 against 1/10 for man_3/man_4.
  assert.ok(counts.woman > counts.man && counts.man > counts.man_3, JSON.stringify(counts));
});

test('personGeometry maps node names to bones and material names to parts', () => {
  const scene = new THREE.Group();
  const head = new THREE.Group(); head.name = 'head'; scene.add(head);
  head.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ name: 'skin' })));
  const arm = new THREE.Group(); arm.name = 'forearm_L'; const inner = new THREE.Group(); arm.add(inner); scene.add(arm); // joint found through unnamed nodes
  inner.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ name: 'jacket.003' }))); // Blender suffix stripped
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ name: 'mystery' }))); // unknown: body bone, trim part
  const g = personGeometry(scene);
  assert.deepEqual([...new Set(g.attributes.aBone.array)].sort(), [0, 1, 4]);
  assert.deepEqual([...new Set(g.attributes.aPart.array)].sort(), [0, 1, 5]);
  assert.deepEqual(Object.keys(g.attributes).sort(), ['aBone', 'aPart', 'normal', 'position']); // uv and friends dropped
  assert.ok(g.index && g.attributes.position.count === 72);
});

test('personGeometry bakes world transforms and indexes loose geometry', () => {
  const scene = new THREE.Group(); scene.position.set(10, 0, 0);
  const loose = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const shin = new THREE.Group(); shin.name = 'shin_R'; shin.add(new THREE.Mesh(loose, new THREE.MeshStandardMaterial({ name: 'trousers' }))); scene.add(shin);
  const g = personGeometry(scene);
  assert.ok(g.index, 'non-indexed input gains an index so the merge works');
  assert.ok([...new Set(g.attributes.aBone.array)].every((b) => b === 9));
  let minX = Infinity; for (let i = 0; i < g.attributes.position.count; i++) minX = Math.min(minX, g.attributes.position.getX(i));
  assert.ok(Math.abs(minX - 9.5) < 1e-6, `world offset applied, minX ${minX}`);
});

test('a crowd with no delivered models shares one built-in body', () => {
  const scene = new THREE.Scene(), crowd = new Crowd(scene, {}, 3);
  assert.equal(crowd.all.length, 1); assert.equal(scene.children.length, 1);
  for (const k of KINDS) assert.equal(crowd.sets[k].near, crowd.sets.man.near);
  crowd.begin({ x: 0, y: 0, z: 0 });
  crowd.add(0, 0, 0, 0, { ...LOOK, kind: 'woman_2' }, 0, 0.4);
  crowd.add(100, 0, 0, 0, { ...LOOK, kind: 'man_4' }, 0, 0.4); // far shares the same set
  crowd.end();
  assert.equal(crowd.sets.man.near.mesh.count, 2); assert.equal(crowd.sets.man.near.mesh.visible, true);
});

test('near and far sets split at 22 m from the camera', () => {
  const crowd = new Crowd(new THREE.Scene(), delivered(), 4);
  crowd.begin({ x: 0, y: 0, z: 0 });
  crowd.add(22, 0, 0, 0, { ...LOOK, kind: 'man_3' }, 0, 0.4);
  crowd.add(22.01, 0, 0, 0, { ...LOOK, kind: 'man_3' }, 0, 0.4);
  assert.equal(crowd.sets.man_3.near.n, 1); assert.equal(crowd.sets.man_3.far.n, 1);
});

test('long coats take short steps, and running or sitting swaps to the plain body', () => {
  const crowd = new Crowd(new THREE.Scene(), delivered(), 4);
  crowd.begin({ x: 0, y: 0, z: 0 });
  crowd.add(0, 0, 0, 0, { ...LOOK, kind: 'woman_2' }, 0.5, 0.9); // walking in a coat: stride capped at 0.6
  assert.ok(Math.abs(crowd.sets.woman_2.near.a.iPose.getY(0) - 0.6) < 1e-6);
  crowd.add(0, 0, 0, 0, { ...LOOK, kind: 'woman_2' }, 0, 2); // running: plain woman
  crowd.add(0, 0, 0, 0, { ...LOOK, kind: 'man_2' }, 0, 0.4, 3); // cycling: plain man
  assert.equal(crowd.sets.woman.near.n, 1); assert.equal(crowd.sets.man.near.n, 1); assert.equal(crowd.sets.man_2.near.n, 0);
});

test('women are scaled 0.95, colours land in the instance attributes, capacity holds', () => {
  const crowd = new Crowd(new THREE.Scene(), delivered(), 2);
  crowd.begin({ x: 0, y: 0, z: 0 });
  crowd.add(1, 2, 3, 0, { ...LOOK, kind: 'woman' }, 0.25, 0.4, 0, 0.1);
  const m = new THREE.Matrix4(); crowd.sets.woman.near.mesh.getMatrixAt(0, m);
  const scale = new THREE.Vector3().setFromMatrixScale(m);
  assert.ok(Math.abs(scale.y - 0.95) < 1e-6, `scale ${scale.y}`);
  assert.deepEqual([m.elements[12], m.elements[13], m.elements[14]], [1, 2, 3]);
  const skin = new THREE.Color(LOOK.skin);
  assert.ok(Math.abs(crowd.sets.woman.near.a.iSkin.getX(0) - skin.r) < 1e-6);
  assert.ok(Math.abs(crowd.sets.woman.near.a.iPose.getX(0) - 0.25) < 1e-6 && Math.abs(crowd.sets.woman.near.a.iPose.getW(0) - 0.1) < 1e-6);
  for (let i = 0; i < 5; i++) crowd.add(0, 0, 0, 0, LOOK, 0, 0.4); // max is 2
  assert.equal(crowd.sets.man.near.n, 2);
});

test('begin/end frame the counts: empty sets hide, a missing kind is a man', () => {
  const crowd = new Crowd(new THREE.Scene(), delivered(), 4);
  crowd.begin({ x: 0, y: 0, z: 0 });
  crowd.add(0, 0, 0, 0, { ...LOOK, kind: undefined }, 0, 0.4);
  crowd.end();
  assert.equal(crowd.sets.man.near.mesh.count, 1); assert.equal(crowd.sets.man.near.mesh.visible, true);
  assert.equal(crowd.sets.man_3.near.mesh.count, 0); assert.equal(crowd.sets.man_3.near.mesh.visible, false);
  crowd.begin({ x: 0, y: 0, z: 0 }); crowd.end(); // nobody this frame
  assert.equal(crowd.sets.man.near.mesh.count, 0); assert.equal(crowd.sets.man.near.mesh.visible, false);
});
