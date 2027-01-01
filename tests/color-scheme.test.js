import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const pages = [
  { html: 'index.html', css: 'src/ui/site.css' },
  { html: 'play.html', css: 'src/ui/game.css' },
];

test('both pages declare the dark colour scheme in meta and CSS', () => {
  // the pages are dark and set theme-color, but without a declared scheme
  // the browser renders native controls (menu selects, scrollbars, the
  // search field) in its light scheme against the dark page
  for (const { html, css } of pages) {
    assert.match(read(html), /<meta name="color-scheme" content="dark">/, html);
    assert.match(read(css), /:root\{color-scheme:dark;/, css);
  }
});

test('the scheme is declared exactly once per page and stylesheet', () => {
  for (const { html, css } of pages) {
    assert.equal(read(html).split('name="color-scheme"').length - 1, 1, html);
    assert.equal(read(css).split('color-scheme:dark').length - 1, 1, css);
  }
});

test('pause-menu select options stay readable in a dark popup', () => {
  // the options were hard-coded near-black text for a light popup; with the
  // dark scheme declared they need explicit paper-on-ink colours, which
  // also hold in browsers that ignore the scheme
  const game = read('src/ui/game.css');
  assert.match(game, /select option\{color:var\(--paper\);background:var\(--ink\)\}/);
  assert.doesNotMatch(game, /select option\{color:#111\}/);
});
