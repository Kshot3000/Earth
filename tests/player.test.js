import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// models.js (a dependency) paints canvases; stub 2d headless.
const ctx = new Proxy({}, {
  get: (t, k) => (k in t ? t[k] : () => ({ addColorStop: () => {} })),
  set: (t, k, v) => { t[k] = v; return true; },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
// No manifest reachable: built-in vehicle shapes are enough here.
globalThis.fetch = async () => { throw new Error('offline'); };
const { loadModels } = await import('../src/sim/models.js');
const { Player } = await import('../src/sim/player.js');
const models = await loadModels('https://example.invalid/');

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ~ ${b}`);
const dt = 1 / 60;
const K = (o = {}) => ({ x: 0, y: 0, run: false, brake: false, jump: false, lx: 0, ly: 0, ...o });
const flat = (o = {}) => ({
  floor: o.floor ?? (() => 0),
  waterAt: o.waterAt ?? (() => null),
  collide: o.collide ?? ((x, z) => ({ x, z, hit: null })),
  blocked: o.blocked ?? (() => false),
  height: o.height ?? (() => 10),
});
function mk(world = flat()) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  return { p: new Player(scene, world, models, camera), scene, camera };
}

test('place: position, heading, floor height, velocities cleared, camera snap', () => {
  const { p } = mk(flat({ floor: () => 3 }));
  p.v = 9; p.vx = 1; p.place(4, -2, 0.7);
  assert.deepEqual(p.pos, { x: 4, y: 3, z: -2 });
  assert.equal(p.h, 0.7); assert.equal(p.yaw, 0.7);
  assert.equal(p.v, 0); assert.equal(p.vx, 0); assert.equal(p.snap, true);
  assert.equal(p.mode, 'foot'); assert.equal(p.dist, 4.2);
});

test('walk: eases to 1.9 m/s, run to 6.2, stride and step callbacks follow', () => {
  const { p } = mk(); p.place(0, 0, 0);
  for (let i = 0; i < 600; i++) p.walk(dt, K({ y: 1 }));
  near(p.v, 1.9, 1e-9); near(p.stride, 1, 1e-9);
  assert.ok(p.z > 18 && p.z < 19.5, `z ${p.z}`); assert.equal(p.x, 0); assert.equal(p.h, 0);
  const { p: r } = mk(); r.place(0, 0, 0); let steps = 0; r.onStep = () => steps++;
  for (let i = 0; i < 600; i++) r.walk(dt, K({ y: 1, run: true }));
  near(r.v, 6.2, 1e-9); assert.ok(steps > 25, `steps ${steps}`);
  for (let i = 0; i < 600; i++) r.walk(dt, K());
  near(r.v, 0, 1e-9); near(r.stride, 0, 1e-9);
});

test('walk: heading turns toward camera-relative input; collision push-out wins', () => {
  const { p } = mk(); p.place(0, 0, 0); p.yaw = Math.PI / 2;
  for (let i = 0; i < 120; i++) p.walk(dt, K({ y: 1 }));
  near(p.h, Math.PI / 2, 1e-9); assert.ok(p.x > 3);
  const { p: c } = mk(flat({ collide: (x, z) => ({ x: Math.min(x, 1), z, hit: null }) }));
  c.place(0, 0, Math.PI / 2);
  for (let i = 0; i < 300; i++) c.walk(dt, K({ y: 1 }));
  assert.equal(c.x, 1);
});

test('walk: jump consumes the press, arcs and lands; steps up, falls off edges', () => {
  const { p } = mk(); p.place(0, 0, 0);
  const k = K({ jump: true }); p.walk(dt, k);
  assert.equal(p.vy, 4.7); assert.equal(k.jump, false);
  let max = 0; for (let i = 0; i < 120; i++) { p.walk(dt, K()); max = Math.max(max, p.y); }
  assert.ok(max > 0.7 && max < 0.8, `apex ${max}`); assert.equal(p.y, 0); assert.equal(p.vy, 0);
  const { p: s } = mk(flat({ floor: (x, z) => (z > 2 ? 0.4 : 0) })); s.place(0, 0, 0);
  for (let i = 0; i < 300; i++) s.walk(dt, K({ y: 1 })); near(s.y, 0.4, 1e-9);
  const { p: f } = mk(flat({ floor: (x, z) => (z > 2 ? -5 : 0) })); f.place(0, 0, 0);
  for (let i = 0; i < 300; i++) f.walk(dt, K({ y: 1 })); assert.equal(f.y, -5); assert.equal(f.vy, 0);
});

test('walk: deep water swims at 1.6 m/s near the surface, run ignored', () => {
  const { p } = mk(flat({ floor: () => -3, waterAt: () => 0 }));
  p.place(0, 0, 0); p.y = -1;
  for (let i = 0; i < 300; i++) p.walk(dt, K({ y: 1, run: true }));
  assert.equal(p.swim, true); near(p.v, 1.6, 1e-9);
  assert.ok(p.y > -1.45 && p.y < -1.3, `y ${p.y}`);
});

test('enter/exit: mode, camera distance and scene membership per vehicle', () => {
  const { p, scene } = mk();
  p.enter('sedan', models.sedan, 0xff0000, 5, 6, 0.5);
  assert.equal(p.mode, 'car'); assert.equal(p.dist, 6.6); assert.equal(scene.children.length, 1);
  assert.equal(p.idle, 9);
  const info = p.exit();
  assert.deepEqual(info, { type: 'sedan', color: 0xff0000, x: 5, y: 0, z: 6, h: 0.5 });
  assert.equal(p.mode, 'foot'); assert.equal(p.dist, 4.2); assert.equal(scene.children.length, 0);
  near(Math.hypot(p.x - 5, p.z - 6), models.sedan.size[0] / 2 + 0.7, 1e-9);
  const cases = [['bicycle', 'bike', 4.4], ['plane', 'plane', 15], ['bus', 'car', 13.6]];
  for (const [type, mode, dist] of cases) {
    const { p: q } = mk(); q.enter(type, models[type === 'bicycle' ? 'bicycle' : type], 0, 0, 0, 0, 7);
    assert.equal(q.mode, mode, type); assert.equal(q.dist, dist, type); assert.equal(q.y, 7, type);
  }
  // Blocked exit side flips to the other side of the car.
  const { p: e } = mk(flat({ blocked: (x) => x > 0 }));
  e.enter('sedan', models.sedan, 0, 0, 0, 0); e.exit();
  near(e.x, -(models.sedan.size[0] / 2 + 0.7), 1e-9);
});

test('drive: accelerates toward top speed, brakes to a stop, reverses to about -9', () => {
  const { p } = mk(); p.enter('sedan', models.sedan, 0, 0, 0, 0);
  for (let i = 0; i < 60 * 30; i++) p.drive(dt, K({ y: 1 }), 1, []);
  assert.ok(p.v > 43 && p.v < 46, `top ${p.v}`); // drag holds it under the 50 cap
  near(p.veh.position.z, p.z, 1e-9); near(p.veh.position.y, 0.03, 1e-9);
  for (let i = 0; i < 60 * 10; i++) p.drive(dt, K({ brake: true }), 1, []);
  near(p.v, 0, 0.05);
  for (let i = 0; i < 60 * 10; i++) p.drive(dt, K({ y: -1 }), 1, []);
  assert.ok(p.v < -8.5 && p.v > -9.5, `reverse ${p.v}`);
  const { p: b } = mk(); b.enter('bicycle', models.bicycle, 0, 0, 0, 0);
  for (let i = 0; i < 60 * 30; i++) b.drive(dt, K({ y: 1 }), 1, []);
  assert.ok(b.v > 9 && b.v < 11, `bike top ${b.v}`); assert.ok(b.phase > 0); // pedalling
});

test('drive: steering turns the car and front wheels; grass and low grip slow it', () => {
  const { p } = mk(); p.enter('sedan', models.sedan, 0, 0, 0, 0); p.vz = 10;
  for (let i = 0; i < 60; i++) p.drive(dt, K({ x: 1 }), 1, []);
  assert.ok(p.steer < -0.3, `steer ${p.steer}`); assert.ok(p.h < -0.5, `h ${p.h}`);
  const front = p.veh.userData.wheels.filter((w) => w.front);
  assert.ok(front.every((w) => w.steer.rotation.y === p.steer));
  assert.ok(p.veh.userData.wheels.every((w) => w.roll.rotation.x > 0));
  const run = (grip, grass) => {
    const { p: q } = mk(); q.enter('sedan', models.sedan, 0, 0, 0, 0); q.onGrass = grass;
    for (let i = 0; i < 600; i++) q.drive(dt, K({ y: 1 }), grip, []);
    return q.v;
  };
  assert.ok(run(1, true) < run(1, false) - 5);
  assert.ok(run(0.2, false) < run(1, false) - 10);
});

test('drive: obstacle and wall hits bounce back and report the bump; water turns it round', () => {
  const { p } = mk(); p.enter('sedan', models.sedan, 0, 0, 0, 0); p.vz = 20;
  let bump = null, hit = null; p.onBump = (v) => { bump = v; };
  const obs = [{ x: 0, z: 6, r: 1, hit: (pl, imp) => { hit = imp; } }];
  for (let i = 0; i < 120 && bump === null; i++) p.drive(dt, K(), 1, obs);
  assert.ok(bump > 15, `bump ${bump}`); near(hit, bump, 1e-9); assert.ok(p.vz < 0);
  const { p: w } = mk(flat({ collide: (x, z, r) => (z > 5 ? { x, z: 5 - r, hit: { nx: 0, nz: -1 } } : { x, z, hit: null }) }));
  w.enter('sedan', models.sedan, 0, 0, 0, 0); w.vz = 20; let wb = null; w.onBump = (v) => { wb = v; };
  for (let i = 0; i < 120 && wb === null; i++) w.drive(dt, K(), 1, []);
  assert.ok(wb > 15); assert.ok(w.z < 5); assert.ok(w.vz < 0);
  const { p: wa } = mk(flat({ floor: (x, z) => (z > 5 ? -2 : 0), waterAt: (x, z) => (z > 5 ? 0 : null) }));
  wa.enter('sedan', models.sedan, 0, 0, 0, 0); let water = 0; wa.onWater = () => water++;
  for (let i = 0; i < 600; i++) wa.drive(dt, K({ y: 1 }), 1, []);
  assert.ok(water > 0); assert.ok(wa.z <= 5, `z ${wa.z}`);
});

test('drive: body pitches with the slope, rolls into turns, squats under power', () => {
  const { p } = mk(flat({ floor: (x, z) => z * 0.1 }));
  p.enter('sedan', models.sedan, 0, 0, 0, 0);
  for (let i = 0; i < 120; i++) p.drive(dt, K(), 1, []);
  near(p.tilt, -Math.atan(0.1), 0.01);
  const { p: q } = mk(); q.enter('sedan', models.sedan, 0, 0, 0, 0);
  for (let i = 0; i < 120; i++) q.drive(dt, K({ y: 1, x: 0.5 }), 1, []);
  assert.ok(q.ax > 1); near(q.veh.userData.body.rotation.x, -q.ax * 0.0045, 1e-9);
});

test('fly: throttle spools, stick back rotates past 23 m/s, then it climbs', () => {
  const { p } = mk(); p.enter('plane', models.plane, 0, 0, 0, 0, 0);
  for (let i = 0; i < 60 * 10; i++) p.fly(dt, K({ y: 1 }));
  assert.equal(p.throttle, 1); assert.ok(p.v > 40); assert.equal(p.y, 0); assert.equal(p.air, false);
  for (let i = 0; i < 60 * 5; i++) p.fly(dt, K({ y: -1 }));
  assert.equal(p.air, true); assert.ok(p.y > 50, `y ${p.y}`); assert.ok(p.tilt > 0);
  const spin = p.veh.userData.spin[0].rotation.z;
  p.fly(dt, K()); assert.ok(p.veh.userData.spin[0].rotation.z > spin);
  const { p: b } = mk(); b.enter('plane', models.plane, 0, 0, 0, 0, 0); b.throttle = 1;
  for (let i = 0; i < 60; i++) b.fly(dt, K({ brake: true }));
  near(b.throttle, 0.3, 1e-9);
});

test('fly: stall warning, banked turn, gentle landing, hard/water/building resets', () => {
  const { p: s } = mk(); s.enter('plane', models.plane, 0, 0, 0, 0, 200); s.v = 15;
  s.fly(dt, K()); assert.equal(s.stall, true); assert.ok(s.y < 200);
  const { p: t } = mk(); t.enter('plane', models.plane, 0, 0, 0, 0, 200); t.v = 48; t.throttle = 0.75;
  for (let i = 0; i < 120; i++) t.fly(dt, K({ x: 1 }));
  near(t.roll, 1.15, 1e-9); assert.ok(t.h < -0.5, `h ${t.h}`);
  const { p: g } = mk(); g.enter('plane', models.plane, 0, 0, 0, 0, 0.001); g.v = 30; g.tilt = -0.02;
  let landed = 0; g.onLand = () => landed++; g.fly(dt, K());
  assert.equal(landed, 1); assert.equal(g.y, 0);
  const resets = [
    [flat(), (p) => { p.y = 0.01; p.v = 30; p.tilt = -0.4; }, /Too hard/],
    [flat({ floor: () => -2, waterAt: () => 0 }), (p) => { p.y = 0.001; p.v = 30; p.tilt = -0.02; }, /no floats/],
    [flat({ collide: (x, z) => ({ x, z, hit: {} }) }), (p) => { p.y = 200; p.v = 48; }, /close to a building/],
  ];
  for (const [world, setup, msg] of resets) {
    const { p } = mk(world); p.enter('plane', models.plane, 0, 0, 0, 0, 0); setup(p);
    let note = null; p.onNote = (m) => { note = m; }; p.fly(dt, K());
    assert.match(note, msg); assert.equal(p.y, 170); assert.equal(p.v, 48); assert.equal(p.throttle, 0.75);
  }
});

test('follow: third-person distance, blocked camera pulls in, pitch clamps, look consumed', () => {
  const { p, camera } = mk(); p.place(0, 0, 0); p.follow(dt, K());
  near(p.D, 4.2, 1e-9); near(camera.position.z, -4.2 * Math.cos(p.pitch), 0.01);
  assert.ok(camera.position.y > 1.55);
  const { p: b } = mk(flat({ blocked: () => true })); b.place(0, 0, 0); b.follow(dt, K());
  assert.equal(b.D, 0.5);
  const { p: c } = mk(); c.place(0, 0, 0);
  const k = K({ lx: 100, ly: -10000 }); c.follow(dt, k);
  near(c.yaw, -0.24, 1e-9); assert.equal(c.pitch, 0.75); assert.equal(k.lx, 0); assert.equal(k.ly, 0);
  c.follow(dt, K({ ly: 10000 })); assert.equal(c.pitch, -1.35);
});

test('follow: first-person eye per mode; idle camera swings behind a moving car', () => {
  const { p, camera } = mk(); p.place(0, 0, 0); p.first = true; p.follow(dt, K());
  assert.deepEqual(camera.position.toArray(), [0, 1.64, 0]);
  const { p: c, camera: cc } = mk(); c.enter('sedan', models.sedan, 0, 0, 0, 0); c.first = true; c.follow(dt, K());
  assert.deepEqual(cc.position.toArray(), [0.36, 1.3, 0.3]);
  const { p: pl, camera: pc } = mk(); pl.enter('plane', models.plane, 0, 0, 0, 0, 100); pl.first = true; pl.follow(dt, K());
  assert.deepEqual(pc.position.toArray(), [0, 102.05, 0.7]);
  const { p: a } = mk(); a.enter('sedan', models.sedan, 0, 0, 0, 1); a.v = 10; a.yaw = 0; a.idle = 2;
  for (let i = 0; i < 300; i++) a.follow(dt, K());
  near(a.yaw, 1, 1e-4); near(a.pitch, -0.13, 1e-4);
});

test('update dispatches by mode and always follows with the camera', () => {
  const { p, camera } = mk(); p.place(0, 0, 0);
  p.update(dt, K({ y: 1 }), 1, []);
  assert.ok(p.z > 0); assert.ok(camera.position.z < 0);
  const { p: c } = mk(); c.enter('sedan', models.sedan, 0, 0, 0, 0);
  c.update(dt, K({ y: 1 }), 1, []); assert.ok(c.v > 0);
});
