import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');
const hud = fs.readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');

const tag = (id) => html.match(new RegExp(`<\\w+[^>]*\\bid="${id}"[^>]*>`))?.[0];

test('the errand text is a status region, so a new errand is announced', () => {
  // hud.js job() rewrites #jobText when an errand starts, a passenger is
  // picked up, or a waypoint is set; without a live region that change is
  // silent to assistive tech (only the blip and the visual banner say so)
  assert.match(tag('jobText'), /role="status"/);
  assert.match(hud, /job\(t\) \{ this\.show\('job', !!t\); if \(t\) this\.text\('jobText', t\); \}/);
});

test('the live region holds the errand text only, not the distance or button', () => {
  // marker() rewrites #jobDist as the player moves; inside the live region
  // it would announce every distance change
  assert.doesNotMatch(tag('job'), /aria-live|role="status"/);
  assert.doesNotMatch(tag('jobDist'), /aria-live|role="status"/);
  assert.match(html, /<span id="jobText" role="status"><\/span><b id="jobDist"><\/b>/);
  assert.match(hud, /this\.text\('jobDist', distanceText\(d, this\.g\.metric\)\)/);
});

test('the give-up button stays labelled and outside the status region', () => {
  assert.match(tag('jobX'), /aria-label="Give up this errand"/);
  assert.doesNotMatch(tag('jobX'), /aria-hidden/);
});
