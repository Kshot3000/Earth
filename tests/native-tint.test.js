import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const game = read('../src/ui/game.css');
const site = read('../src/ui/site.css');

// palette variables each sheet already defines, so the tint can
// never drift from the colours the rest of the UI uses
const vars = (css) => Object.fromEntries(
  [...css.matchAll(/(--[\w-]+):(#[0-9a-f]+)/gi)].map((m) => [m[1], m[2]]));

test('both sheets tint selected text sodium on ink', () => {
  for (const css of [game, site]) {
    assert.match(css, /::selection\{background:var\(--sodium\);color:var\(--ink\)\}/);
    const v = vars(css);
    assert.ok(v['--sodium'] && v['--ink'], 'palette vars present');
  }
});

test('pause-menu selects take the green accent colour', () => {
  assert.match(game, /select\{accent-color:var\(--green\)\}/);
});

test('town-search caret takes the green accent colour', () => {
  assert.match(site, /input\{caret-color:var\(--green\)\}/);
});
