import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync } from 'node:fs';

// If a tile worker fails to load or crashes, nothing settled the
// promises in `pending`: the tiles it was building never arrived,
// `pending` stayed full so no new tiles were even asked for, and
// loading hung until the 60 s timeout. The worker's onerror now
// settles its pending asks as errors (the path load() already has)
// and marks it dead, and ask() never chooses a dead worker.
register('./worker-error-stubs.mjs', import.meta.url);

const { World } = await import('../src/world.js');

function worldWith(workers) {
  const w = Object.create(World.prototype);
  w.workers = workers; w.pending = new Map(); w.seq = 0;
  w.frame = { lat: 42.58, lon: -87.81 }; w.modelSizes = () => null;
  return w;
}
const settle = (p) => Promise.race([p, new Promise((r) => setTimeout(() => r('hung'), 200))]);

test('ask never chooses a dead worker', async () => {
  const dead = { busy: 0, dead: true, postMessage() { throw new Error('posted to a dead worker'); } };
  const live = { busy: 5, postMessage(m) { this.got = m; } };
  const w = worldWith([dead, live]);
  const p = w.ask(14, 1, 2, 100, null);
  assert.ok(live.got, 'the live worker got the ask');
  assert.equal(w.pending.size, 1);
  const [[, entry]] = [...w.pending];
  entry.res({ out: 1 });
  assert.deepEqual(await settle(p), { out: 1 });
});

test('ask resolves as an error when every worker is dead', async () => {
  const w = worldWith([{ busy: 0, dead: true, postMessage() {} }]);
  assert.deepEqual(await settle(w.ask(14, 1, 2, 100, null)), { error: 'tile worker failed' });
  assert.equal(w.pending.size, 0);
});

test('a worker error settles its pending asks and marks it dead', () => {
  const src = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
  assert.ok(src.includes("w.onerror = () => { w.dead = true;"), 'no onerror marking the worker dead');
  assert.ok(src.includes("p.res({ error: 'tile worker failed' })"), 'onerror does not settle pending asks');
});
