import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const index = read('../index.html');
const play = read('../play.html');
const site = read('../src/site.js');
const weather = read('../src/weather.js');
const worker = read('../src/worker/index.js');
const dem = read('../src/worker/dem.js');

// the origin a source file fetches from, so a hint can never drift
// away from the code that needs the connection
const originIn = (src, re) => {
  const m = src.match(re);
  assert.ok(m, `origin not found: ${re}`);
  return new URL(m[1]).origin;
};
const hints = (html, rel) =>
  [...html.matchAll(new RegExp(`<link rel="${rel}" href="([^"]+)"([^>]*)>`, 'g'))]
    .map((m) => ({ href: m[1], rest: m[2] }));

test('landing page preconnects to the globe tile origin', () => {
  // the globe style, glyphs and tiles all come from this origin at
  // load; without the hint the first request pays DNS + TLS first
  const ofm = originIn(site, /const ofm = '(https:\/\/[^']+)'/);
  assert.deepEqual(hints(index, 'preconnect'), [{ href: ofm, rest: ' crossorigin' }]);
});

test('landing page dns-prefetches the place-search origin', () => {
  // search only fires once someone types, so resolve the name early
  // but do not hold a connection open for it
  const geo = originIn(site, /fetch\(`(https:\/\/[^/`]+)/);
  assert.deepEqual(hints(index, 'dns-prefetch'), [{ href: geo, rest: '' }]);
});

test('play page preconnects to the weather, tile and terrain origins', () => {
  // live weather, live map tiles and terrain heights are fetched as
  // the game boots, each from its own origin
  const want = [
    originIn(weather, /fetch\(`(https:\/\/[^/`]+)/),
    originIn(worker, /const LIVE = '(https:\/\/[^']+)'/),
    originIn(dem, /const BASE = '(https:\/\/[^']+)'/),
  ];
  assert.deepEqual(hints(play, 'preconnect').map((h) => h.href), want);
  // fetch() is CORS-mode, so the warmed connection only matches
  // with crossorigin on the hint
  for (const h of hints(play, 'preconnect')) assert.equal(h.rest, ' crossorigin');
  assert.deepEqual(hints(play, 'dns-prefetch'), []);
});
