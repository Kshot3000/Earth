import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync } from 'node:fs';

// The town search and the aerial-photo tiles were the last two fetches
// with no timeout. A hung geocoding request left the search with no
// answer and no failure message, ever; a hung photo tile left photo()'s
// Promise.all unsettled for good, holding its canvas and connection.
// The weather, DEM, worker and boot fetches already give up after 15 s;
// these two now carry the same AbortSignal.timeout, so a hang becomes
// the failure path each caller already has ("Search is not answering",
// the drawn ground staying).
register('./last-fetch-timeouts-stubs.mjs', import.meta.url);

const calls = [];
globalThis.fetch = async (url, opts) => {
  calls.push({ url: String(url), opts });
  return { ok: true, blob: async () => ({}) };
};
globalThis.createImageBitmap = async () => ({ close() {} });
globalThis.document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {} }) }),
};

const { World } = await import('../src/world.js');

test('every aerial-photo tile fetch carries a timeout signal', async () => {
  const w = Object.create(World.prototype);
  w.turn = async () => {};
  let done = null;
  await w.photo(10, 20, 14, 2, (t) => { done = t; });
  assert.equal(calls.length, 16);
  for (const c of calls) {
    assert.ok(c.opts?.signal instanceof AbortSignal, `${c.url} fetched with no timeout`);
    assert.equal(c.opts.signal.aborted, false);
  }
  assert.ok(done, 'photo still completes when every tile arrives');
});

test('the town-search fetch carries the same timeout', () => {
  const src = readFileSync(new URL('../src/site.js', import.meta.url), 'utf8');
  assert.ok(
    src.includes("name=${encodeURIComponent(q.trim().split(',')[0])}`, { signal: AbortSignal.timeout(15000) })"),
    'town-search fetch has no timeout',
  );
});
