import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');
const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const tag = (id) => html.match(new RegExp(`<[^>]*id="${id}"[^>]*>`))?.[0];

test('the loading step is announced as it changes', () => {
  const step = tag('loadStep');
  assert.ok(step, 'loadStep exists');
  assert.match(step, /role="status"/);
});

test('the loading bar is a progressbar from 0 to 100', () => {
  const bar = tag('loadBar');
  assert.ok(bar, 'loadBar exists');
  assert.match(bar, /role="progressbar"/);
  assert.match(bar, /aria-label="Loading progress"/);
  assert.match(bar, /aria-valuemin="0"/);
  assert.match(bar, /aria-valuemax="100"/);
  assert.match(bar, /aria-valuenow="0"/);
});

test('step() keeps aria-valuenow in step with the bar width', () => {
  const step = main.match(/^const step = \(t, p\) => \{.*\};$/m)?.[0];
  assert.ok(step, 'step() exists');
  assert.match(step, /const bar = \$\('loadBar'\)/);
  assert.match(step, /bar\.style\.width = `\$\{p\}%`/);
  assert.match(step, /bar\.setAttribute\('aria-valuenow', p\)/);
});

test('every step() percentage fits the progressbar range', () => {
  const percents = [...main.matchAll(/step\('[^']*', (\d+)\)/g)].map((m) => +m[1]);
  assert.ok(percents.length >= 5, 'step calls found');
  for (const p of percents) assert.ok(p >= 0 && p <= 100, `${p} in range`);
  assert.equal(Math.max(...percents), 100, 'loading finishes at 100');
});
