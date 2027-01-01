import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync } from 'node:fs';

// The city index, the model manifest and the texture layers are all
// awaited while the game loads, and none of those fetches had a timeout:
// one hung request stalled the loading screen for good, where the
// weather, DEM and tile fetches already give up after 15 s. Every boot
// fetch now carries the same AbortSignal.timeout, so a hang becomes the
// error/fallback path each caller already has.
register('./boot-timeouts-stubs.mjs', import.meta.url);

const calls = [];
globalThis.fetch = async (url, opts) => {
  calls.push({ url: String(url), opts });
  return { ok: true, blob: async () => ({}), json: async () => ({}) };
};
globalThis.createImageBitmap = async () => ({ close() {} });
globalThis.document = {
  createElement: () => ({
    width: 0, height: 0,
    getContext: () => ({
      drawImage() {},
      getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    }),
  }),
};

const { loadTextures, LAYERS } = await import('../src/render/textures.js');

test('every texture layer fetch carries a timeout signal', async () => {
  calls.length = 0;
  await loadTextures('https://earth.example/', 2, 4);
  assert.equal(calls.length, LAYERS.length * 2);
  for (const c of calls) {
    assert.ok(c.opts?.signal instanceof AbortSignal, `${c.url} fetched with no timeout`);
    assert.equal(c.opts.signal.aborted, false);
  }
});

test('the city index and model manifest fetches carry the same timeout', () => {
  for (const [file, needle] of [
    ['../src/main.js', "fetch(new URL('data/index.json', base), { signal: AbortSignal.timeout(15000) })"],
    ['../src/sim/models.js', "fetch(new URL('models/manifest.json', base), { signal: AbortSignal.timeout(15000) })"],
  ]) {
    const src = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.ok(src.includes(needle), `${file} boot fetch has no timeout`);
  }
});
