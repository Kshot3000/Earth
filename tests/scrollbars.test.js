import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const game = read('../src/ui/game.css');
const site = read('../src/ui/site.css');

// the scrollable elements each sheet actually defines, so the
// scrollbar rules can never point at a panel that stopped scrolling
test('pause menu scrolls (overflow:auto) and gets a thin green scrollbar', () => {
  assert.match(game, /#menu\{[^}]*overflow:auto\}/);
  assert.match(game, /#menu\{scrollbar-width:thin;scrollbar-color:var\(--green\) transparent\}/);
  assert.match(game, /#menu::-webkit-scrollbar-thumb\{background:var\(--green\)/);
});

test('landing page gets a thin green scrollbar on ink', () => {
  assert.match(site, /:root\{scrollbar-width:thin;scrollbar-color:var\(--green\) var\(--ink\)\}/);
  assert.match(site, /::-webkit-scrollbar-thumb\{background:var\(--green\)/);
  assert.match(site, /::-webkit-scrollbar-track\{background:var\(--ink\)\}/);
});

test('town-search results scroll on paper and keep a paper track', () => {
  assert.match(site, /#hits\{[^}]*overflow:auto\}/);
  assert.match(site, /#hits\{scrollbar-width:thin;scrollbar-color:var\(--green\) var\(--paper\)\}/);
  assert.match(site, /#hits::-webkit-scrollbar-track\{background:var\(--paper\)\}/);
});
