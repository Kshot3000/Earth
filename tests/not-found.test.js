// public/404.html is copied to the site root and served for every unknown
// address, at any depth. That is why it must be self-contained (no
// stylesheet, script or font of its own to fetch) and why every link in it
// is root-absolute: a relative href would resolve against the mistyped
// address, not the site root. These tests pin the page to index.html's
// theme colour and icon, and to the palette in src/ui/site.css, so it
// cannot drift away from the landing page it sends people back to.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

const page = read('public/404.html');
const index = read('index.html');
const siteCss = read('src/ui/site.css');

test('the page says what happened and names the game', () => {
  assert.match(page, /^<!doctype html>\n<html lang="en">/);
  assert.match(page, /<title>[^<]*Earth<\/title>/);
  assert.match(page, /<h1>404<\/h1>/);
  assert.match(page, /<meta name="description" content="[^"]+">/);
});

test('theme colour and icon match the landing page', () => {
  const theme = index.match(/<meta name="theme-color" content="([^"]+)">/)?.[1];
  assert.ok(theme, 'index.html has a theme-color');
  assert.ok(page.includes(`<meta name="theme-color" content="${theme}">`));
  // same icon file as index.html, but root-absolute for any-depth serving
  const icon = index.match(/<link rel="icon" href="([^"]+)"/)?.[1];
  assert.ok(icon && !icon.startsWith('/'), 'index.html icon is relative');
  assert.ok(page.includes(`<link rel="icon" href="/${icon}"`));
});

test('every link is root-absolute and lands on a real page', () => {
  const hrefs = [...page.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(hrefs.length >= 3, 'icon plus two ways back');
  for (const href of hrefs) {
    assert.ok(href.startsWith('/'), `${href} must be root-absolute`);
    assert.doesNotMatch(href, /^\/\//, 'no protocol-relative links');
  }
  assert.ok(hrefs.includes('/'), 'links back to the landing page');
  assert.ok(hrefs.includes('/play.html'), 'links into the game');
});

test('the page fetches nothing: no scripts, stylesheets or images', () => {
  assert.doesNotMatch(page, /<script/);
  assert.doesNotMatch(page, /<link rel="stylesheet"/);
  assert.doesNotMatch(page, /<img/);
  assert.doesNotMatch(page, /https?:\/\//, 'no external addresses at all');
  assert.match(page, /<style>/, 'its styling is inline');
});

test('its colours are the site palette, not copies that can drift', () => {
  for (const name of ['green', 'ink', 'paper', 'sodium']) {
    const value = siteCss.match(new RegExp(`--${name}:(#[0-9a-f]{6})`))?.[1];
    assert.ok(value, `site.css defines --${name}`);
    assert.ok(
      page.includes(`--${name}:${value}`),
      `404.html uses the site's --${name} (${value})`,
    );
  }
});

test('keyboard focus stays visible, as on the landing page', () => {
  assert.match(siteCss, /:focus-visible\{outline:3px solid var\(--sodium\)/);
  assert.match(page, /:focus-visible\{outline:3px solid var\(--sodium\)/);
});
