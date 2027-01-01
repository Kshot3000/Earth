import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const game = fs.readFileSync(new URL('../src/ui/game.css', import.meta.url), 'utf8');
const site = fs.readFileSync(new URL('../src/ui/site.css', import.meta.url), 'utf8');

test('game controls answer rapid taps without double-tap zoom', () => {
  // touch Use/Jump/Menu and talk options get tapped in quick
  // succession; without touch-action the browser may treat the
  // second tap as a double-tap zoom instead of a press
  assert.match(game, /button,a,select\{touch-action:manipulation\}/);
});

test('landing controls answer rapid taps without double-tap zoom', () => {
  assert.match(site, /button,a,input\{touch-action:manipulation\}/);
});

test('the canvas and joystick still own their touches outright', () => {
  // manipulation is for controls only; the game view and stick
  // must keep touch-action:none so drags never scroll or zoom
  assert.match(game, /#view\{[^}]*touch-action:none[;}]/);
  assert.match(game, /#stick\{[^}]*touch-action:none[;}]/);
});
