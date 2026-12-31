import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// furniture.js paints a stop sign and a glow sprite on canvases; stub 2d headless.
const drawn = [];
const ctx = new Proxy({}, {
  get: (t, k) => (k in t ? t[k] : (...a) => { drawn.push([k, ...a]); return { addColorStop: () => {} }; }),
  set: (t, k, v) => { t[k] = v; return true; },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
const { Furniture, DELIVERED } = await import('../src/render/furniture.js');

const near = (a, b, eps = 1e-5) => assert.ok(Math.abs(a - b) < eps, `${a} ~ ${b}`);
const make = (fixed) => { const scene = new THREE.Scene(); return { scene, f: new Furniture(scene, fixed) }; };
const decompose = (mesh, j) => {
  const m = new THREE.Matrix4(); mesh.getMatrixAt(j, m);
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  m.decompose(p, q, s); return { p, q, s };
};
const tile = (over = {}) => ({
  ready: true, x: 1000, z: 2000, S: 500,
  lamps: new Float32Array(), stops: new Float32Array(), signals: new Float32Array(), misc: [], ...over,
});
const worldOf = (...tiles) => ({ tiles: new Map(tiles.map((t, i) => [i, t])) });

test('constructor: every set, capacity, shadows, unculled, empty', () => {
  const { scene, f } = make();
  const caps = { lamp0: 260, lamp1: 260, signal: 90, arm: 90, head: 180, bulb: 540, stop: 140, hydrant: 40, bench: 60, pole: 80, watertower: 6, tower: 40, litter: 90 };
  assert.deepEqual(Object.keys(f.sets).sort(), Object.keys(caps).sort());
  for (const [k, cap] of Object.entries(caps)) for (const m of f.sets[k]) {
    assert.equal(m.instanceMatrix.count, cap, k);
    assert.equal(m.count, 0, k);
    assert.equal(m.frustumCulled, false, k);
    assert.equal(m.receiveShadow, true, k);
    assert.ok(scene.children.includes(m), k);
  }
  assert.equal(f.sets.lamp0.length, 2); // post + globe
  assert.equal(f.sets.lamp1.length, 2); // post/arm + head underside
  assert.equal(f.sets.stop.length, 3); // post + face + back
  // glowing parts do not cast shadows; solid parts do
  assert.equal(f.sets.lamp0[0].castShadow, true);
  assert.equal(f.sets.lamp0[1].castShadow, false);
  assert.equal(f.sets.lamp1[1].castShadow, false);
  assert.equal(f.sets.bulb[0].castShadow, false);
  assert.equal(scene.children.length, 18); // 17 instanced meshes + halos
  assert.equal(f.dirty, true);
  assert.deepEqual(f.sig, []);
});

test('constructor: globe, halos and the painted STOP face', () => {
  const { f } = make();
  assert.equal(f.globe.color.getHexString(), 'fff3dc');
  assert.equal(f.globe.emissiveIntensity, 0); // dark until night
  assert.equal(f.sets.lamp0[1].material, f.globe);
  assert.equal(f.sets.lamp1[1].material, f.globe);
  assert.equal(f.halos.geometry.attributes.position.count, 520); // two lamp sets' worth
  assert.equal(f.halos.material.size, 2.3);
  assert.equal(f.halos.material.opacity, 0);
  assert.equal(f.halos.material.blending, THREE.AdditiveBlending);
  assert.equal(f.halos.material.depthWrite, false);
  assert.equal(f.halos.frustumCulled, false);
  assert.ok(drawn.some(([k, text]) => k === 'fillText' && text === 'STOP'));
  const face = f.sets.stop[1].material;
  assert.equal(face.map.image.width, 256);
  assert.equal(face.map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(face.map.anisotropy, 8);
  // bulb instance colour exists from the start so its shader compiles while loading
  assert.ok(f.bulbs.instanceColor);
  assert.deepEqual(Array.from(f.bulbs.instanceColor.array.slice(0, 3)), [0, 0, 0]);
});

test('geometry: built-in shapes stand on the ground at their real heights', () => {
  const { f } = make();
  const box = (k, j = 0) => { const g = f.sets[k][j].geometry; g.computeBoundingBox(); return g.boundingBox; };
  near(box('lamp0').max.y, 5.92); near(box('lamp0').min.y, 0);
  near(box('lamp0', 1).min.y, 5.37); near(box('lamp0', 1).max.y, 5.73); // globe
  near(box('lamp1').max.y, 8.832, 1e-3); near(box('lamp1').max.z, 2.71, 1e-3); // arm reaches +z
  near(box('signal').max.y, 6.1);
  near(box('head').max.y, 0.54); near(box('head').min.z, -0.3); // visors toward -z
  near(box('stop').max.y, 2.9); near(box('stop', 1).max.y, 2.901, 1e-3);
  near(box('hydrant').max.y, 0.71); near(box('bench').max.x, 0.85); near(box('bench').max.y, 0.815);
  near(box('pole').max.y, 10.5); near(box('pole').max.x, 1.15); // crossarm
  near(box('watertower').max.y, 38.12, 1e-2); near(box('watertower').max.x, 8.5);
  near(box('tower').max.x, 7.5); // widest crossarm
  for (const k of ['hydrant', 'bench', 'pole', 'watertower', 'litter']) near(box(k).min.y, 0, 2e-3);
});

test('DELIVERED maps manifest models onto the sets they replace', () => {
  assert.deepEqual(DELIVERED, {
    street_light: 'lamp1', hydrant: 'hydrant', bench: 'bench', power_pole: 'pole',
    bus_shelter: 'busstop', mailbox: 'mailbox', fuel_island: 'fuel_island',
    sailboat: 'sailboat', fishing_boat: 'fishing_boat',
  });
});

test('fixed models replace built-ins, keep capacity, light parts glow, boats cast no shadow', () => {
  const part = (name) => ({ name, geo: new THREE.BoxGeometry(1, 1, 1), mat: new THREE.MeshStandardMaterial() });
  const { scene, f } = make({
    street_light: { parts: [part('body'), part('light_head')] },
    sailboat: { parts: [part('hull')] },
    bench: { parts: [part('seat')] },
  });
  assert.equal(f.sets.lamp1.length, 2);
  assert.equal(f.sets.lamp1[0].instanceMatrix.count, 260); // inherited from the built-in
  assert.notEqual(f.sets.lamp1[0].material, f.globe);
  assert.equal(f.sets.lamp1[1].material, f.globe); // name starts with "light"
  assert.equal(f.sets.bench.length, 1);
  assert.equal(f.sets.bench[0].instanceMatrix.count, 60);
  assert.equal(f.sets.bench[0].castShadow, true);
  assert.equal(f.sets.sailboat[0].instanceMatrix.count, 60); // no built-in: default capacity
  assert.equal(f.sets.sailboat[0].castShadow, false);
  // replaced built-ins leave the scene; untouched sets stay
  assert.equal(scene.children.length, 18 - 2 - 1 + 2 + 1 + 1);
  for (const m of [...f.sets.lamp1, ...f.sets.sailboat]) assert.ok(scene.children.includes(m));
});

test('put: position, heading about Y and x-scale (signal arm length)', () => {
  const { f } = make();
  f.put('arm', 0, 10, 5, 20, 0, 7);
  let d = decompose(f.arm, 0);
  assert.deepEqual(d.p.toArray(), [10, 5, 20]);
  near(d.s.x, 7); near(d.s.y, 1); near(d.s.z, 1);
  f.put('bench', 0, 1, 2, 3, Math.PI / 2);
  d = decompose(f.sets.bench[0], 0);
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(d.q);
  near(fwd.x, 1); near(fwd.z, 0); // +z turned to +x
  f.put('bench', 999, 0, 0, 0, 0); // past capacity: silently dropped, no throw
});

test('update: lamps, stops, signals, misc and litter placed with tile offset', () => {
  const { f } = make();
  const t = tile({
    lamps: new Float32Array([10, 5, 20, 0, 0, 30, 6, 40, Math.PI / 2, 1]),
    stops: new Float32Array([15, 5, 25, 0.5]),
    signals: new Float32Array([50, 5, 60, 0, 2, 0, 7]),
    misc: [
      { kind: 'bench', x: 20, y: 5, z: 30, a: [1, 0] },
      { kind: 'tower', x: 1000, y: 0, z: 0 }, // far, but towers reach 1700
      { kind: 'hydrant', x: 400, y: 0, z: 0 }, // beyond the default 200 reach
      { kind: 'nope', x: 10, y: 0, z: 10 }, // unknown kind ignored
    ],
  });
  f.update({ x: 1010, z: 2020 }, worldOf(t), [{ x: 1015, y: 5, z: 2025, a: 1 }, { x: 5000, y: 0, z: 5000, a: 0 }], 0.5);
  const count = (k) => f.sets[k][0].count;
  assert.equal(count('lamp0'), 1); assert.equal(count('lamp1'), 1);
  assert.equal(count('stop'), 1); assert.equal(count('signal'), 1); assert.equal(count('arm'), 1);
  assert.equal(count('head'), 2); assert.equal(count('bulb'), 6); // two heads, three bulbs each
  assert.equal(count('bench'), 1); assert.equal(count('tower'), 1);
  assert.equal(count('hydrant'), 0); assert.equal(f.sets.hydrant[0].visible, false);
  assert.equal(count('litter'), 1); // the far piece is beyond 120 m
  assert.deepEqual(f.sig, [[2, 0], [2, 0]]);
  // every mesh of a multi-part set shares the count and visibility
  for (const m of f.sets.stop) { assert.equal(m.count, 1); assert.equal(m.visible, true); }
  // positions carry the tile offset; bench heading comes from its direction vector
  assert.deepEqual(decompose(f.sets.lamp0[0], 0).p.toArray(), [1010, 5, 2020]);
  const benchFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(decompose(f.sets.bench[0], 0).q);
  near(benchFwd.x, 1); near(benchFwd.z, 0);
  // signal heads: far head at arm end, near head on the pole, both offset -0.25 across
  assert.deepEqual(decompose(f.head, 0).p.toArray().map((v) => +v.toFixed(2)), [1056.8, 10.55, 2059.75]);
  assert.deepEqual(decompose(f.head, 1).p.toArray().map((v) => +v.toFixed(2)), [1050, 8.6, 2059.75]);
  near(decompose(f.arm, 0).s.x, 7);
  // night drives globe and halos; halo points sit on the lamp heads
  near(f.globe.emissiveIntensity, 3.5);
  near(f.halos.material.opacity, 0.375);
  assert.equal(f.halos.visible, true);
  assert.equal(f.halos.geometry.drawRange.count, 2);
  const H = f.halos.geometry.attributes.position;
  near(H.getX(0), 1010); near(H.getY(0), 10.55); near(H.getZ(0), 2020); // park lamp globe
  near(H.getX(1), 1032.35, 1e-3); near(H.getY(1), 14.66, 1e-3); near(H.getZ(1), 2040); // street lamp head
});

test('update: reach limits per kind and unready/far tiles skipped', () => {
  const { f } = make();
  const far = tile({ lamps: new Float32Array([10, 0, 20, 0, 0]) });
  const unready = tile({ ready: false, lamps: new Float32Array([10, 0, 20, 0, 0]) });
  f.update({ x: 0, z: 0 }, worldOf(far, unready), [], 0); // tile itself is 1000 m away
  assert.equal(f.sets.lamp0[0].count, 0);
  assert.equal(f.halos.geometry.drawRange.count, 0);
  // inside a ready tile: lamps reach 330, stops 220, signals 260 (square, per axis)
  const t = tile({
    x: 0, z: 0,
    lamps: new Float32Array([329, 0, 0, 0, 0, 331, 0, 0, 0, 0]),
    stops: new Float32Array([219, 0, 0, 0, 221, 0, 0, 0]),
    signals: new Float32Array([259, 0, 0, 0, 1, 0, 5, 261, 0, 0, 0, 1, 0, 5]),
  });
  f.dirty = true;
  f.update({ x: 0, z: 0 }, worldOf(t), [], 0);
  assert.equal(f.sets.lamp0[0].count, 1);
  assert.equal(f.sets.stop[0].count, 1);
  assert.equal(f.sets.signal[0].count, 1);
});

test('update: capacities cap placement; halos still mark lamps past the cap', () => {
  const { f } = make();
  const lamps = new Float32Array(300 * 5);
  for (let i = 0; i < 300; i++) lamps.set([i % 100, 0, (i / 100) | 0, 0, 0], i * 5);
  const signals = new Float32Array(100 * 7);
  for (let i = 0; i < 100; i++) signals.set([i % 100, 0, (i / 100) | 0, 0, i, 0, 5], i * 7);
  f.update({ x: 0, z: 0 }, worldOf(tile({ x: 0, z: 0, lamps, signals })), [], 1);
  assert.equal(f.sets.lamp0[0].count, 260);
  assert.equal(f.halos.geometry.drawRange.count, 300); // glow is not capped with the posts
  assert.equal(f.sets.signal[0].count, 90);
  assert.equal(f.sets.head[0].count, 180);
  assert.equal(f.sets.bulb[0].count, 540);
  assert.equal(f.sig.length, 180);
});

test('update: rebuild gate — 12 m move, litter change or dirty; night always applies', () => {
  const { f } = make();
  const t = tile({ lamps: new Float32Array([10, 5, 20, 0, 0]) });
  const w = worldOf(t);
  f.update({ x: 1010, z: 2020 }, w, [], 0);
  assert.deepEqual(f.at, { x: 1010, z: 2020 });
  t.lamps = new Float32Array(); // world changes under a stationary player
  f.update({ x: 1015, z: 2025 }, w, [], 1);
  assert.equal(f.sets.lamp0[0].count, 1); // not rebuilt inside 12 m
  near(f.globe.emissiveIntensity, 7); // but night still applies
  assert.equal(f.halos.visible, true);
  f.update({ x: 1015, z: 2025 }, w, [{ x: 1015, y: 5, z: 2025, a: 0 }], 0);
  assert.equal(f.sets.lamp0[0].count, 0); // litter count changed: rebuilt
  assert.equal(f.sets.litter[0].count, 1);
  near(f.globe.emissiveIntensity, 0);
  assert.equal(f.halos.visible, false); // night 0 is under the 0.02 halo threshold
  f.dirty = true;
  f.update({ x: 1015, z: 2025 }, w, [{ x: 1015, y: 5, z: 2025, a: 0 }], 0.01);
  assert.equal(f.halos.visible, false);
  near(f.halos.material.opacity, 0.0075);
});

test('signals: lit bulb colour per state, dim others, 0.25 s throttle', () => {
  const { f } = make();
  const t = tile({ signals: new Float32Array([50, 5, 60, 0, 2, 0, 7]) });
  f.update({ x: 1010, z: 2020 }, worldOf(t), [], 0); // forces signals(0)
  const bulb = (i) => Array.from(f.bulbs.instanceColor.array.slice(i * 3, i * 3 + 3));
  // id 2, axis 0, t 0: cycle 14.6 < 17.5, so green (bottom bulb) is lit
  assert.deepEqual(bulb(2).map((v) => +v.toFixed(3)), [0.15, 3, 1.1]);
  near(bulb(0)[0], 3.6 * 0.012, 1e-6); // red dimmed to 1.2%
  near(bulb(1)[1], 1.7 * 0.012, 1e-6); // amber dimmed
  f.signals(10); // cycle (10 + 14.6) = 24.6: red
  assert.deepEqual(bulb(0).map((v) => +v.toFixed(3)), [3.6, 0.12, 0.08]);
  f.signals(10.1); // inside the throttle window: colours stay red-era
  assert.equal(f.ls, 10);
  f.signals(4.4, true); // forced: cycle 19, amber
  assert.deepEqual(bulb(1).map((v) => +v.toFixed(3)), [3.4, 1.7, 0.1]);
  assert.equal(f.lt, 4.4);
  // second head mirrors the first
  assert.deepEqual(bulb(4), bulb(1));
});
