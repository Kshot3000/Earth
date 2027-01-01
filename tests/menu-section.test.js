import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const play = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');

test('the first pause-menu section is named by its first heading', () => {
  // a <section> only becomes a region landmark once it has an accessible
  // name; this one (Get around / Weather and time / Settings) had
  // headings but no name, so assistive tech could not jump to it by
  // landmark, unlike the Controls section beside it
  assert.match(play, /<section aria-labelledby="ridesHeading">\s*<h2 id="ridesHeading">Get around<\/h2>/);
});

test('the rides heading id is defined and referenced exactly once', () => {
  assert.equal(play.split('id="ridesHeading"').length - 1, 1);
  assert.equal(play.split('aria-labelledby="ridesHeading"').length - 1, 1);
});

test('the named section still holds the rides, weather and settings rows', () => {
  const section = play.match(/<section aria-labelledby="ridesHeading">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(section, 'menu section found');
  assert.match(section, /<div class="grid" id="rides"><\/div>/);
  assert.match(section, /<h2>Weather and time<\/h2>/);
  assert.match(section, /<h2>Settings<\/h2>/);
});
