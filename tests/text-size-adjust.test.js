import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const game = fs.readFileSync(new URL('../src/ui/game.css', import.meta.url), 'utf8');
const site = fs.readFileSync(new URL('../src/ui/site.css', import.meta.url), 'utf8');

test('the play page keeps its declared text size on iOS', () => {
  // without this, iOS Safari auto-inflates text in landscape and the
  // HUD readouts and pause menu no longer fit their layout; pinch
  // zoom is a separate setting and stays available
  assert.match(game, /:root\{-webkit-text-size-adjust:100%;text-size-adjust:100%\}/);
});

test('the landing page keeps its declared text size on iOS', () => {
  assert.match(site, /:root\{-webkit-text-size-adjust:100%;text-size-adjust:100%\}/);
});

test('neither page disables pinch zoom to get there', () => {
  // text-size-adjust must not be paired with a viewport that blocks
  // scaling; the stylesheets carry no such rule
  assert.doesNotMatch(game + site, /user-scalable|maximum-scale/);
});
