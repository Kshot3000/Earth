// The crawl files in public/ (robots.txt, sitemap.xml) must agree with the
// site's own declared address: the og:url in index.html and the homepage in
// package.json. If the site ever moves, these tests fail until the crawl
// files move with it, instead of crawlers being sent to the old address.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

const index = read('index.html');
const pkg = JSON.parse(read('package.json'));
const robots = read('public/robots.txt');
const sitemap = read('public/sitemap.xml');

const ogUrl = index.match(/<meta property="og:url" content="([^"]+)">/)?.[1];

test('index.html og:url and package.json homepage name the same site', () => {
  assert.ok(ogUrl, 'index.html has an og:url');
  assert.equal(pkg.homepage, ogUrl);
  assert.ok(ogUrl.endsWith('/'), 'site address ends in a slash');
});

test('robots.txt allows every crawler and points at the sitemap', () => {
  assert.match(robots, /^User-agent: \*$/m);
  assert.match(robots, /^Allow: \/$/m);
  assert.doesNotMatch(robots, /^Disallow:/m, 'nothing is disallowed');
  assert.ok(
    robots.includes(`Sitemap: ${ogUrl}sitemap.xml`),
    'robots.txt names the sitemap at the site address',
  );
});

test('sitemap.xml is a urlset listing the landing page and the game', () => {
  assert.match(sitemap, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(
    sitemap,
    /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/,
  );
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(locs, [ogUrl, `${ogUrl}play.html`]);
  // every <url> wraps exactly one <loc>
  assert.equal(sitemap.match(/<url>/g).length, locs.length);
  assert.equal(sitemap.match(/<\/url>/g).length, locs.length);
});

test('every sitemap page exists in the tree', () => {
  assert.ok(existsSync(join(root, 'index.html')));
  assert.ok(existsSync(join(root, 'play.html')));
  // the landing page links to the game by the same name the sitemap uses
  assert.match(index, /href="play\.html"/);
});

test('sitemap carries no dates that would go stale', () => {
  assert.doesNotMatch(sitemap, /<lastmod>/);
  assert.doesNotMatch(sitemap, /<changefreq>|<priority>/);
});
