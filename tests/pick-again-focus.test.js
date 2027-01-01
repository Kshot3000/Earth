import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const index = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const site = fs.readFileSync(new URL('../src/site.js', import.meta.url), 'utf8');

test('Pick again returns focus to the town search', () => {
  // the button lives inside the panel it hides, so hiding the panel
  // drops keyboard focus to the page body and the next Tab restarts
  // from the top; focus goes back to the search box instead, which
  // is where picking another place starts
  assert.match(site, /\$\('clear'\)\.onclick = \(\) => \{[^}]*\$\('q'\)\.focus\(\); \};/);
});

test('Pick again still hides the panel and removes the pin', () => {
  assert.match(site, /\$\('clear'\)\.onclick = \(\) => \{ \$\('chosen'\)\.hidden = true; pin\.remove\(\);/);
});

test('the search box and button keep their ids and labels', () => {
  assert.match(index, /<input id="q" name="q" type="search"/);
  assert.match(index, /<button class="btn plain" id="clear">Pick again<\/button>/);
});
