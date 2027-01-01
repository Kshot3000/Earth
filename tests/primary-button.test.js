import test from 'node:test';
import assert from 'node:assert/strict';

// The canvas pointerdown handler did not look at which mouse button was
// pressed: a right- or middle-button press started the audio, requested
// pointer lock and began a look drag, and then the browser context menu
// opened over the game because nothing prevented it on the canvas. Only
// the primary button should grab the view, and the canvas should not
// offer a context menu. Touch and pen presses carry button 0 and are
// unaffected.

const win = {};
let locks = 0, anys = 0;
const el = () => {
  const handlers = {};
  return {
    hidden: true, style: {}, firstElementChild: { style: {} }, handlers,
    classList: { add() {} }, setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    requestPointerLock() { locks++; },
    addEventListener(t, fn) { handlers[t] = fn; },
    fire(t, e) { handlers[t]?.(e); },
  };
};
globalThis.addEventListener = (t, fn) => { win[t] = fn; };
globalThis.matchMedia = () => ({ matches: false }); // fine pointer: no touch UI
globalThis.document = {
  body: el(), pointerLockElement: null, addEventListener() {},
  getElementById: () => el(), exitPointerLock() {},
};
const on = {
  any() { anys++; }, use() {}, menu() {}, camera() {}, horn() {}, digit() {},
  talking: () => false, driving: () => false,
};
const { createInput } = await import('../src/ui/input.js');
const canvas = el();
const k = createInput(canvas, on);
const press = (button, pointerType = 'mouse', id = 1) =>
  canvas.fire('pointerdown', { pointerId: id, pointerType, button, clientX: 10, clientY: 10 });

test('right and middle buttons do not grab the view', () => {
  press(2);
  press(1);
  assert.equal(locks, 0);
  assert.equal(anys, 0);
  canvas.fire('pointermove', { pointerId: 1, pointerType: 'mouse', clientX: 60, clientY: 10 });
  assert.equal(k.lx, 0); // no drag was started
});

test('the primary button still locks and drags', () => {
  locks = 0; anys = 0; k.lx = 0;
  press(0);
  assert.equal(locks, 1);
  assert.equal(anys, 1);
  canvas.fire('pointermove', { pointerId: 1, pointerType: 'mouse', clientX: 60, clientY: 10 });
  assert.ok(k.lx > 0);
  canvas.fire('pointerup', { pointerId: 1 });
});

test('the canvas context menu is prevented', () => {
  let prevented = false;
  canvas.fire('contextmenu', { preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
});
