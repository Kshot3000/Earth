import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const site = fs.readFileSync(new URL('../src/site.js', import.meta.url), 'utf8');

test('Enter on the globe chooses the map centre', () => {
  assert.match(site, /\$\('globe'\)\.addEventListener\('keydown'/);
  assert.match(site, /e\.key !== 'Enter'/);
  assert.match(site, /map\.getCenter\(\)\.wrap\(\)/);
  assert.match(site, /choose\(c\.lng, c\.lat/);
});

test('Enter on the controls inside the globe is left alone', () => {
  assert.match(site, /e\.target\.closest\('a, button'\)/);
});

test('choosing by keyboard moves focus to Explore here', () => {
  assert.match(site, /\$\('go'\)\.focus\(\)/);
});

test('the map canvas label explains the keys', () => {
  assert.match(site, /getCanvas\(\)\.setAttribute\('aria-label', 'Globe\. Arrow keys move, plus and minus zoom, Enter chooses the centre\.'\)/);
});
