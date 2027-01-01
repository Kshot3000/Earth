import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const play = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');

test('the weather and time row is a group named by its heading', () => {
  assert.match(play, /<h2 id="wxHeading">Weather and time<\/h2>/);
  assert.match(play, /<div class="row" role="group" aria-labelledby="wxHeading"><select id="wxSel"/);
});

test('the settings row is a group named by its heading', () => {
  assert.match(play, /<h2 id="settingsHeading">Settings<\/h2>/);
  assert.match(play, /<div class="row" role="group" aria-labelledby="settingsHeading"><select id="qSel"/);
});

test('each heading id is used exactly once and labelled once', () => {
  for (const id of ['wxHeading', 'settingsHeading']) {
    assert.equal(play.split(`id="${id}"`).length - 1, 1, `${id} defined once`);
    assert.equal(play.split(`aria-labelledby="${id}"`).length - 1, 1, `${id} referenced once`);
  }
});
