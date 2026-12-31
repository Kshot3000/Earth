import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');

// every anchor that opens a new tab, with its visible text
const anchors = [...html.matchAll(/<a\b([^>]*)>([^<]*)<\/a>/g)]
  .map(([, attrs, text]) => ({ attrs, text: text.trim() }));
const newTab = anchors.filter((a) => /target="_blank"/.test(a.attrs));

test('the pause menu links that open a new tab are all present', () => {
  assert.deepEqual(newTab.map((a) => a.text), [
    'Compare in Street View',
    'OpenStreetMap contributors',
    'OpenFreeMap',
    'Open-Meteo',
  ]);
});

test('every new-tab link says so in its accessible name', () => {
  for (const a of newTab) {
    const label = a.attrs.match(/aria-label="([^"]+)"/)?.[1];
    assert.ok(label, `"${a.text}" has an aria-label`);
    assert.equal(label, `${a.text} (opens in a new tab)`,
      `"${a.text}" keeps its visible text and warns about the new tab`);
  }
});

test('every new-tab link keeps rel="noopener"', () => {
  for (const a of newTab) {
    assert.match(a.attrs, /rel="[^"]*\bnoopener\b[^"]*"/, `"${a.text}" is noopener`);
  }
});
