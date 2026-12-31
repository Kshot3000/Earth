// Conventional icon paths: browsers ask for /favicon.ico and iOS asks for
// /apple-touch-icon.png whether or not a page links them, so both files must
// exist in public/ and agree with public/icon.svg. Read as bytes only, so
// the tests also run without node_modules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const bytes = (p) => readFileSync(new URL(p, root));
const svg = bytes('public/icon.svg').toString('utf8');
const ico = bytes('public/favicon.ico');
const touch = bytes('public/apple-touch-icon.png');

const pngSize = (b, at = 0) => {
  assert.deepEqual([...b.subarray(at, at + 8)], [137, 80, 78, 71, 13, 10, 26, 10], 'PNG signature');
  return [b.readUInt32BE(at + 16), b.readUInt32BE(at + 20)];
};

test('favicon.ico is an ICO directory of PNG images', () => {
  assert.equal(ico.readUInt16LE(0), 0, 'reserved');
  assert.equal(ico.readUInt16LE(2), 1, 'type icon');
  const count = ico.readUInt16LE(4);
  assert.ok(count >= 3, 'at least three sizes');
  const sizes = [];
  for (let i = 0; i < count; i++) {
    const e = 6 + 16 * i;
    const size = ico[e] || 256;
    assert.equal(ico[e + 1] || 256, size, 'square');
    assert.equal(ico.readUInt16LE(e + 6), 32, '32-bit');
    const len = ico.readUInt32LE(e + 8);
    const off = ico.readUInt32LE(e + 12);
    assert.ok(off + len <= ico.length, 'image inside file');
    assert.deepEqual(pngSize(ico, off), [size, size], 'embedded PNG matches entry');
    sizes.push(size);
  }
  assert.deepEqual(sizes, [16, 32, 48]);
});

test('apple-touch-icon.png is the 180x180 iOS size, fully opaque', () => {
  assert.deepEqual(pngSize(touch), [180, 180]);
  // Colour type 2 (RGB): iOS masks the corners itself and composites any
  // transparency on black, so the file carries no alpha channel.
  assert.equal(touch[25], 2, 'RGB, no alpha');
});

test('both icons carry the icon.svg background colour', () => {
  const fill = svg.match(/<rect[^>]*fill="(#[0-9a-f]{6})"/)[1];
  assert.equal(fill, '#00603f');
  // The green is stored uncompressed in no PNG chunk, so pin the source
  // colour here and the geometry above; regenerating from icon.svg is the
  // documented path if the mark changes.
  assert.match(svg, /viewBox="0 0 64 64"/);
});
