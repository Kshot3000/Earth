import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const play = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');
const index = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../src/ui/game.css', import.meta.url), 'utf8');
const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

test('the play page has exactly one h1 and it is the loading place name', () => {
  const h1s = play.match(/<h1[\s>]/g) || [];
  assert.equal(h1s.length, 1, `play.html should carry one h1, found ${h1s.length}`);
  assert.match(play, /<h1 class="blade" id="loadPlace">Finding the place<\/h1>/);
});

test('the landing page keeps exactly one h1', () => {
  const h1s = index.match(/<h1[\s>]/g) || [];
  assert.equal(h1s.length, 1, `index.html should carry one h1, found ${h1s.length}`);
});

test('the game still writes the place name into the heading, layout unshifted', () => {
  assert.match(main, /\$\('loadPlace'\)\.textContent = this\.placeName/);
  // an h1 brings a default margin the old div did not have; the loading
  // blade rule must reset it so the loading screen does not move
  assert.match(css, /#load \.blade\{[^}]*margin:0/);
});
