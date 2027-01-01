import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');

const tag = (id) => html.match(new RegExp(`<\\w+[^>]*\\bid="${id}"[^>]*>`))?.[0];

test('the touch controls are a labelled group', () => {
  // the Use/Jump/Menu buttons sat in a bare div; role="group" ties
  // them together under one name for assistive tech
  assert.match(tag('touch'), /role="group"/);
  assert.match(tag('touch'), /aria-label="Touch controls"/);
});

test('the group still holds the stick and the three buttons', () => {
  assert.match(html, /<div id="touch"[^>]*><div id="stick"><i><\/i><\/div><button id="tE">Use<\/button><button id="tJ">Jump<\/button><button id="tM">Menu<\/button><\/div>/);
});

test('the touch group starts hidden until touch input shows it', () => {
  assert.match(tag('touch'), /\bhidden\b/);
});
