import test from 'node:test';
import assert from 'node:assert/strict';

// on.any() is what starts the AudioContext (main.js wires it to
// audio.start()). It used to fire only from canvas pointerdown and the
// touch stick, so a keyboard-only player walking on foot heard nothing
// until they clicked or got in a car. Every first input should start it.

const listeners = {};
const el = () => ({
  hidden: true, style: {}, firstElementChild: { style: {} },
  classList: { add() {} }, setPointerCapture() {},
  getBoundingClientRect: () => ({ left: 0, top: 0 }),
  addEventListener(t, fn) { (this.on ??= {})[t] = fn; },
});
const els = { touch: el(), stick: el(), tE: el(), tJ: el(), tM: el() };
globalThis.addEventListener = (t, fn) => { listeners[t] = fn; };
globalThis.matchMedia = () => ({ matches: true });
globalThis.document = {
  body: el(), pointerLockElement: null, addEventListener() {},
  getElementById: (id) => els[id],
};

const calls = { any: 0, use: 0, menu: 0 };
const on = {
  any: () => calls.any++, use: () => calls.use++, menu: () => calls.menu++,
  camera() {}, horn() {}, digit() {}, talking: () => false, driving: () => false,
};
const { createInput } = await import('../src/ui/input.js');
const k = createInput(el(), on);
const key = (code, extra = {}) => listeners.keydown({
  code, target: { closest: () => null }, preventDefault() {}, ...extra,
});

test('a key press starts the audio, so WASD walking is not silent', () => {
  key('KeyW');
  assert.equal(calls.any, 1);
  assert.equal(k.y, 1);
});

test('keys aimed at a form field or a browser shortcut do not', () => {
  key('KeyW', { target: { closest: (s) => s.includes('input') } });
  key('KeyR', { ctrlKey: true });
  assert.equal(calls.any, 1);
});

test('the touch Use, Jump and Menu buttons start the audio too', () => {
  els.tE.onclick();
  assert.equal(calls.any, 2);
  assert.equal(calls.use, 1);
  els.tJ.on.pointerdown();
  assert.equal(calls.any, 3);
  assert.equal(k.jump, true);
  els.tM.onclick();
  assert.equal(calls.any, 4);
  assert.equal(calls.menu, 1);
});
