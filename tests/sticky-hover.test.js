import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const game = fs.readFileSync(new URL('../src/ui/game.css', import.meta.url), 'utf8');
const site = fs.readFileSync(new URL('../src/ui/site.css', import.meta.url), 'utf8');

test('game controls do not stay lit after a touch tap', () => {
  // :hover sticks after a tap on touch screens, so Use/Jump/Menu
  // and talk options stayed brightened until the next tap; with
  // no hover-capable pointer the resting background wins again
  assert.match(game, /@media\(hover:none\)\{button:hover,\.btn:hover,select:hover\{background:rgba\(255,255,255,\.1\)\}/);
  assert.match(game, /\.go:hover\{background:var\(--green\)\}\}/);
});

test('landing controls do not stay lit after a touch tap', () => {
  assert.match(site, /@media\(hover:none\)\{#hits button:hover\{background:none\}/);
  assert.match(site, /a\.blade:hover\{background:var\(--green\);box-shadow:inset 0 0 0 2px var\(--green\),inset 0 0 0 4px #fff\}\}/);
});

test('real hover and keyboard focus highlighting stay', () => {
  // the guard is scoped to hover:none devices only; mouse hover
  // still brightens and search results still highlight on :focus
  assert.match(game, /button:hover,\.btn:hover,select:hover\{background:rgba\(255,255,255,\.2\)\}/);
  assert.match(site, /#hits button:hover,#hits button:focus\{background:#dde5df\}/);
});
