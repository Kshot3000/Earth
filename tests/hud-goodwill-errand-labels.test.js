import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');

const tag = (id) => html.match(new RegExp(`<\\w+[^>]*\\bid="${id}"[^>]*>`))?.[0];

test('the Goodwill readout is a labelled group', () => {
  // a bare div's aria-label is ignored; role="group" makes the label
  // reachable, so the score reads as Goodwill, not a stray number
  assert.match(tag('good'), /role="group"/);
  assert.match(tag('good'), /aria-label="Goodwill"/);
});

test('the current errand readout is a labelled group', () => {
  assert.match(tag('job'), /role="group"/);
  assert.match(tag('job'), /aria-label="Current errand"/);
});

test('the readouts keep their live contents', () => {
  // labelling must not drop the elements main.js writes into, nor the
  // button that gives the errand up
  for (const id of ['goodN', 'jobText', 'jobDist', 'jobX']) {
    assert.ok(tag(id), `#${id} still exists`);
  }
  assert.match(tag('jobX'), /aria-label="Give up this errand"/);
});
