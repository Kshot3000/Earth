import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const play = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');

test('the pause-menu Controls section is named by its heading', () => {
  // a <section> only becomes a region landmark once it has an accessible
  // name; this one had a heading but no name, so assistive tech could
  // not jump to the controls list by landmark
  assert.match(play, /<section aria-labelledby="controlsHeading">\s*<h2 id="controlsHeading">Controls<\/h2>/);
});

test('the controls heading id is defined and referenced exactly once', () => {
  assert.equal(play.split('id="controlsHeading"').length - 1, 1);
  assert.equal(play.split('aria-labelledby="controlsHeading"').length - 1, 1);
});

test('the named section still holds the keys list', () => {
  const section = play.match(/<section aria-labelledby="controlsHeading">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(section, 'controls section found');
  assert.match(section, /<dl class="keys">/);
  assert.match(section, /<dt>M or Esc<\/dt><dd>This menu<\/dd>/);
});
