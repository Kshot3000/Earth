import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const index = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('the footer source link says where it goes', () => {
  // the link text is just "open source"; read out of context (a links
  // list, tabbing) nothing says it leads to the code on GitHub. The
  // label keeps the visible words first, so voice control ("click
  // open source") still matches the start of the name.
  assert.match(index, /<a href="https:\/\/github\.com\/Kshot3000\/Earth" aria-label="open source code on GitHub">open source<\/a>/);
});

test('the visible footer sentence stays as it is', () => {
  // only the accessible name changes; the page still reads
  // "Free and open source."
  assert.match(index, /Free and <a [^>]*>open source<\/a>\./);
});

test('the credit links keep their descriptive names', () => {
  // the neighbouring credit links already name their destinations,
  // so they need no label and should not gain one here
  for (const name of ['OpenStreetMap contributors', 'Overture Maps Foundation', 'OpenFreeMap', 'OpenMapTiles', 'Open-Meteo', 'Terrain Tiles']) {
    assert.match(index, new RegExp(`>${name}</a>`));
    assert.doesNotMatch(index, new RegExp(`aria-label="[^"]*">${name}</a>`));
  }
});
