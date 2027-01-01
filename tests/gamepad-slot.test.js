import test from 'node:test';
import assert from 'node:assert/strict';

// navigator.getGamepads() returns a sparse array: empty slots are null,
// and a pad keeps its slot when another device is unplugged. poll() used
// to read slot 0 only, so a controller in any other slot did nothing.

const el = () => ({
  hidden: true, style: {}, firstElementChild: { style: {} },
  classList: { add() {} }, setPointerCapture() {},
  getBoundingClientRect: () => ({ left: 0, top: 0 }),
  addEventListener() {},
});
globalThis.addEventListener = () => {};
globalThis.matchMedia = () => ({ matches: false });
globalThis.document = {
  body: el(), pointerLockElement: null, addEventListener() {},
  getElementById: () => el(),
};
let pads = [];
Object.defineProperty(globalThis, 'navigator', {
  configurable: true, value: { getGamepads: () => pads },
});
const calls = { use: 0, menu: 0 };
const on = {
  any() {}, use: () => calls.use++, menu: () => calls.menu++,
  camera() {}, horn() {}, digit() {}, talking: () => false, driving: () => false,
};
const { createInput } = await import('../src/ui/input.js');
const k = createInput(el(), on);
const pad = (axes, pressed = []) => ({
  connected: true, axes,
  buttons: Array.from({ length: 11 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })),
});

test('a pad in slot 1 behind an empty slot 0 still drives', () => {
  pads = [null, pad([0.5, -1, 0, 0])];
  k.poll();
  assert.equal(k.x, 0.5);
  assert.equal(k.y, 1);
});

test('its buttons work too, and a disconnected pad is skipped', () => {
  pads = [{ ...pad([0, 0, 0, 0], [9]), connected: false }, null, pad([0, 0, 0, 0], [2])];
  k.poll();
  assert.equal(calls.menu, 0);
  assert.equal(calls.use, 1);
});

test('no pads at all is a quiet no-op', () => {
  pads = [null, null];
  k.poll();
  assert.equal(calls.use, 1);
});
