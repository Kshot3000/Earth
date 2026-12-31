// Air traffic: spawn ring/altitude/speed by size, nav lights and strobe,
// parked planes on runways, tile drop and despawn range.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// glow() paints its sprite on a canvas; give it the smallest one that works.
let canvases = 0;
globalThis.document = { createElement: () => { canvases++; return { width: 0, height: 0, getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }; } };
const { AirTraffic, glow } = await import('../src/sim/air.js');

const model = () => ({ parts: { paint: new THREE.BoxGeometry(1, 1, 1) }, wheels: [], spin: [{ c: new THREE.Vector3(0, 1, 2), geo: new THREE.BoxGeometry(0.1, 0.1, 0.1) }] });
const rig = () => {
  const scene = new THREE.Scene();
  const world = { height: (x, z) => 100 + x * 0 + z * 0 };
  return { scene, air: new AirTraffic(scene, { plane: model(), airliner: model() }, world) };
};
// Run fn with Math.random returning the given values in order (last repeats).
const withRandom = (values, fn) => {
  const real = Math.random; let i = 0;
  Math.random = () => values[Math.min(i++, values.length - 1)];
  try { return fn(); } finally { Math.random = real; }
};
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('a big spawn rings the player at 5200 m, high and fast, flying roughly inward', () => {
  const { scene, air } = rig();
  withRandom([0.1], () => air.spawn({ x: 1000, z: -500 })); // constant: THREE UUIDs also draw randoms
  assert.equal(air.list.length, 1);
  const p = air.list[0];
  assert.equal(p.big, true); assert.equal(p.v, 118); assert.equal(p.turn, 0);
  near(Math.hypot(p.x - 1000, p.z + 500), 5200, 1e-6); // on the big ring
  // Heading points back toward the player, within the +-0.45 rad jitter.
  const inward = Math.atan2(1000 - p.x, -500 - p.z);
  assert.ok(Math.abs(Math.atan2(Math.sin(p.h - inward), Math.cos(p.h - inward))) <= 0.45 + 1e-9, `heading ${p.h} vs inward ${inward}`);
  assert.ok(p.y >= 100 + 700 && p.y < 100 + 700 + 1500, `altitude ${p.y}`);
  assert.ok(scene.children.includes(p.o));
  assert.equal(p.o.userData.nav.length, 3);
});

test('a small spawn rings closer, lower and slower, with a turn', () => {
  const { air } = rig();
  withRandom([0.9], () => air.spawn({ x: 0, z: 0 }));
  const p = air.list[0];
  assert.equal(p.big, false); assert.equal(p.v, 52);
  near(Math.hypot(p.x, p.z), 2300, 1e-6);
  assert.ok(p.y >= 100 + 210 && p.y < 100 + 210 + 260, `altitude ${p.y}`);
  near(p.turn, (0.9 - 0.5) * 0.02);
});

test('nav lights sit at the wingtips and tail, green right, red left, white strobe', () => {
  const { air } = rig();
  const big = air.lights(new THREE.Group(), true);
  assert.deepEqual(big.map((s) => s.position.toArray()), [[17, 3.6, -7], [-17, 3.6, -7], [0, 1.6, 6]]);
  assert.deepEqual(big.map((s) => s.material.color.getHex()), [0x30ff60, 0xff3020, 0xffffff]);
  assert.ok(big.every((s) => s.scale.x === 7 && s.material.depthWrite === false && s.material.fog === false));
  const small = air.lights(new THREE.Group(), false);
  assert.deepEqual(small.map((s) => s.position.toArray()), [[5.5, 2.4, 0.3], [-5.5, 2.4, 0.3], [0, 3.2, -4]]);
  assert.ok(small.every((s) => s.scale.x === 3));
});

test('glow texture is painted once and reused', () => {
  const before = canvases;
  assert.equal(glow(), glow());
  assert.ok(canvases - before <= 1);
});

test('a long runway parks two planes 62 m to its side; a short one parks none', () => {
  const { scene, air } = rig();
  const tile = { x: 10000, z: 20000, runways: [[0, 0, 1000, 0], [0, 500, 200, 500]] }; // eastbound 1000 m, then 200 m
  air.addTile(tile);
  assert.equal(tile.planes.length, 2);
  assert.equal(air.parked.length, 2);
  const [a, b] = tile.planes;
  near(a.position.x, 10000 + 350); near(a.position.z, 20000 + 62); near(a.position.y, 100);
  near(b.position.x, 10000 + 400); near(b.position.z, 20000 + 62);
  near(a.rotation.y, Math.atan2(0, -1)); // nose along the runway, facing back down it
  assert.ok(scene.children.includes(a) && scene.children.includes(b));
  const bare = { x: 0, z: 0 };
  air.addTile(bare);
  assert.deepEqual(bare.planes, []);
});

test('dropTile removes only that tile\'s parked planes', () => {
  const { scene, air } = rig();
  const t1 = { x: 0, z: 0, runways: [[0, 0, 1000, 0]] }, t2 = { x: 5000, z: 0, runways: [[0, 0, 1000, 0]] };
  air.addTile(t1); air.addTile(t2);
  assert.equal(air.parked.length, 4);
  air.dropTile(t1);
  assert.equal(air.parked.length, 2);
  assert.ok(t1.planes.every((o) => !scene.children.includes(o)));
  assert.ok(t2.planes.every((o) => scene.children.includes(o)));
  air.dropTile({}); // a tile that never had planes is fine
});

test('update moves planes along their heading, spins props and strobes the tail light', () => {
  const { air } = rig();
  withRandom([0.9], () => air.spawn({ x: 0, z: 0 }));
  const p = air.list[0];
  p.turn = 0; // straight line, so the displacement is exact
  const [x0, z0, h0] = [p.x, p.z, p.h];
  const spin0 = p.o.userData.spin[0].rotation.z;
  withRandom([0.99], () => air.update(2, { x: 0, z: 0 }, 1, 0.05)); // night, inside the strobe flash
  near(p.x, x0 + Math.sin(h0) * 52 * 2, 1e-6); near(p.z, z0 + Math.cos(h0) * 52 * 2, 1e-6);
  near(p.o.position.z, p.z);
  near(p.o.userData.spin[0].rotation.z - spin0, 100); // dt * 50
  const [right, left, strobe] = p.o.userData.nav;
  near(right.material.opacity, 1); near(left.material.opacity, 1);
  near(strobe.material.opacity, 1); // time % 1.3 < 0.08: flash on
  withRandom([0.99], () => air.update(0.1, { x: 0, z: 0 }, 0, 0.5)); // day, between flashes
  near(right.material.opacity, 0.25);
  near(strobe.material.opacity, 0.25 * 0.06);
});

test('planes despawn past their range and spawning caps at four', () => {
  const { scene, air } = rig();
  withRandom([0.9], () => air.spawn({ x: 0, z: 0 })); // small, range 3600
  const p = air.list[0];
  p.x = 0; p.z = 2300; p.h = 0; p.turn = 0;
  withRandom([0.99], () => air.update(0.1, { x: 0, z: -2000 }, 0, 0)); // ~4300 m away now
  assert.equal(air.list.length, 0);
  assert.ok(!scene.children.includes(p.o));
  for (let i = 0; i < 4; i++) withRandom([0.1], () => air.spawn({ x: 0, z: 0 }));
  withRandom([0], () => air.update(1, { x: 0, z: 0 }, 0, 0)); // would spawn, but full
  assert.equal(air.list.length, 4);
});
