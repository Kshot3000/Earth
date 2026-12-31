import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LAYERS, loadTextures } from '../src/render/textures.js';
import { U, COMMON } from '../src/render/shared.js';

// Stub the browser pieces loadTextures uses: fetch -> blob -> ImageBitmap,
// and a 2d canvas whose pixels are tagged with which picture was drawn.
function stubBrowser({ failOn = null } = {}) {
  const fetched = [], images = [], draws = [], canvases = [];
  const real = { fetch: globalThis.fetch, createImageBitmap: globalThis.createImageBitmap, document: globalThis.document };
  globalThis.fetch = async (url) => {
    fetched.push(String(url));
    if (failOn && String(url).includes(failOn)) throw new Error('nope');
    return { blob: async () => String(url) };
  };
  globalThis.createImageBitmap = async (blob) => {
    const im = { name: blob.split('/').pop().replace('.webp', ''), closed: false, close() { this.closed = true; } };
    images.push(im); return im;
  };
  globalThis.document = {
    createElement: () => {
      const cv = { width: 0, height: 0, ctxOpts: null, current: null };
      cv.getContext = (kind, opts) => {
        assert.equal(kind, '2d'); cv.ctxOpts = opts;
        return {
          drawImage(im, x, y, w, h) { cv.current = im; draws.push([im.name, x, y, w, h]); },
          getImageData(x, y, w, h) {
            const tag = images.indexOf(cv.current) + 1;
            return { data: new Uint8ClampedArray(w * h * 4).fill(tag) };
          },
        };
      };
      canvases.push(cv); return cv;
    },
  };
  U.uTexOn.value = 0;
  return { fetched, images, draws, canvases, restore() { Object.assign(globalThis, real); } };
}

test('layer order is the shader layer numbering', () => {
  assert.deepEqual(LAYERS, ['asphalt', 'concrete', 'grass', 'brick', 'shingle', 'plaster', 'bark', 'sand']);
  for (const name of ['ASPHALT', 'CONCRETE', 'GRASS', 'BRICK', 'SHINGLE', 'PLASTER', 'SAND'])
    assert.match(COMMON, new RegExp(`#define ${name} ${LAYERS.indexOf(name.toLowerCase())}\\.`));
  assert.equal(LAYERS.indexOf('bark'), 6); // no BARK define: trees draw it into their own atlas
});

test('fetches a colour and a normal picture per layer, under tex/ beside the base', async () => {
  const b = stubBrowser();
  try {
    await loadTextures('https://earth.kshot.tech/assets/', 2, 4);
    assert.deepEqual(b.fetched, [
      ...LAYERS.map((l) => `https://earth.kshot.tech/assets/tex/${l}_c.webp`),
      ...LAYERS.map((l) => `https://earth.kshot.tech/assets/tex/${l}_n.webp`),
    ]);
  } finally { b.restore(); }
});

test('packs both sets into repeating mipmapped array textures at the asked size and anisotropy', async () => {
  const b = stubBrowser();
  try {
    await loadTextures('https://x/', 4, 8);
    for (const u of [U.uTexA, U.uTexB]) {
      const t = u.value;
      assert.ok(t instanceof THREE.DataArrayTexture);
      assert.equal(t.image.width, 4); assert.equal(t.image.height, 4); assert.equal(t.image.depth, LAYERS.length);
      assert.equal(t.image.data.length, 4 * 4 * 4 * LAYERS.length);
      assert.equal(t.wrapS, THREE.RepeatWrapping); assert.equal(t.wrapT, THREE.RepeatWrapping);
      assert.equal(t.magFilter, THREE.LinearFilter);
      assert.equal(t.minFilter, THREE.LinearMipmapLinearFilter);
      assert.equal(t.generateMipmaps, true);
      assert.equal(t.anisotropy, 8);
      assert.ok(t.version > 0); // needsUpdate was set
    }
    assert.notEqual(U.uTexA.value, U.uTexB.value);
  } finally { b.restore(); }
});

test('each layer lands in its own slice, colour set first, drawn scaled to the canvas', async () => {
  const b = stubBrowser();
  try {
    await loadTextures('https://x/', 2, 4);
    const slice = 2 * 2 * 4;
    // Stub tags pixels with the picture's creation order: colour layers 1-8, normals 9-16.
    LAYERS.forEach((_, i) => {
      assert.ok(U.uTexA.value.image.data.slice(i * slice, (i + 1) * slice).every((v) => v === i + 1), `colour layer ${i}`);
      assert.ok(U.uTexB.value.image.data.slice(i * slice, (i + 1) * slice).every((v) => v === i + 9), `normal layer ${i}`);
    });
    assert.equal(b.canvases.length, 1);
    assert.equal(b.canvases[0].width, 2); assert.equal(b.canvases[0].height, 2);
    assert.deepEqual(b.canvases[0].ctxOpts, { willReadFrequently: true });
    assert.deepEqual(b.draws.map((d) => d[0]), [...LAYERS.map((l) => `${l}_c`), ...LAYERS.map((l) => `${l}_n`)]);
    assert.ok(b.draws.every((d) => d[1] === 0 && d[2] === 0 && d[3] === 2 && d[4] === 2));
  } finally { b.restore(); }
});

test('turns the photo layers on, returns the bark picture and closes every other bitmap', async () => {
  const b = stubBrowser();
  try {
    const bark = await loadTextures('https://x/', 2, 4);
    assert.equal(U.uTexOn.value, 1);
    assert.equal(bark.name, 'bark_c');
    assert.equal(bark.closed, false); // the trees still need to draw it
    assert.equal(b.images.length, 16);
    assert.ok(b.images.every((im) => im === bark || im.closed));
  } finally { b.restore(); }
});

test('a failed picture rejects and leaves the photo layers off', async () => {
  const b = stubBrowser({ failOn: 'brick_n' });
  try {
    await assert.rejects(loadTextures('https://x/', 2, 4), /nope/);
    assert.equal(U.uTexOn.value, 0);
  } finally { b.restore(); }
});

test('the two quality sizes the game asks for size the canvas and slices to match', async () => {
  const b = stubBrowser();
  try {
    await loadTextures('https://x/', 512, 6);
    assert.equal(U.uTexA.value.image.width, 512);
    assert.equal(U.uTexA.value.image.data.length, 512 * 512 * 4 * LAYERS.length);
    assert.equal(U.uTexA.value.anisotropy, 6);
    assert.equal(b.canvases[0].width, 512);
  } finally { b.restore(); }
});

test('loading again replaces both array textures instead of reusing them', async () => {
  const b = stubBrowser();
  try {
    await loadTextures('https://x/', 2, 4);
    const first = [U.uTexA.value, U.uTexB.value];
    const bark = await loadTextures('https://x/', 2, 4);
    assert.notEqual(U.uTexA.value, first[0]);
    assert.notEqual(U.uTexB.value, first[1]);
    assert.equal(U.uTexOn.value, 1);
    assert.equal(bark.name, 'bark_c');
    assert.equal(b.fetched.length, 32);
  } finally { b.restore(); }
});
