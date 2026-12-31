// Share and canonical meta for both pages, pinned to package.json and the
// stylesheets so a shared link always previews with the card and the right
// address, whichever page it points at.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const pkg = JSON.parse(read('package.json'));
const home = pkg.homepage; // https://earth.kshot.tech/
const pages = [
  { file: 'index.html', url: home, css: 'src/ui/site.css' },
  { file: 'play.html', url: `${home}play.html`, css: 'src/ui/game.css' },
].map((p) => ({ ...p, html: read(p.file) }));

const attr = (html, re) => html.match(re)?.[1];

for (const p of pages) {
  test(`${p.file} canonical and og:url are its own address`, () => {
    assert.equal(attr(p.html, /<link rel="canonical" href="([^"]+)">/), p.url);
    assert.equal(attr(p.html, /<meta property="og:url" content="([^"]+)">/), p.url);
  });

  test(`${p.file} previews with the share card`, () => {
    assert.equal(attr(p.html, /<meta property="og:image" content="([^"]+)">/), `${home}og-card.jpg`);
    assert.ok(existsSync(new URL('../public/og-card.jpg', import.meta.url)), 'public/og-card.jpg exists');
    assert.equal(attr(p.html, /<meta name="twitter:card" content="([^"]+)">/), 'summary_large_image');
    assert.ok(attr(p.html, /<meta property="og:title" content="([^"]+)">/), 'og:title present');
    assert.ok(attr(p.html, /<meta property="og:description" content="([^"]+)">/), 'og:description present');
  });

  test(`${p.file} has a description and a title`, () => {
    assert.ok(attr(p.html, /<meta name="description" content="([^"]+)">/)?.length > 40, 'description present');
    assert.ok(attr(p.html, /<title>([^<]+)<\/title>/), 'title present');
  });

  test(`${p.file} theme-color matches its stylesheet --ink`, () => {
    const ink = read(p.css).match(/--ink:(#[0-9a-f]{6})/i)[1];
    assert.equal(attr(p.html, /<meta name="theme-color" content="([^"]+)">/), ink);
  });
}

test('the two pages do not share a title', () => {
  const titles = pages.map((p) => attr(p.html, /<title>([^<]+)<\/title>/));
  assert.notEqual(titles[0], titles[1]);
});
