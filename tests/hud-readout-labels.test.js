import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');

const tag = (id) => html.match(new RegExp(`<\\w+[^>]*\\bid="${id}"[^>]*>`))?.[0];

test('the weather and time readout is a labelled group', () => {
  // a bare div's aria-label is ignored; role="group" makes the label
  // reachable, so the temperature, condition and clock read with context
  assert.match(tag('wx'), /role="group"/);
  assert.match(tag('wx'), /aria-label="Weather and time"/);
});

test('the speed readout is a labelled group', () => {
  assert.match(tag('dash'), /role="group"/);
  assert.match(tag('dash'), /aria-label="Speed"/);
});

test('the readouts keep their live contents', () => {
  // labelling must not drop the elements main.js writes into
  for (const id of ['wxT', 'wxL', 'clock', 'speed', 'unit', 'extra']) {
    assert.ok(tag(id), `#${id} still exists`);
  }
});
