import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const game = fs.readFileSync(new URL('../src/ui/game.css', import.meta.url), 'utf8');
const site = fs.readFileSync(new URL('../src/ui/site.css', import.meta.url), 'utf8');

test('holding the touch controls cannot select HUD text or pop the callout', () => {
  // the joystick and Use/Jump/Menu buttons are held, not tapped: a long
  // press must not select the street blade, weather or speed readout,
  // nor raise the iOS long-press callout over the game
  assert.match(game, /#hud,#load,#talkOpts\{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none\}/);
});

test('game controls do not flash the default grey tap box', () => {
  assert.match(game, /button,select,\.btn\{-webkit-tap-highlight-color:transparent\}/);
});

test('landing controls do not flash the default grey tap box', () => {
  assert.match(site, /button,a\{-webkit-tap-highlight-color:transparent\}/);
});
