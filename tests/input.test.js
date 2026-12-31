import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInput } from '../src/ui/input.js';

// Minimal DOM stubs: createInput only registers listeners and reads a few
// globals, so each test builds a fresh harness and fires synthetic events.
function harness({ coarse = false } = {}) {
  const win = {}, doc = {}, els = {};
  const el = (id) => els[id] ??= {
    id, hidden: true, onclick: null, style: {}, firstElementChild: { style: {} },
    classList: { added: [], add(c) { this.added.push(c); } },
    listeners: {}, captured: [],
    addEventListener(t, f) { (this.listeners[t] ??= []).push(f); },
    setPointerCapture(id) { this.captured.push(id); },
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    fire(t, e = {}) { for (const f of this.listeners[t] ?? []) f(e); },
  };
  const canvas = el('canvas'); canvas.lockRequests = 0;
  canvas.requestPointerLock = () => { canvas.lockRequests++; return Promise.resolve(); };
  const calls = [];
  const on = {};
  for (const n of ['use', 'camera', 'menu', 'horn', 'any']) on[n] = () => calls.push(n);
  on.digit = (d) => calls.push('digit' + d);
  on.talking = () => harness.talking ?? false;
  on.driving = () => harness.driving ?? false;
  globalThis.addEventListener = (t, f) => { (win[t] ??= []).push(f); };
  globalThis.matchMedia = () => ({ matches: coarse });
  globalThis.document = {
    body: el('body'), pointerLockElement: null, exits: 0,
    addEventListener: (t, f) => { (doc[t] ??= []).push(f); },
    getElementById: el, exitPointerLock() { this.exits++; },
  };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => harness.pads ?? [] } });
  const k = createInput(canvas, on);
  const key = (type, code, extra = {}) => {
    const e = { code, target: { closest: () => null }, prevented: 0, preventDefault() { this.prevented++; }, ...extra };
    for (const f of win[type] ?? []) f(e);
    return e;
  };
  return { k, canvas, calls, el, key, doc, win, down: (c, x) => key('keydown', c, x), up: (c) => key('keyup', c) };
}

test('initial state is neutral and reports non-touch', () => {
  const { k } = harness();
  assert.deepEqual([k.x, k.y, k.lx, k.ly], [0, 0, 0, 0]);
  assert.deepEqual([k.run, k.brake, k.jump, k.touch], [false, false, false, false]);
});

test('WASD and arrows drive the axes; opposing keys cancel', () => {
  const { k, down, up } = harness();
  down('KeyW'); assert.equal(k.y, 1);
  down('ArrowRight'); assert.equal(k.x, 1);
  down('KeyA'); assert.equal(k.x, 0); // A and Right cancel
  up('ArrowRight'); assert.equal(k.x, -1);
  down('KeyS'); assert.equal(k.y, 0);
  up('KeyW'); assert.equal(k.y, -1);
  up('KeyA'); up('KeyS'); assert.deepEqual([k.x, k.y], [0, 0]);
});

test('shift runs, space brakes and jumps until released', () => {
  const { k, down, up } = harness();
  down('ShiftRight'); assert.equal(k.run, true);
  down('Space'); assert.deepEqual([k.brake, k.jump], [true, true]);
  up('Space'); assert.deepEqual([k.brake, k.jump], [false, false]);
  up('ShiftRight'); assert.equal(k.run, false);
});

test('action keys and digits fire their callbacks once per press', () => {
  const { calls, down } = harness();
  for (const c of ['KeyE', 'KeyC', 'KeyM', 'Escape', 'KeyH', 'Digit1', 'Digit9', 'Digit0']) down(c);
  assert.deepEqual(calls, ['use', 'camera', 'menu', 'menu', 'horn', 'digit1', 'digit9']);
});

test('repeats, modified keys and form fields are ignored', () => {
  const { k, calls, down } = harness();
  down('KeyE', { repeat: true });
  down('KeyE', { ctrlKey: true });
  down('KeyW', { metaKey: true });
  down('KeyW', { target: { closest: (s) => (s === 'select,input' ? {} : null) } });
  assert.deepEqual(calls, []);
  assert.equal(k.y, 0);
});

test('space and arrows preventDefault except on buttons and links', () => {
  const { down } = harness();
  assert.equal(down('Space').prevented, 1);
  assert.equal(down('ArrowUp').prevented, 1);
  assert.equal(down('KeyW').prevented, 0);
  const onButton = { target: { closest: (s) => (s === 'button,a' ? {} : null) } };
  assert.equal(down('Space', onButton).prevented, 0);
});

test('window blur clears held keys', () => {
  const h = harness();
  h.down('KeyW'); h.down('ShiftLeft');
  assert.deepEqual([h.k.y, h.k.run], [1, true]);
  for (const f of h.win.blur ?? []) f();
  assert.deepEqual([h.k.y, h.k.run], [0, false]);
});

test('pause clears keys, exits pointer lock, and only M works while paused', () => {
  const h = harness();
  h.down('KeyW'); assert.equal(h.k.y, 1);
  h.k.pause(true);
  assert.equal(h.k.y, 0);
  assert.equal(globalThis.document.exits, 1);
  h.down('KeyW'); h.down('KeyE');
  assert.deepEqual([h.k.y, h.calls], [0, []]);
  h.down('KeyM');
  assert.deepEqual(h.calls, ['menu']);
  h.k.pause(false);
  h.down('KeyW'); assert.equal(h.k.y, 1);
});

test('mouse drag looks at 1.4x, second pointer ignored, release ends drag', () => {
  const h = harness();
  h.canvas.fire('pointerdown', { pointerType: 'mouse', pointerId: 1, clientX: 100, clientY: 50 });
  assert.deepEqual(h.calls, ['any']);
  assert.equal(h.canvas.lockRequests, 1);
  assert.deepEqual(h.canvas.captured, [1]);
  h.canvas.fire('pointermove', { pointerId: 1, pointerType: 'mouse', clientX: 110, clientY: 40 });
  assert.deepEqual([h.k.lx, h.k.ly], [14, -14]);
  h.canvas.fire('pointerdown', { pointerType: 'mouse', pointerId: 2, clientX: 0, clientY: 0 });
  h.canvas.fire('pointermove', { pointerId: 2, pointerType: 'mouse', clientX: 50, clientY: 50 });
  assert.deepEqual([h.k.lx, h.k.ly], [14, -14]); // drag still owned by pointer 1
  h.canvas.fire('pointerup', { pointerId: 1 });
  h.canvas.fire('pointermove', { pointerId: 1, pointerType: 'mouse', clientX: 200, clientY: 200 });
  assert.deepEqual([h.k.lx, h.k.ly], [14, -14]);
});

test('touch drag looks at 2.4x and does not request pointer lock', () => {
  const h = harness();
  h.canvas.fire('pointerdown', { pointerType: 'touch', pointerId: 7, clientX: 0, clientY: 0 });
  assert.equal(h.canvas.lockRequests, 0);
  h.canvas.fire('pointermove', { pointerId: 7, pointerType: 'touch', clientX: 10, clientY: 5 });
  assert.deepEqual([h.k.lx, h.k.ly], [24, 12]);
  h.canvas.fire('pointercancel', { pointerId: 7 });
  h.canvas.fire('pointermove', { pointerId: 7, pointerType: 'touch', clientX: 20, clientY: 5 });
  assert.deepEqual([h.k.lx, h.k.ly], [24, 12]);
});

test('pointer-locked movement uses raw deltas; losing lock opens menu', () => {
  const h = harness();
  const fireDoc = () => { for (const f of h.doc.pointerlockchange ?? []) f(); };
  fireDoc(); // never had lock: no menu
  assert.deepEqual(h.calls, []);
  globalThis.document.pointerLockElement = h.canvas;
  fireDoc();
  h.canvas.fire('pointermove', { pointerId: 1, pointerType: 'mouse', movementX: 3, movementY: -2, clientX: 999, clientY: 999 });
  assert.deepEqual([h.k.lx, h.k.ly], [3, -2]);
  globalThis.document.pointerLockElement = null;
  fireDoc();
  assert.deepEqual(h.calls, ['menu']);
  // while talking, losing lock does not open the menu
  harness.talking = true;
  globalThis.document.pointerLockElement = h.canvas; fireDoc();
  globalThis.document.pointerLockElement = null; fireDoc();
  assert.deepEqual(h.calls, ['menu']);
  harness.talking = false;
});

test('gamepad poll: deadzone, look axes, edge-triggered buttons', () => {
  const h = harness();
  h.k.poll(); // no pad: no-op
  const pad = { axes: [0.1, -0.5, 0.5, -0.5], buttons: Array.from({ length: 11 }, () => ({ pressed: false, value: 0 })) };
  harness.pads = [pad];
  h.k.poll();
  assert.equal(h.k.x, 0); // inside 0.16 deadzone
  assert.equal(h.k.y, 0.5); // axis inverted
  assert.deepEqual([h.k.lx, h.k.ly], [5.5, -4.5]);
  pad.buttons[2].pressed = true; pad.buttons[9].pressed = true;
  h.k.poll(); h.k.poll(); // held: fires once
  assert.deepEqual(h.calls, ['use', 'menu']);
  pad.buttons[0].pressed = true; h.k.poll();
  assert.deepEqual([h.k.brake, h.k.jump], [true, true]);
  pad.buttons[0].pressed = false; h.k.poll();
  assert.deepEqual([h.k.brake, h.k.jump], [false, false]);
  harness.pads = [];
});

test('gamepad driving uses triggers for throttle and releases cleanly', () => {
  const h = harness();
  harness.driving = true;
  const pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 11 }, () => ({ pressed: false, value: 0 })) };
  pad.buttons[7].value = 0.8; pad.buttons[6].value = 0.3; pad.buttons[10].value = 1;
  harness.pads = [pad];
  h.k.poll();
  assert.ok(Math.abs(h.k.y - 0.5) < 1e-9);
  assert.equal(h.k.run, true);
  assert.equal(h.k.pad, true);
  pad.buttons[7].value = pad.buttons[6].value = pad.buttons[10].value = 0;
  h.k.poll(); // pad goes neutral: axes handed back
  assert.deepEqual([h.k.x, h.k.y, h.k.run, h.k.pad], [0, 0, false, false]);
  harness.pads = []; harness.driving = false;
});

test('touch stick: deadzone, clamp, run past the rim, knob follows, release resets', () => {
  const h = harness({ coarse: true });
  assert.equal(h.k.touch, true);
  assert.deepEqual(h.el('body').classList.added, ['touch']);
  assert.equal(h.el('touch').hidden, false);
  const stick = h.el('stick'), knob = stick.firstElementChild;
  stick.fire('pointerdown', { pointerId: 3, clientX: 65 + 4, clientY: 65 }); // inside deadzone
  assert.deepEqual([h.k.x, h.k.y], [0, 0]);
  stick.fire('pointermove', { pointerId: 3, clientX: 65 + 96, clientY: 65 }); // 2x past rim
  assert.equal(h.k.x, 1); // clamped to unit circle
  assert.equal(h.k.run, true); // raw length 2 > 1.15
  assert.equal(knob.style.transform, 'translate(40px,0px)');
  stick.fire('pointermove', { pointerId: 99, clientX: 65, clientY: 65 - 48 }); // other pointer ignored
  assert.equal(h.k.x, 1);
  stick.fire('pointerup', { pointerId: 3 });
  assert.deepEqual([h.k.x, h.k.y, h.k.run], [0, 0, false]);
  assert.equal(knob.style.transform, '');
});

test('touch buttons wire use/menu and jump-brake', () => {
  const h = harness({ coarse: true });
  h.el('tE').onclick(); h.el('tM').onclick();
  assert.deepEqual(h.calls, ['use', 'menu']);
  h.el('tJ').fire('pointerdown');
  assert.deepEqual([h.k.jump, h.k.brake], [true, true]);
  h.el('tJ').fire('pointerup');
  assert.deepEqual([h.k.jump, h.k.brake], [false, false]);
});
