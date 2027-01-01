import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

const sections = [
  ['town', 'townHeading', 'First stop: Kenosha, Wisconsin'],
  ['kind text', 'kindHeading', 'An open city where you help out'],
  ['places', 'placesHeading', 'Other places to try'],
];

test('each landing section is a landmark named by its heading', () => {
  // a <section> only becomes a region landmark once it has an
  // accessible name; these three had headings but no name, unlike
  // the picker section above them
  for (const [cls, id] of sections) {
    assert.match(html, new RegExp(`<section class="${cls}" aria-labelledby="${id}">`), cls);
  }
});

test('every aria-labelledby target is the section heading itself', () => {
  for (const [, id, text] of sections) {
    assert.match(html, new RegExp(`<h2 id="${id}">${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</h2>`), id);
  }
});

test('the picker section keeps its existing label', () => {
  assert.match(html, /<section class="pick" aria-label="Pick a place">/);
});
