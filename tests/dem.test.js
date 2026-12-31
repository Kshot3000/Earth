import { test } from 'node:test';
import assert from 'node:assert/strict';
import { N, heights, sampler } from '../src/worker/dem.js';

// Stub the worker globals dem.js uses: fetch, createImageBitmap, OffscreenCanvas.
// Each fetched tile encodes heights via encode(px, py, url) in Terrarium form.
let fetches, encode, failMode;
function harness(enc, fail = null) {
  fetches = []; encode = enc; failMode = fail;
  globalThis.fetch = async (url) => {
    fetches.push(url);
    if (failMode) { const r = failMode(url, fetches.length); if (r) return r; }
    return { ok: true, blob: async () => ({ url }) };
  };
  globalThis.createImageBitmap = async (blob, opts) => {
    assert.deepEqual(opts, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    return blob;
  };
  globalThis.OffscreenCanvas = class {
    constructor(w, h) { assert.equal(w, 256); assert.equal(h, 256); }
    getContext(kind, opts) {
      assert.equal(kind, '2d'); assert.deepEqual(opts, { willReadFrequently: true });
      let bmp;
      return {
        drawImage: (b, x, y) => { bmp = b; assert.equal(x, 0); assert.equal(y, 0); },
        getImageData: (x, y, w, h) => {
          assert.deepEqual([x, y, w, h], [0, 0, 256, 256]);
          const data = new Uint8ClampedArray(256 * 256 * 4);
          for (let py = 0; py < 256; py++) for (let px = 0; px < 256; px++) {
            const v = encode(px, py, bmp.url) + 32768, o = (py * 256 + px) * 4;
            data[o] = Math.floor(v / 256); data[o + 1] = Math.floor(v % 256);
            data[o + 2] = Math.round((v % 1) * 256); data[o + 3] = 255;
          }
          return { data };
        },
      };
    }
  };
}
const W = N + 3;
const at = (g, i, j) => g[(j + 1) * W + i + 1];

test('N is 128 and heights returns an (N+3) squared grid', async () => {
  assert.equal(N, 128);
  harness(() => 100);
  const g = await heights(10, 100, 100);
  assert.equal(g.length, W * W);
  assert.ok(g instanceof Float32Array);
  assert.equal(at(g, -1, -1), 100); assert.equal(at(g, N + 1, N + 1), 100);
});

test('Terrarium decoding: fractional and negative heights', async () => {
  harness((px) => (px < 128 ? -12.5 : 8848.25));
  const g = await heights(10, 102, 100); // gx 13055.. -> px starts 255? see below
  // x=102: gx=13056 at i=0, a=51, px=0; i=N+1 gx=13185 px=129
  assert.equal(at(g, 0, 0), -12.5);
  assert.equal(at(g, N + 1, 0), 8848.25);
});

test('stitches neighbouring DEM tiles at the border sample', async () => {
  // Height encodes which DEM tile it came from plus pixel x.
  harness((px, py, url) => { const t = url.split('/'); return Number(t.at(-2)) * 100 + px; });
  const g = await heights(10, 104, 102); // gx=13312..13441: a=52 px0..129, no cross
  assert.equal(at(g, 0, 0), 5200);
  const g2 = await heights(10, 105, 102); // gx=13440..13569: a=52 px128..255 then a=53 px0..1
  assert.equal(at(g2, 0, 0), 5328);
  assert.equal(at(g2, 127, 0), 5455);
  assert.equal(at(g2, 128, 0), 5300);
  assert.equal(at(g2, N + 1, 0), 5301);
});

test('fetches the zoom-one-out tile and wraps x around the antimeridian', async () => {
  harness(() => 7);
  await heights(10, 0, 200);
  assert.ok(fetches.length > 0);
  for (const u of fetches) assert.match(u, /terrarium\/9\/\d+\/\d+\.png$/);
  assert.ok(fetches.some((u) => u.endsWith('/9/511/100.png')), fetches.join(' '));
});

test('rows past the pole are flat zero and never fetched', async () => {
  harness(() => 50);
  const top = await heights(10, 110, 0); // j=-1 is above the world
  assert.equal(at(top, 0, -1), 0);
  assert.equal(at(top, 0, 0), 50);
  assert.ok(!fetches.some((u) => u.includes('/-1.png')));
  const bottom = await heights(10, 112, 1023); // gy up to 131073, b=512 = 2^9
  assert.equal(at(bottom, 0, N + 1), 0);
  assert.equal(at(bottom, 0, N - 1), 50);
});

test('a failed tile retries once, then falls back to flat and is not cached', async () => {
  harness(() => 50, () => ({ ok: false }));
  const g = await heights(10, 120, 300);
  assert.ok([...g].every((v) => v === 0));
  const first = fetches.length;
  assert.ok(first >= 2 && first % 2 === 0, `expected 2 tries per tile, got ${first}`);
  await heights(10, 120, 300); // evicted on failure, so it tries again
  assert.equal(fetches.length, first * 2);
});

test('a thrown fetch then a success on the retry is used', async () => {
  let thrown = false;
  harness(() => 33, () => { if (!thrown) { thrown = true; throw new Error('net'); } return null; });
  const g = await heights(10, 130, 300);
  assert.equal(at(g, 0, 0), 33);
});

test('successful tiles are cached: a repeat call fetches nothing', async () => {
  harness(() => 44);
  await heights(10, 140, 300);
  const n = fetches.length; assert.ok(n > 0);
  const g = await heights(10, 140, 300);
  assert.equal(fetches.length, n);
  assert.equal(at(g, 5, 5), 44);
});

test('sampler interpolates both triangles of a cell exactly', () => {
  const g = new Float32Array(W * W);
  g[1 * W + 1] = 0; g[1 * W + 2] = 10; g[2 * W + 1] = 20; g[2 * W + 2] = 40;
  const s = sampler(g, N); // k = 1
  assert.equal(s(0, 0), 0);
  assert.equal(s(0.5, 0), 5);          // u+v <= 1: a + (b-a)u + (c-a)v
  assert.equal(s(0, 0.5), 10);
  assert.equal(s(0.5, 0.5), 15); // diagonal: 0 + 10*.5 + 20*.5
  assert.equal(s(0.75, 0.75), 40 + (20 - 40) * 0.25 + (10 - 40) * 0.25);
  assert.equal(s(1, 0), 10);           // next cell's corner is this cell's b
});

test('sampler scales by tile size and clamps outside the grid', () => {
  const g = new Float32Array(W * W);
  for (let j = -1; j <= N + 1; j++) for (let i = -1; i <= N + 1; i++) g[(j + 1) * W + i + 1] = i + j * 1000;
  const s = sampler(g, 256); // k = 0.5: x=2 -> fx=1
  assert.equal(s(2, 0), 1);
  assert.equal(s(0, 2), 1000);
  assert.equal(s(-100, -100), -1 - 1000); // clamped to the extra border sample
  const far = s(100000, 100000);
  assert.ok(far > N + N * 1000 && far <= (N + 1) + (N + 1) * 1000, `far=${far}`);
});

test('cache evicts oldest tiles past forty entries', async () => {
  harness(() => 9);
  await heights(10, 200, 400);
  const firstUrls = [...fetches];
  for (let m = 1; m <= 25; m++) await heights(10, 200 + m * 4, 400);
  const before = fetches.length;
  await heights(10, 200, 400); // oldest tiles were evicted, so refetch happens
  assert.ok(fetches.length > before);
  assert.ok(fetches.slice(before).some((u) => firstUrls.includes(u)));
});
