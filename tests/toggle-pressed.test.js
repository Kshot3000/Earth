import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');
const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

test('both settings toggles carry aria-pressed', () => {
  for (const id of ['sndBtn', 'unitBtn']) {
    const btn = html.match(new RegExp(`<button id="${id}"[^>]*>`))?.[0];
    assert.ok(btn, `${id} exists`);
    assert.match(btn, /aria-pressed="(true|false)"/, `${id} is announced as a toggle`);
  }
});

test('the initial pressed state matches the initial label', () => {
  const snd = html.match(/<button id="sndBtn" aria-pressed="(true|false)">([^<]+)<\/button>/);
  assert.ok(snd, 'sound button has a pressed state and label');
  assert.equal(snd[1] === 'true', snd[2] === 'Sound on', 'pressed means sound on');
  const unit = html.match(/<button id="unitBtn" aria-pressed="(true|false)">([^<]+)<\/button>/);
  assert.ok(unit, 'units button has a pressed state and label');
  assert.equal(unit[1] === 'true', unit[2] === 'Kilometres', 'pressed means metric');
});

test('the label functions keep aria-pressed in step with the state', () => {
  assert.match(main, /\$\('sndBtn'\)\.setAttribute\('aria-pressed', String\(this\.audio\.on\)\)/,
    'snd() reports the audio state');
  assert.match(main, /\$\('unitBtn'\)\.setAttribute\('aria-pressed', String\(this\.metric\)\)/,
    'unit() reports the metric state');
  assert.match(main, /snd\(\); unit\(\);/, 'both run once at wiring, correcting the initial state');
});
