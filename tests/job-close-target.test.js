import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../src/ui/game.css', import.meta.url), 'utf8');
const play = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');
const rule = css.match(/#job button\{([^}]*)\}/)?.[1] ?? '';

test('the errand close button has a 44px minimum hit area', () => {
  // at 1.2rem type with .1em padding the button was only ~27px tall,
  // the smallest target in the HUD and hard to tap on touch
  const rem = (name) => parseFloat(rule.match(new RegExp(`${name}:([\\d.]+)rem`))?.[1]);
  assert.ok(rem('min-width') >= 2.75, `min-width ${rem('min-width')}rem`);
  assert.ok(rem('min-height') >= 2.75, `min-height ${rem('min-height')}rem`);
});

test('the bigger hit area does not grow the banner', () => {
  // negative vertical margins absorb the extra height
  assert.match(rule, /margin:-/);
});

test('the close button still takes clicks and keeps its name', () => {
  // the HUD layer is pointer-events:none, so the button must opt back in
  assert.match(rule, /pointer-events:auto/);
  assert.match(play, /<button id="jobX" aria-label="Give up this errand">×<\/button>/);
});
