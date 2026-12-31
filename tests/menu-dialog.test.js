import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');
const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

test('the pause menu dialog has an accessible name', () => {
  const dialog = html.match(/<dialog[^>]*id="menu"[^>]*>/)?.[0];
  assert.ok(dialog, 'menu dialog exists');
  assert.match(dialog, /aria-label="[^"]+"/, 'dialog is named, not announced as an unnamed dialog');
});

test('the dialog name matches what the game calls it', () => {
  const name = html.match(/<dialog[^>]*id="menu"[^>]*aria-label="([^"]+)"/)?.[1];
  assert.ok(name, 'dialog has an aria-label');
  const touch = html.match(/<button id="tM">([^<]+)<\/button>/)?.[1];
  assert.equal(name, touch, 'same word as the touch button that opens it');
  assert.match(html, new RegExp(`<dt>M or Esc</dt><dd>This ${name.toLowerCase()}</dd>`), 'same word as the controls list');
});

test('the named dialog is the one opened modally and closed by resume', () => {
  assert.match(main, /const m = \$\('menu'\); if \(m\.open\) return m\.close\(\)/);
  assert.match(main, /m\.showModal\(\)/, 'opened as a modal dialog');
  const body = html.match(/<dialog[^>]*id="menu"[^>]*>([\s\S]*?)<\/dialog>/)?.[1];
  assert.ok(body, 'dialog body found');
  assert.match(body, /<button id="resume"[^>]*>Keep exploring<\/button>/, 'resume button lives inside the dialog');
  assert.match(main, /\$\('resume'\)\.onclick = \(\) => m\.close\(\)/);
});
