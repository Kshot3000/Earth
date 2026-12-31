// Public image assets: the landing shots, og-card, globe texture and icon.
// Nothing here decodes pixels — JPEG headers carry the size, and the pages
// declare the sizes they expect, so the two can be pinned against each other.
// A re-export at the wrong size, a truncated upload, or EXIF sneaking into a
// screenshot would otherwise ship silently.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const bytes = (p) => readFileSync(new URL(p, root));

// Walk the JPEG marker segments up to the scan data; return the frame size
// and every APPn segment seen (APP0 is JFIF, APP1 would be EXIF/XMP).
function jpeg(p) {
  const d = bytes(p);
  assert.equal(d[0], 0xff, `${p}: starts with SOI`);
  assert.equal(d[1], 0xd8, `${p}: starts with SOI`);
  assert.equal(d[d.length - 2], 0xff, `${p}: ends with EOI, not truncated`);
  assert.equal(d[d.length - 1], 0xd9, `${p}: ends with EOI, not truncated`);
  const apps = [];
  let size = null;
  for (let i = 2; i + 4 <= d.length;) {
    assert.equal(d[i], 0xff, `${p}: marker at ${i}`);
    const marker = d[i + 1];
    if (marker === 0xda) break; // start of scan: entropy data follows
    const len = d.readUInt16BE(i + 2);
    assert.ok(len >= 2 && i + 2 + len <= d.length, `${p}: segment ${marker.toString(16)} fits`);
    if (marker >= 0xe0 && marker <= 0xef) apps.push(marker);
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      assert.equal(d[i + 4], 8, `${p}: 8-bit samples`);
      assert.equal(d[i + 9], 3, `${p}: three components`);
      size = { height: d.readUInt16BE(i + 5), width: d.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  assert.ok(size, `${p}: has a frame header`);
  return { ...size, apps, length: d.length };
}

const index = read('index.html');
const play = read('play.html');

test('landing shots match the width/height the page declares', () => {
  const imgs = [...index.matchAll(/<img src="([^"]+)" width="(\d+)" height="(\d+)" alt="([^"]*)" loading="lazy">/g)];
  assert.equal(imgs.length, 3, 'three landing shots, all lazy with alt text');
  for (const [, src, w, h, alt] of imgs) {
    const img = jpeg(`public/${src}`);
    assert.equal(img.width, Number(w), `${src} width`);
    assert.equal(img.height, Number(h), `${src} height`);
    assert.ok(alt.length > 10, `${src} alt text says something`);
    assert.ok(img.length < 400_000, `${src} stays a light landing image (${img.length} bytes)`);
  }
});

test('og-card is the 1200x630 the share card promises', () => {
  const og = index.match(/<meta property="og:image" content="https:\/\/earth\.kshot\.tech\/([^"]+)">/);
  assert.ok(og, 'og:image points at the live site');
  assert.match(index, /<meta name="twitter:card" content="summary_large_image">/);
  const img = jpeg(`public/${og[1]}`);
  assert.deepEqual([img.width, img.height], [1200, 630]);
  assert.ok(img.length < 300_000, `og-card stays light (${img.length} bytes)`);
});

test('globe texture is square and big enough for the landing globe', () => {
  // site.js drapes it over the whole Web Mercator square (-180..180,
  // 85.0511..-85.0511), so a non-square export would stretch the planet.
  const site = read('src/site.js');
  const ref = site.match(/url: new URL\('([^']+\.jpg)', document\.baseURI\)/);
  assert.ok(ref, 'site.js loads a globe texture');
  const img = jpeg(`public/${ref[1]}`);
  assert.equal(img.width, img.height, 'square');
  assert.ok(img.width >= 2048, `at least 2048 across (${img.width})`);
  assert.ok(img.length < 2_000_000, `under 2 MB (${img.length} bytes)`);
});

test('no public jpeg carries EXIF or XMP metadata', () => {
  for (const p of ['public/og-card.jpg', ...readdirSync(new URL('public/img', root)).map((f) => `public/img/${f}`)]) {
    if (!p.endsWith('.jpg')) continue;
    const { apps } = jpeg(p);
    assert.deepEqual(apps, [0xe0], `${p}: JFIF header only, no APP1 EXIF/XMP`);
  }
});

test('icon is a self-contained square svg both pages link', () => {
  for (const [name, html] of [['index', index], ['play', play]])
    assert.match(html, /<link rel="icon" href="icon\.svg" type="image\/svg\+xml">/, `${name} links the icon`);
  const svg = read('public/icon.svg');
  const viewBox = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
  assert.ok(viewBox, 'icon declares a viewBox');
  assert.equal(viewBox[1], viewBox[2], 'icon is square');
  assert.doesNotMatch(svg, /<script|href=|url\(/, 'icon loads nothing external');
});

test('every public image is referenced by a page or the landing script', () => {
  const used = index + play + read('src/site.js');
  const images = ['og-card.jpg', 'icon.svg', ...readdirSync(new URL('public/img', root)).map((f) => `img/${f}`)];
  for (const p of images) assert.ok(used.includes(p), `${p} is used somewhere`);
});
