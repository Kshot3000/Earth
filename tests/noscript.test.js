import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const noscript = (html) => html.match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1] ?? '';

test('the landing page explains itself without JavaScript', () => {
  const note = noscript(read('index.html'));
  assert.match(note, /needs JavaScript/);
  assert.match(note, /pick a place/);
});

test('the game page does not sit on the loading screen without JavaScript', () => {
  const note = noscript(read('play.html'));
  assert.match(note, /JavaScript is off/);
  assert.match(note, /needs JavaScript to load the world/);
  assert.match(note, /href="index\.html"/);
});

test('each page has exactly one noscript block, in the body', () => {
  for (const f of ['index.html', 'play.html']) {
    const html = read(f);
    assert.equal(html.match(/<noscript>/g).length, 1, f);
    assert.ok(html.indexOf('<noscript>') > html.indexOf('<body>'), f);
  }
});
