import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { addSigns } from '../src/render/signs.js';

// Stub the browser pieces addSigns uses: a canvas whose measureText is
// 0.6em per character, and createImageBitmap returning a closable image.
function stubBrowser() {
  const canvases = [], images = [];
  const real = { document: globalThis.document, createImageBitmap: globalThis.createImageBitmap };
  globalThis.document = {
    createElement: (kind) => {
      assert.equal(kind, 'canvas');
      const cv = { width: 0, height: 0, ctx: null };
      cv.getContext = (type) => {
        assert.equal(type, '2d');
        if (!cv.ctx) cv.ctx = {
          fillStyle: '', font: '', textAlign: '', textBaseline: '', rects: [], texts: [], styles: [],
          fillRect(x, y, w, h) { this.rects.push([x, y, w, h]); this.styles.push(this.fillStyle); },
          fillText(t, x, y) { this.texts.push([t, x, y]); this.styles.push(this.fillStyle); },
          measureText(t) { return { width: t.length * parseFloat(/([\d.]+)px/.exec(this.font)[1]) * 0.6 }; },
        };
        return cv.ctx;
      };
      canvases.push(cv);
      return cv;
    },
  };
  globalThis.createImageBitmap = async (canvas, opts) => {
    const im = { canvas, opts, closed: false, close() { this.closed = true; } };
    images.push(im);
    return im;
  };
  return { canvases, images, restore: () => Object.assign(globalThis, real) };
}

const sign = (t, over = {}) => ({ t, x: 10, y: 5, z: 20, nx: 0, nz: 1, w: 10, ...over });
const run = async (t, over = {}) => {
  const b = stubBrowser(), placed = [];
  let turns = 0;
  try {
    await addSigns(t, { turn: async () => { turns++; }, alive: () => true, place: (m) => placed.push(m), ...over });
  } finally { b.restore(); }
  return { ...b, placed, turns: () => turns };
};
const near = (a, e, eps = 1e-6) => assert.ok(Math.abs(a - e) < eps, `${a} !~= ${e}`);

test('no signs, no canvas, nothing placed', async () => {
  for (const t of [{}, { signs: [] }]) {
    const r = await run(t);
    assert.equal(r.canvases.length, 0);
    assert.equal(r.placed.length, 0);
    assert.equal(r.turns(), 0);
  }
});

test('one sign: atlas size, quad, normals, uvs and material', async () => {
  const r = await run({ signs: [sign('CAFE')] });
  assert.equal(r.placed.length, 1);
  const [cv] = r.canvases;
  assert.equal(cv.width, 2048); // 4 columns of 512
  assert.equal(cv.height, 64); // one row, already a power of two
  assert.deepEqual(cv.ctx.rects, [[0, 0, 512, 64]]);
  assert.deepEqual(cv.ctx.texts, [['CAFE', 256, 35]]);
  assert.equal(cv.ctx.textAlign, 'center');
  assert.equal(cv.ctx.textBaseline, 'middle');
  assert.match(cv.ctx.font, /^(600|700) 42px "Overpass Variable", Arial, sans-serif$/);
  const m = r.placed[0], g = m.geometry;
  // Short name: width floors at 2.4 m, height 0.72 m, facing +z.
  const p = g.getAttribute('position').array;
  assert.equal(p.length, 12);
  [8.8, 4.64, 20, 11.2, 4.64, 20, 11.2, 5.36, 20, 8.8, 5.36, 20].forEach((e, i) => near(p[i], e, 1e-5));
  assert.deepEqual([...g.getAttribute('normal').array], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);
  assert.deepEqual([...g.getIndex().array], [0, 1, 2, 0, 2, 3]);
  const uv = g.getAttribute('uv').array, du = (Math.min(1, (2.4 * 82) / 512) * 0.5 * 512) / 2048;
  near(uv[0], 0.125 - du); near(uv[2], 0.125 + du);
  near(uv[1], 1 - 63 / 64); near(uv[5], 1 - 1 / 64);
  assert.equal(m.userData.own, true);
  assert.equal(m.material.side, THREE.DoubleSide);
  assert.equal(m.material.roughness, 0.6);
  const tex = m.material.map;
  assert.equal(tex.image, r.images[0]);
  assert.equal(tex.flipY, false);
  assert.equal(tex.colorSpace, THREE.SRGBColorSpace);
  assert.equal(tex.anisotropy, 8);
  assert.deepEqual(r.images[0].opts, { imageOrientation: 'flipY' });
  assert.equal(r.images[0].closed, false);
});

test('a long name shrinks the lettering and the board caps at the frontage', async () => {
  const name = 'A'.repeat(40); // 1008 px at 42 px font, over the 476 px slot
  const r = await run({ signs: [sign(name, { w: 3, nx: 1, nz: 0 })] });
  const cv = r.canvases[0];
  near(parseFloat(/([\d.]+)px/.exec(cv.ctx.font)[1]), 42 * 476 / 1008, 1e-9);
  assert.deepEqual(cv.ctx.texts, [[name, 256, 35]]); // whole name kept, just smaller
  // Board width is the 3 m frontage, running along z for an east-facing sign.
  const p = r.placed[0].geometry.getAttribute('position').array;
  [10, 4.64, 21.5, 10, 4.64, 18.5, 10, 5.36, 18.5, 10, 5.36, 21.5].forEach((e, i) => near(p[i], e, 1e-5));
  assert.deepEqual([...r.placed[0].geometry.getAttribute('normal').array], [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0]);
});

test('signs pack four to a row and the atlas height is a power of two', async () => {
  const signs = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'].map((t) => sign(t));
  const r = await run({ signs });
  const cv = r.canvases[0];
  assert.equal(cv.width, 2048);
  assert.equal(cv.height, 128); // two rows of 64
  assert.deepEqual(cv.ctx.rects[4], [0, 64, 512, 64]);
  assert.deepEqual(cv.ctx.texts[4], ['FIVE', 256, 99]);
  const g = r.placed[0].geometry;
  assert.equal(g.getAttribute('position').count, 20);
  assert.deepEqual([...g.getIndex().array.slice(24)], [16, 17, 18, 16, 18, 19]);
  const uv = g.getAttribute('uv').array.slice(32); // fifth sign, second row
  near(uv[1], 1 - 127 / 128); near(uv[5], 1 - 65 / 128);
  near((uv[0] + uv[2]) / 2, 0.125);
});

test('at most 128 signs share the atlas', async () => {
  const signs = Array.from({ length: 200 }, (_, i) => sign(`SHOP ${i}`));
  const r = await run({ signs });
  assert.equal(r.canvases[0].height, 2048); // 32 rows
  assert.equal(r.canvases[0].ctx.texts.length, 128);
  assert.equal(r.placed[0].geometry.getAttribute('position').count, 512);
});

test('lettering yields every ten signs, then once before placing', async () => {
  const signs = Array.from({ length: 25 }, (_, i) => sign(`SHOP ${i}`));
  const r = await run({ signs });
  assert.equal(r.turns(), 4); // i = 0, 10, 20, plus the final turn
  assert.equal(r.placed.length, 1);
});

test('a tile dropped mid-lettering places nothing and makes no bitmap', async () => {
  const signs = Array.from({ length: 25 }, (_, i) => sign(`SHOP ${i}`));
  let aliveCalls = 0;
  const r = await run({ signs }, { alive: () => ++aliveCalls < 2 }); // dead at i = 10
  assert.equal(r.placed.length, 0);
  assert.equal(r.images.length, 0);
  assert.equal(r.canvases[0].ctx.texts.length, 10);
});

test('a tile dropped after the bitmap closes it and places nothing', async () => {
  let aliveCalls = 0;
  const r = await run({ signs: [sign('CAFE')] }, { alive: () => ++aliveCalls < 2 });
  assert.equal(r.placed.length, 0);
  assert.equal(r.images.length, 1);
  assert.equal(r.images[0].closed, true);
});

test('colours are deterministic per name and ink contrasts with the board', async () => {
  const names = ['CAFE', 'Bakery', 'HOTEL', 'Garage', 'Pharmacy', 'Books', 'CAFE'];
  const r = await run({ signs: names.map((t) => sign(t)) });
  const styles = r.canvases[0].ctx.styles; // board, ink, board, ink, ...
  const light = new Set(['#f4f1e8', '#e9e2cf']);
  const boards = new Set(['#f4f1e8', '#1d2b3a', '#7b1f24', '#1f4b3a', '#2a2a2c', '#e9e2cf', '#3a2f28', '#20445f']);
  const darkInks = new Set(['#1d2b3a', '#7b1f24', '#1f4b3a']);
  names.forEach((_, i) => {
    const [board, ink] = [styles[2 * i], styles[2 * i + 1]];
    assert.ok(boards.has(board), board);
    if (light.has(board)) assert.ok(darkInks.has(ink), `${board} with ${ink}`);
    else assert.equal(ink, '#f6f3ea');
  });
  assert.equal(styles[0], styles[12]); // same name, same board
  assert.equal(styles[1], styles[13]);
});
