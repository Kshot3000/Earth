import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const site = fs.readFileSync(new URL('../src/site.js', import.meta.url), 'utf8');

test('Escape closing the results returns focus to the search input', () => {
  // submitting the search moves focus onto the first result button, so
  // Escape is often pressed with focus inside the list; hiding the list
  // then drops focus to the page body and the next Tab restarts at the top
  assert.match(site, /if \(e\.key === 'Escape'\) \{ const had = hits\.contains\(document\.activeElement\); hits\.hidden = true; if \(had\) \$\('q'\)\.focus\(\); \}/);
});

test('Escape with focus elsewhere does not steal focus', () => {
  // the focus return is conditional on focus having been inside the list;
  // pressing Escape in the input itself leaves the caret where it is
  assert.doesNotMatch(site, /if \(e\.key === 'Escape'\) \{ hits\.hidden = true; \$\('q'\)\.focus\(\); \}/);
});

test('Pick again returns focus to the search input', () => {
  // the Pick again button lives inside the chosen panel it hides, so
  // activating it hides the focused element and drops focus to the body;
  // the search input is where picking again starts
  assert.match(site, /\$\('clear'\)\.onclick = \(\) => \{ \$\('chosen'\)\.hidden = true; pin\.remove\(\); \$\('q'\)\.focus\(\); \};/);
});
