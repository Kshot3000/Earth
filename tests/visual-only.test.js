import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');
const hud = fs.readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');

const tag = (id) => html.match(new RegExp(`<\\w+[^>]*\\bid="${id}"[^>]*>`))?.[0];

test('the quest marker pin is visual only', () => {
  // hud.js marker() writes the same distance into the pin and into
  // #jobDist in the job banner; the banner copy is the accessible one
  assert.match(tag('marker'), /aria-hidden="true"/);
  assert.ok(tag('jobDist'), 'the job banner keeps the distance');
  assert.doesNotMatch(tag('jobDist'), /aria-hidden/);
  assert.match(hud, /this\.text\('jobDist', distanceText\(d, this\.g\.metric\)\)/);
  assert.match(hud, /m\.firstElementChild\.textContent = distanceText\(d, this\.g\.metric\)/);
});

test('the touch joystick is visual only, its buttons are not', () => {
  assert.match(tag('stick'), /aria-hidden="true"/);
  for (const [id, label] of [['tE', 'Use'], ['tJ', 'Jump'], ['tM', 'Menu']]) {
    assert.ok(tag(id), `#${id} present`);
    assert.doesNotMatch(tag(id), /aria-hidden/);
    assert.match(html, new RegExp(`<button id="${id}">${label}</button>`));
  }
});

test('nothing focusable hides inside the visual-only elements', () => {
  for (const id of ['marker', 'stick']) {
    const inner = html.match(new RegExp(`id="${id}"[^>]*>(.*?)</div>`))?.[1] ?? '';
    assert.doesNotMatch(inner, /<button|<a\b|<input|<select|tabindex/,
      `#${id} holds no focusable content`);
  }
});
