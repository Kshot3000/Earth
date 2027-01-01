import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const index = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const site = fs.readFileSync(new URL('../src/site.js', import.meta.url), 'utf8');

test('the Explore link names the picked place', () => {
  // the link text is just "Explore here"; read out of context (a links
  // list, tabbing) nothing says which place it starts the game in.
  // The label keeps the visible words first, so voice control
  // ("click Explore here") still matches the start of the name.
  assert.match(site, /setAttribute\('aria-label', `Explore here: \$\{label\}`\)/);
});

test('the label is the same name or coordinates shown in the panel', () => {
  // one label value feeds both the panel heading and the link name,
  // so the two can never disagree about where the link goes
  assert.match(site, /const label = name \|\| `\$\{Math\.abs\(lat\)\.toFixed\(3\)\}°/);
  assert.match(site, /\$\('chosenName'\)\.textContent = label;/);
});

test('the visible link text stays as it is, with no static label', () => {
  // only the accessible name changes, and it is set when a place is
  // picked; the page still shows "Explore here"
  assert.match(index, /<a class="btn" id="go">Explore here<\/a>/);
});
