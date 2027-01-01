import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const index = read('../index.html');
const play = read('../play.html');
const site = read('../src/site.js');

// place names come from the whole planet: a right-to-left town or
// street name needs dir="auto" on the element that receives it, or
// its punctuation and numbers render in the wrong order
test('landing: the search box and chosen-place name take their direction from the name', () => {
  assert.match(index, /<input id="q"[^>]*dir="auto"/);
  assert.match(index, /id="chosenName" dir="auto"/);
  // the chosen name is the one choose() fills in
  assert.match(site, /\$\('chosenName'\)\.textContent = name/);
});

test('landing: each search result button takes its direction from the town name', () => {
  assert.match(site, /b\.dir = 'auto'/);
  assert.match(site, /b\.append\(h\.name, s\)/);
});

test('play: the loading place, street and talk names take their direction from the name', () => {
  assert.match(play, /id="loadPlace" dir="auto"/);
  assert.match(play, /id="street" dir="auto"/);
  assert.match(play, /id="talkName" dir="auto"/);
});
