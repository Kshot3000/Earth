import test from 'node:test';
import assert from 'node:assert/strict';

// The blur handler and k.pause(true) clear the held-key set, so movement
// stops when the window loses focus or the menu opens. Neither cleared
// k.jump: hold Space, Alt-Tab away (the keyup never arrives), let go and
// come back, and the player jumped again on landing though Space was no
// longer held.

const win = {};
const el = () => ({
  hidden: true, style: {}, firstElementChild: { style: {} },
  classList: { add() {} }, setPointerCapture() {},
  getBoundingClientRect: () => ({ left: 0, top: 0 }),
  addEventListener() {},
});
globalThis.addEventListener = (t, fn) => { win[t] = fn; };
globalThis.matchMedia = () => ({ matches: false });
globalThis.document = {
  body: el(), pointerLockElement: null, addEventListener() {},
  getElementById: () => el(), exitPointerLock() {},
};
const on = {
  any() {}, use() {}, menu() {}, camera() {}, horn() {}, digit() {},
  talking: () => false, driving: () => false,
};
const { createInput } = await import('../src/ui/input.js');
const k = createInput(el(), on);
const key = (code) => ({ code, target: {}, preventDefault() {} });

test('losing focus releases a held jump, not just the movement keys', () => {
  win.keydown(key('KeyW'));
  win.keydown(key('Space'));
  assert.equal(k.jump, true);
  win.blur();
  assert.equal(k.y, 0);
  assert.equal(k.jump, false);
});

test('opening the menu releases a held jump too', () => {
  win.keydown(key('Space'));
  assert.equal(k.jump, true);
  k.pause(true);
  assert.equal(k.jump, false);
  k.pause(false);
});

test('a normal press and release still jumps exactly once', () => {
  win.keydown(key('Space'));
  assert.equal(k.jump, true);
  win.keyup(key('Space'));
  assert.equal(k.jump, false);
});
