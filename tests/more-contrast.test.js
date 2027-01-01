import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const game = fs.readFileSync(new URL('../src/ui/game.css', import.meta.url), 'utf8');
const site = fs.readFileSync(new URL('../src/ui/site.css', import.meta.url), 'utf8');

// the appended block answering both OS requests, if present
const block = (css) => css.match(/@media\(prefers-contrast:more\),\(prefers-reduced-transparency:reduce\)\{[^}]*(\}[^}]*)*\}/)?.[0] ?? '';

test('both stylesheets answer more-contrast and reduced-transparency requests', () => {
  assert.ok(block(game), 'game.css has the media block');
  assert.ok(block(site), 'site.css has the media block');
});

test('the game glass panels go solid instead of showing the sky through', () => {
  // --glass is 72% opacity, the talk panel 90%, the menu 95%: over a
  // bright sky the text contrast depends on what is behind the panel
  assert.match(block(game), /--glass:var\(--ink\)/);
  assert.match(block(game), /#talk,#menu\{background:var\(--ink\)\}/);
});

test('the landing chosen-place panel goes solid and the footer is full strength', () => {
  assert.match(block(site), /#chosen\{background:var\(--ink\)\}/);
  assert.match(block(site), /footer\{opacity:1\}/);
});
