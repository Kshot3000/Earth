import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const site = fs.readFileSync(new URL('../src/site.js', import.meta.url), 'utf8');

const tag = (id) => html.match(new RegExp(`<\\w+[^>]*\\bid="${id}"[^>]*>`))?.[0];

test('the search input starts collapsed and controls the results list', () => {
  // the results list starts hidden; without aria-expanded assistive tech
  // has no cue that typing opened a list of towns to pick from
  assert.match(tag('q'), /aria-controls="hits"/);
  assert.match(tag('q'), /aria-expanded="false"/);
  assert.match(tag('hits'), /\bhidden\b/);
});

test('the results list is labelled', () => {
  assert.match(tag('hits'), /aria-label="Search results"/);
});

test('every show/hide of the results goes through one helper that syncs aria-expanded', () => {
  // find() shows the list (results, no-match and failure alike), and it is
  // hidden again on a short query, picking a town, clicking away and Escape;
  // a bare hits.hidden assignment anywhere would desync the announced state
  assert.match(site, /const showHits = \(open\) => \{ hits\.hidden = !open; \$\('q'\)\.setAttribute\('aria-expanded', String\(open\)\); \};/);
  assert.equal(site.match(/hits\.hidden =/g).length, 1);
  assert.match(site, /showHits\(false\); return;/);
  assert.match(site, /showHits\(true\); if \(!list\.length\)/);
  assert.match(site, /b\.onclick = \(\) => \{ showHits\(false\);/);
  assert.match(site, /if \(!\$\('find'\)\.contains\(e\.target\)\) showHits\(false\);/);
  assert.match(site, /if \(e\.key === 'Escape'\) showHits\(false\);/);
});
