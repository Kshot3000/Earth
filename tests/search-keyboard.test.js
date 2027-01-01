import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const input = html.match(/<input[^>]*id="q"[^>]*>/)?.[0] ?? '';

test('the town search box exists', () => {
  assert.match(input, /type="search"/);
});

test('the mobile enter key says Search, matching what Enter does', () => {
  // submitting runs the search and focuses the first hit (src/site.js)
  assert.match(input, /enterkeyhint="search"/);
});

test('place names are capitalised per word, not corrected or underlined', () => {
  // "new york" should capitalise both words; autocorrect rewriting a
  // town name would send the wrong name to the geocoder, and spellcheck
  // flags real place names as misspellings
  assert.match(input, /autocapitalize="words"/);
  assert.match(input, /autocorrect="off"/);
  assert.match(input, /spellcheck="false"/);
});
