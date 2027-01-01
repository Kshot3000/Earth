import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const site = fs.readFileSync(new URL('../src/site.js', import.meta.url), 'utf8');

const tag = (id) => html.match(new RegExp(`<\\w+[^>]*\\bid="${id}"[^>]*>`))?.[0];

test('the chosen place name is a status region, so picking a place is announced', () => {
  // choose() unhides #chosen and writes the place name (or coordinates) into
  // #chosenName when a globe point or search hit is picked; without a live
  // region that change is silent to assistive tech, so there is no cue that
  // the Explore link now points at the picked place
  assert.match(tag('chosenName'), /role="status"/);
});

test('choose() unhides the panel before writing the name', () => {
  // a live region inside a hidden container announces nothing; the panel
  // must be shown first, then the name written into the status region
  assert.match(site, /\$\('chosen'\)\.hidden = false; \$\('chosenName'\)\.textContent =/);
});

test('the live region holds the name only, not the info or actions', () => {
  // #chosenInfo and the Explore / Pick again actions sit beside the name;
  // inside the live region they would be read out with every pick
  assert.doesNotMatch(tag('chosen'), /aria-live|role="status"/);
  assert.doesNotMatch(tag('chosenInfo'), /aria-live|role="status"/);
});
