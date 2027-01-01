import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const site = fs.readFileSync(new URL('../src/ui/site.css', import.meta.url), 'utf8');

test('search results do not chain their scroll into the page', () => {
  // #hits is the landing page's only scrollable panel: without
  // overscroll-behavior, flicking to the end of the results scrolls
  // the globe and intro away behind it
  assert.match(site, /#hits\{[^}]*max-height:min\(17rem,30dvh\);overflow:auto;overscroll-behavior:contain\}/);
});

test('the results list is sized against the visible viewport', () => {
  // 30vh counts the strip under a phone's collapsing URL bar; the rest
  // of the sheet already uses dvh, so the list must too
  assert.doesNotMatch(site, /30vh/);
});

test('the page itself still scrolls normally', () => {
  // containment belongs to the panel only, never to html/body
  assert.doesNotMatch(site, /(^|[}\s])(html|body)\{[^}]*overscroll-behavior/);
});
