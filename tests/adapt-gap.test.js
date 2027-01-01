import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// adapt() averages frames over a 4 s wall-clock window and only checks
// document.hidden at the decision instant. While the tab is hidden,
// requestAnimationFrame stops, so the first frame back closes a window
// spanning the whole hidden spell with almost no frames in it: it reads
// as very low fps, steps the render scale down, and counts a dip toward
// the wasSlow latch, though nothing was ever slow. A frame arriving
// after a long gap now restarts the measurement window instead.

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const line = main.split('\n').find((l) => l.includes('adapt(t) {'));
const body = line.slice(line.indexOf('{') + 1, line.lastIndexOf('}'));
const adapt = new Function('document', `return function (t) { ${body} };`)({ hidden: false });

function game() {
  const g = { scale: 1, resizes: 0, resize() { this.resizes++; } };
  g.run = (from, step, count) => { let t = from; for (let i = 0; i < count; i++) { adapt.call(g, t); t += step; } return t; };
  return g;
}

test('time in a hidden tab is not averaged in as slow frames', () => {
  const g = game();
  let t = g.run(0, 1000 / 60, 120); // two fast seconds, window still open
  t += 30000; // tab hidden for half a minute: no frames at all
  adapt.call(g, t); // first frame back
  assert.equal(g.scale, 1, 'render scale untouched by the hidden spell');
  assert.equal(g.resizes, 0);
  assert.equal(g.dips ?? 0, 0, 'no dip counted toward wasSlow');
});

test('fast frames after the gap keep the scale, slow frames still step it down', () => {
  const g = game();
  let t = g.run(0, 1000 / 60, 120);
  t += 30000;
  t = g.run(t, 1000 / 60, 300); // five fast seconds after returning
  assert.equal(g.scale, 1);
  g.run(t, 50, 100); // five seconds at 20 fps: genuinely slow
  assert.equal(g.scale, 0.85, 'sustained low fps still steps down');
  assert.equal(g.resizes, 1);
});

test('an uninterrupted slow window behaves as before', () => {
  const g = game();
  g.run(0, 50, 100);
  assert.equal(g.scale, 0.85);
  assert.equal(g.dips, 1);
});
