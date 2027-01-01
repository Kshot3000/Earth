import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');
const hud = fs.readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

const tag = (id) => html.match(new RegExp(`<\\w+[^>]*\\bid="${id}"[^>]*>`))?.[0];

test('the street blade is a status region, so a new street is announced', () => {
  // main.js hud() rewrites #street with the nearest street name (or the place
  // name / Open water); without a live region that change is silent to
  // assistive tech, so there is no orientation cue while moving
  assert.match(tag('street'), /role="status"/);
  assert.match(main, /this\.ui\.text\('street', s\?\.e\.name/);
});

test('repeat hud ticks do not re-announce the same street', () => {
  // hud() runs on a 0.12 s timer; hud text() only writes on change, so the
  // live region stays quiet while the player stays on the same street
  assert.match(hud, /text\(id, v\) \{ if \(this\.last\[id\] !== v\) \{ this\.last\[id\] = v; \$\(id\)\.textContent = v; \} \}/);
});

test('the weather and clock beside it stay out of the live region', () => {
  // #wx updates on its own cadence (temperature, label, minute clock);
  // announcing those too would bury the street name, so only #street is live
  assert.doesNotMatch(tag('wx'), /aria-live|role="status"/);
  assert.doesNotMatch(tag('clock'), /aria-live|role="status"/);
});
