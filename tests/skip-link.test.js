import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../src/ui/site.css', import.meta.url), 'utf8');

test('a skip link is the first thing in the body, before the globe', () => {
  // the globe canvas, its zoom buttons, attribution and the Kenosha sign all
  // sit before the town search in tab order; without a skip link a keyboard
  // user tabs through every one of them before they can search for a town
  const body = html.slice(html.indexOf('<body>'));
  assert.match(body, /^<body>\n<a class="skip" href="#q">[^<]+<\/a>/);
  assert.ok(body.indexOf('class="skip"') < body.indexOf('id="globe"'));
});

test('the skip link jumps to the town search input', () => {
  assert.match(html, /<a class="skip" href="#q">Skip the globe, find a town<\/a>/);
  assert.match(html, /<input id="q"[^>]*type="search"/);
});

test('the skip link is hidden until it takes focus', () => {
  // parked above the viewport so mouse and touch users never see it, then
  // brought on screen over the globe when a keyboard user tabs to it
  assert.match(css, /\.skip\{position:absolute;[^}]*top:-4rem;[^}]*z-index:10[^}]*\}/);
  assert.match(css, /\.skip:focus\{top:1rem\}/);
});
