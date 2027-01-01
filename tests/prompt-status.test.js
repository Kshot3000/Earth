import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');
const hud = fs.readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');

const tag = (id) => html.match(new RegExp(`<\\w+[^>]*\\bid="${id}"[^>]*>`))?.[0];

test('the interaction prompt is a status region, so an available action is announced', () => {
  // hud.js prompt() toggles #prompt and rewrites #promptText when the player
  // nears something usable; without a live region that change is silent to
  // assistive tech, so there is no cue that an action exists at all
  assert.match(tag('prompt'), /role="status"/);
  assert.match(hud, /prompt\(t\) \{ this\.show\('prompt', !!t\); if \(t\) this\.text\('promptText', t\); \}/);
});

test('the status region carries the key and the action together', () => {
  // the announcement is only useful if it says which key does it: the <kbd>
  // and the action text both sit inside #prompt
  assert.match(html, /<div id="prompt" hidden role="status"><kbd id="promptKey">E<\/kbd><span id="promptText"><\/span><\/div>/);
});

test('repeat prompt calls do not re-announce', () => {
  // main.js calls prompt() every frame; hud text() only writes on change,
  // so the live region stays quiet while the same prompt is showing
  assert.match(hud, /text\(id, v\) \{ if \(this\.last\[id\] !== v\) \{ this\.last\[id\] = v; \$\(id\)\.textContent = v; \} \}/);
  assert.doesNotMatch(tag('promptText'), /aria-live|role="status"/);
});
