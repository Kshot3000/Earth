import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Aerial-photo tiles and DEM tiles stream in for as long as the player
// moves, and each one is decoded into an ImageBitmap that is drawn once
// into a canvas and then dropped. The texture and sign loaders already
// close theirs; these two paths did not, so decoded bitmaps piled up
// until garbage collection got round to them. Both now close the bitmap
// as soon as it has been drawn.
const world = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
const photoBody = world.slice(world.indexOf('async photo('), world.indexOf('\n  drop(k)'));
const dem = readFileSync(new URL('../src/worker/dem.js', import.meta.url), 'utf8');
const demBody = dem.slice(dem.indexOf('function demTile'), dem.indexOf('/** Heights'));

test('photo tiles close each decoded bitmap after drawing it', async () => {
  const bitmaps = [], drawn = [];
  const createImageBitmap = async () => { const b = { closed: false, close() { this.closed = true; } }; bitmaps.push(b); return b; };
  const document = { createElement: () => ({ getContext: () => ({ drawImage: (b) => drawn.push(b) }) }) };
  const THREE = { Texture: class { constructor(image) { this.image = image; } }, SRGBColorSpace: 'srgb' };
  const photo = new Function('PHOTO', 'document', 'fetch', 'createImageBitmap', 'THREE',
    `return async function photo(tx, ty, z, dz, done) { ${photoBody.slice(photoBody.indexOf('{') + 1, photoBody.lastIndexOf('}'))} };`)(
    'https://example.test', document,
    async () => ({ ok: true, blob: async () => ({}) }), createImageBitmap, THREE);
  let done = null;
  await photo.call({ turn: async () => {} }, 1, 2, 14, 1, (t) => { done = t; });
  assert.equal(drawn.length, 4); // 2x2 photo tiles
  assert.ok(drawn.every((b) => b.closed), 'every drawn tile bitmap is closed');
  assert.ok(done && !done.image.closed, 'the composited texture image stays open');
});

test('DEM tiles close the decoded bitmap after drawing it', async () => {
  const bitmaps = [];
  const createImageBitmap = async () => { const b = { closed: false, close() { this.closed = true; } }; bitmaps.push(b); return b; };
  class OffscreenCanvas {
    getContext() { return { drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(256 * 256 * 4) }) }; }
  }
  const demTile = new Function('BASE', 'cache', 'fetch', 'createImageBitmap', 'OffscreenCanvas',
    `${demBody}; return demTile;`)(
    'https://example.test', new Map(),
    async () => ({ ok: true, blob: async () => ({}) }), createImageBitmap, OffscreenCanvas);
  const out = await demTile(13, 1, 2);
  assert.equal(out.length, 65536);
  assert.equal(bitmaps.length, 1);
  assert.ok(bitmaps[0].closed, 'the DEM bitmap is closed once drawn');
});
