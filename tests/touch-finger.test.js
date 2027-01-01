import test from 'node:test';
import assert from 'node:assert/strict';

// The canvas drag tracks one pointer and ignores releases from any other,
// but the touch stick and Jump button did not: a second finger landing on
// the stick stole the tracked id, and lifting either finger zeroed movement
// while the other was still down. Jump had the same shape - second finger
// down, first finger up, jump/brake cleared while Jump was still held.

const win = {}, els = {};
const el = () => {
  const handlers = {};
  return {
    hidden: true, style: {}, firstElementChild: { style: {} }, handlers,
    classList: { add() {} }, setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    addEventListener(t, fn) { handlers[t] = fn; },
    fire(t, e) { handlers[t]?.(e); },
  };
};
globalThis.addEventListener = (t, fn) => { win[t] = fn; };
globalThis.matchMedia = () => ({ matches: true }); // coarse pointer: touch UI on
globalThis.document = {
  body: el(), pointerLockElement: null, addEventListener() {},
  getElementById: (id) => (els[id] ??= el()), exitPointerLock() {},
};
const on = {
  any() {}, use() {}, menu() {}, camera() {}, horn() {}, digit() {},
  talking: () => false, driving: () => false,
};
const { createInput } = await import('../src/ui/input.js');
const k = createInput(el(), on);
const stick = els.stick, jump = els.tJ;
const down = (id, x = 65 + 48, y = 65) => ({ pointerId: id, clientX: x, clientY: y });

test('a second finger on the stick does not steal it, and lifting it does not stop movement', () => {
  stick.fire('pointerdown', down(1));
  assert.equal(k.x, 1);
  stick.fire('pointerdown', down(2, 65 - 48)); // second finger, opposite side
  assert.equal(k.x, 1); // still the first finger's stick
  stick.fire('pointerup', down(2));
  assert.equal(k.x, 1); // first finger still down
  stick.fire('pointermove', down(1, 65, 65 - 48));
  assert.equal(k.y, 1); // and still steering
  stick.fire('pointerup', down(1));
  assert.equal(k.x, 0);
  assert.equal(k.y, 0);
});

test('Jump stays held until the finger that pressed it lifts', () => {
  jump.fire('pointerdown', down(3));
  assert.equal(k.jump, true);
  jump.fire('pointerdown', down(4)); // second finger joins
  jump.fire('pointerup', down(4)); // and leaves first
  assert.equal(k.jump, true);
  assert.equal(k.brake, true);
  jump.fire('pointercancel', down(3));
  assert.equal(k.jump, false);
  assert.equal(k.brake, false);
});

test('a single finger still drives the stick and Jump exactly as before', () => {
  stick.fire('pointerdown', down(5, 65, 65 + 48));
  assert.equal(k.y, -1);
  stick.fire('pointercancel', down(5));
  assert.equal(k.y, 0);
  jump.fire('pointerdown', down(6));
  assert.equal(k.jump, true);
  jump.fire('pointerup', down(6));
  assert.equal(k.jump, false);
});
