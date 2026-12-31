// Web app manifest contract: public/manifest.webmanifest must agree with the
// landing page, package.json and the icon files, or phones install Earth with
// a stale name, colour or a broken icon. Read as text/bytes only, so the
// tests also run without node_modules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const bytes = (p) => readFileSync(new URL(p, root));
const has = (p) => existsSync(new URL(p, root));
const manifest = JSON.parse(read('public/manifest.webmanifest'));
const index = read('index.html');
const play = read('play.html');
const pkg = JSON.parse(read('package.json'));

test('name and description match the landing title and package.json', () => {
  const title = index.match(/<title>([^<]+)<\/title>/)[1];
  assert.equal(manifest.name, title);
  assert.equal(manifest.short_name, 'Earth');
  assert.equal(manifest.description, pkg.description);
});

test('start_url and scope are relative, so sub-path serving still works', () => {
  // vite builds with base './'; an absolute start_url would escape a sub-path.
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
});

test('theme and background colours match the landing theme-color', () => {
  const theme = index.match(/name="theme-color" content="(#[0-9a-f]+)"/)[1];
  assert.equal(manifest.theme_color, theme);
  assert.equal(manifest.background_color, theme);
});

test('both pages link the manifest and the touch icon', () => {
  for (const [name, html] of Object.entries({ index, play })) {
    assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/, name);
    assert.match(html, /<link rel="apple-touch-icon" href="icon-192\.png">/, name);
  }
  assert.ok(has('public/manifest.webmanifest'));
  assert.ok(has('public/icon-192.png'));
});

test('every manifest icon exists in public/', () => {
  assert.ok(manifest.icons.length >= 3);
  for (const icon of manifest.icons)
    assert.ok(has(`public/${icon.src}`), `missing public/${icon.src}`);
});

test('PNG icons are real PNGs at the sizes the manifest declares', () => {
  const pngs = manifest.icons.filter((i) => i.type === 'image/png');
  // Install prompts want at least 192 and 512.
  assert.deepEqual(pngs.map((i) => i.sizes).sort(), ['192x192', '512x512']);
  for (const icon of pngs) {
    const b = bytes(`public/${icon.src}`);
    assert.deepEqual([...b.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], icon.src);
    const [w, h] = icon.sizes.split('x').map(Number);
    assert.equal(b.readUInt32BE(16), w, `${icon.src} width`);
    assert.equal(b.readUInt32BE(20), h, `${icon.src} height`);
  }
});

test('the SVG icon is declared and still the green globe', () => {
  const svg = manifest.icons.find((i) => i.type === 'image/svg+xml');
  assert.equal(svg.src, 'icon.svg');
  assert.equal(svg.sizes, 'any');
  // The PNGs are drawn to match this file; pin its ground colour and shape.
  const art = read('public/icon.svg');
  assert.match(art, /fill="#00603f"/);
  assert.match(art, /viewBox="0 0 64 64"/);
});
