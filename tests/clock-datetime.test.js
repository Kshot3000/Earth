import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');
const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

test('the HUD clock is a time element', () => {
  assert.match(html, /<time id="clock"><\/time>/);
});

test('hud() gives the clock a machine-readable datetime', () => {
  // the visible text is place-local ("7:42 PM CDT"); without datetime there
  // is no parseable instant behind it for assistive tech or other readers
  assert.match(main, /\$\('clock'\)\.dateTime = iso;/);
});

test('the datetime is the displayed instant, not the shifted place clock', () => {
  // d is now() shifted by the place offset so its UTC fields read as local
  // time; the datetime must come from now() itself, so pretend-time modes
  // (now() already adjusts) stay truthful and the offset is not double-counted
  assert.match(main, /const now = this\.now\(\), d = new Date\(now\.getTime\(\) \+ this\.weather\.offset \* 1000\), iso = now\.toISOString\(\);/);
});

test('the datetime only updates when the minute changes', () => {
  // hud() runs about eight times a second; rewriting the attribute every
  // call would churn the DOM for a value that changes once a minute
  assert.match(main, /if \(\$\('clock'\)\.dateTime\.slice\(0, 16\) !== iso\.slice\(0, 16\)\) \$\('clock'\)\.dateTime = iso;/);
});
