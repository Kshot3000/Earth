import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// PR #279 timed out the model manifest fetch, but each .glb load after
// it (GLTFLoader.loadAsync) had no timeout, and loadModels() is awaited
// while the game loads: one hung model request stalled the loading
// screen for good, even though every model already has a fallback
// (built-in shape, or skip) behind its try/catch. Each load now races
// a 15 s timer, so a hang lands in that fallback.
const src = readFileSync(new URL('../src/sim/models.js', import.meta.url), 'utf8');
const body = src.slice(src.indexOf('export async function loadModels'), src.indexOf('/** One vehicle')).replace('export ', '');

test('a hung .glb load falls back instead of stalling boot', async () => {
  const delays = [], manifest = { models: [
    { name: 'sedan', kind: 'vehicle', file: 'sedan.glb' },
    { name: 'man', kind: 'person', file: 'man.glb' },
    { name: 'shop', kind: 'building', file: 'shop.glb' },
  ] };
  class GLTFLoader {
    loadAsync(url) { return url.endsWith('sedan.glb') ? new Promise(() => {}) : Promise.resolve({ scene: {} }); }
  }
  const loadModels = new Function('TRAFFIC', 'loft', 'plane', 'airliner', 'bicycle', 'FITS', 'DELIVERED',
    'personGeometry', 'fixedModel', 'fromGLB', 'SEAT', 'SHAPES', 'LANDMARK', 'fetch', 'GLTFLoader', 'setTimeout',
    `${body}; return loadModels;`)(
    ['sedan'], () => ({ built: true }), () => ({}), () => ({}), () => ({}), { shop: {} }, {},
    () => ({ geo: true }), () => ({ fixed: true }), () => ({ parts: { paint: true } }), {}, { sedan: {} }, /light/,
    async () => ({ json: async () => manifest }), GLTFLoader,
    (fn, ms) => { delays.push(ms); return setTimeout(fn, 0); });
  const M = await Promise.race([loadModels('https://example.test/'),
    new Promise((_, rej) => setTimeout(() => rej(new Error('loadModels never settled')), 2000).unref())]);
  assert.deepEqual(M.sedan, { built: true }); // hung car keeps its built-in shape
  assert.ok(M.people.man && M.fixed.shop); // models that answered still load
  assert.ok(delays.length && delays.every((ms) => ms === 15000));
});
