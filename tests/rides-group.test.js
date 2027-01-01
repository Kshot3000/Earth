import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');
const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

const tag = (id) => html.match(new RegExp(`<\\w+[^>]*\\bid="${id}"[^>]*>`))?.[0];

test('the ride buttons are a labelled group', () => {
  // the buttons main.js builds (Walk, Bicycle, Sedan, ...) sat in a bare
  // div; role="group" ties them to their heading for assistive tech
  assert.match(tag('rides'), /role="group"/);
  assert.match(tag('rides'), /aria-label="Get around"/);
});

test('the group label matches the visible heading', () => {
  assert.match(html, /<h2>Get around<\/h2>\s*<div class="grid" id="rides"/);
});

test('main.js still fills the group with ride buttons', () => {
  assert.match(main, /\$\('rides'\)\.replaceChildren\(/);
  for (const label of ['Walk', 'Bicycle', 'Sedan', 'Light plane']) {
    assert.ok(main.includes(`'${label}'`), `${label} button still built`);
  }
});
