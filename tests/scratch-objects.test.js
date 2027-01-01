import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The per-frame draw path built fresh scratch objects every frame:
// draw() a Quaternion and three Vector3s, World.shoot() (called every
// frame for the light map) two Colors, Furniture.signals() a Color on
// every call. They are now cached and reused, like lookM already was;
// the values written into them are unchanged.
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const main = read('../src/main.js'), world = read('../src/world.js'), furniture = read('../src/render/furniture.js');
const between = (src, from, to) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)));

function counting() {
  let made = 0;
  class Vector3 { constructor(x = 0, y = 0, z = 0) { made++; Object.assign(this, { x, y, z }); } set(x, y, z) { Object.assign(this, { x, y, z }); return this; } copy(v) { return this.set(v.x, v.y, v.z); } }
  class Quaternion { constructor() { made++; } setFromAxisAngle(axis, angle) { this.axis = axis; this.angle = angle; return this; } }
  class Matrix4 { compose(v, q, s) { this.v = { ...v }; this.q = q; this.s = { ...s }; return this; } }
  class Color { constructor() { made++; this.r = this.g = this.b = 0; } setRGB(r, g, b) { Object.assign(this, { r, g, b }); return this; } set(r, g, b) { return this.setRGB(r, g, b); } multiplyScalar(k) { this.r *= k; this.g *= k; this.b *= k; return this; } }
  class Group { add() {} }
  return { THREE: { Vector3, Quaternion, Matrix4, Color, Group, NoToneMapping: 0, LinearSRGBColorSpace: 'lin' }, made: () => made };
}

test('draw() reuses its scratch quaternion and vectors across frames', () => {
  const { THREE, made } = counting();
  const body = between(main, 'draw() {', '\n}\nconst game');
  const draw = new Function('THREE', 'U', 'TRAFFIC', 'innerWidth', 'innerHeight',
    `return function () { ${body.slice(body.indexOf('{') + 1, body.lastIndexOf('}'))} };`)(THREE, { uCam: { value: { copy() {} } }, uNight: { value: 0 } }, ['sedan'], 800, 600);
  const added = [], noop = () => {};
  const game = {
    player: { x: 0, y: 0, z: 0, mode: 'foot', first: true, yaw: 0 },
    world: { tiles: new Map([['0/0', { x: 0, z: 0, S: 500, parked: [{ x: 3, y: 1, z: 4, h: 0.5, type: 'sedan', color: 7 }] }]]), updateClips: noop, height: () => 0 },
    camera: { position: { x: 0, y: 2, z: 0 } }, quality: 1, shadowR: 85,
    fixed: { update: noop }, trees: { update: noop }, grass: { update: noop }, lights: noop,
    fleet: { begin: noop, add: (type, m, color) => added.push([type, { ...m.v }, m.q.angle, { ...m.s }, color]), end: noop },
    traffic: { draw: noop }, crowd: { begin: noop, end: noop }, peds: { draw: noop },
    furniture: { update: noop }, scene: { add: noop },
    sky: { sun: { shadow: { camera: { updateProjectionMatrix: noop }, mapSize: { x: 2048 }, normalBias: 0 }, target: { position: { set: noop } }, position: { copy: () => ({ addScaledVector: noop }) }, castShadow: false, intensity: 1 }, dir: {} },
    renderer: { info: { reset: noop }, render: noop }, ui: { marker: noop }, quests: { target: () => null },
  };
  draw.call(game); const first = made();
  draw.call(game); draw.call(game);
  assert.equal(made(), first, 'later frames build no new scratch objects');
  assert.deepEqual(added, Array(3).fill(['sedan', { x: 3, y: 1.02, z: 4 }, 0.5, { x: 1, y: 1, z: 1 }, 7]));
});

test('World.shoot() reuses its two clear colours', () => {
  const { THREE, made } = counting();
  const body = between(world, 'shoot(scene, cam, x, z, rt) {', '\n  updateClips');
  const shoot = new Function('THREE', `return function (scene, cam, x, z, rt) { ${body.slice(body.indexOf('{') + 1, body.lastIndexOf('}'))} };`)(THREE);
  const clears = [];
  const w = {
    renderer: {
      getRenderTarget: () => 'old', getClearColor: (c) => c.setRGB(0.1, 0.2, 0.3), getClearAlpha: () => 0.5,
      toneMapping: 1, setRenderTarget: () => {}, setClearColor: (c, a) => clears.push([{ ...c }, a]),
      clear: () => {}, render: () => {},
    },
    base: [0.36, 0.42, 0.24], lightScene: {},
  };
  const cam = { up: { set() {} }, position: { set() {} }, lookAt() {}, updateMatrixWorld() {} };
  shoot.call(w, {}, cam, 10, 20, 'rt'); const first = made();
  shoot.call(w, {}, cam, 10, 20, 'rt');
  assert.equal(made(), first, 'second shot builds no new colours');
  assert.deepEqual(clears, [
    [{ r: 0.36, g: 0.42, b: 0.24 }, 128 / 255], [{ r: 0.1, g: 0.2, b: 0.3 }, 0.5],
    [{ r: 0.36, g: 0.42, b: 0.24 }, 128 / 255], [{ r: 0.1, g: 0.2, b: 0.3 }, 0.5],
  ]);
});

test('Furniture.signals() reuses its bulb colour', () => {
  const { THREE, made } = counting();
  const body = between(furniture, 'signals(t, force) {', '\n}\n// models that replace');
  const signals = new Function('THREE', 'signalState',
    `return function (t, force) { ${body.slice(body.indexOf('{') + 1, body.lastIndexOf('}'))} };`)(THREE, () => 0);
  const set = [];
  const f = { sig: [[1, 0]], bulbs: { setColorAt: (i, c) => set.push([i, { ...c }]), instanceColor: {} } };
  signals.call(f, 1, true); const first = made();
  signals.call(f, 2, true);
  assert.equal(made(), first, 'second call builds no new colour');
  assert.equal(set.length, 6);
  assert.deepEqual(set[2], [2, { r: 0.15, g: 3, b: 1.1 }], 'green bulb fully on for state 0');
});
