import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Grass refills at most 14 of its 81 cells per frame. In scan order the
// north-west corner refilled first, so after a teleport the cells at the
// player's feet (the only ones inside the shader's 17-26 m fade) waited
// until about the third frame. Stale cells now refill nearest-first,
// under the same budget. trees.js cannot be imported headless without
// three, so the real update() body is lifted out and run on a stub.

const src = fs.readFileSync(new URL('../src/render/trees.js', import.meta.url), 'utf8');
const grass = src.slice(src.indexOf('export class Grass'));
const body = grass.slice(grass.indexOf('update(pos) {') + 'update(pos) {'.length, grass.lastIndexOf('\n  }'));
const rng = (seed) => { let a = seed >>> 0; return () => ((a = (a * 16807) % 2147483647) / 2147483647); };
const update = new Function('rng', 'pos', body);

function stub() {
  return { C: 6, N: 9, per: 1, keys: new Array(81).fill(''), data: new Float32Array(81 * 4),
    attr: {}, world: { version: 1, height: () => 0 } };
}
const filled = (g) => g.keys.map((k, s) => (k ? s : -1)).filter((s) => s >= 0);

test('the first frame refills the player cell and its neighbours, not the far corner', () => {
  const g = stub();
  update.call(g, rng, { x: 0, z: 0 }); // player cell (0,0) is slot 0, corner cell (-4,-4) slot 50
  const slots = filled(g);
  assert.equal(slots.length, 14, 'budget unchanged');
  assert.ok(slots.includes(0), 'player cell refilled first frame');
  assert.ok(!slots.includes(50), 'north-west corner cell waits');
});

test('every cell is refilled within six frames', () => {
  const g = stub();
  for (let f = 0; f < 6; f++) update.call(g, rng, { x: 0, z: 0 });
  assert.equal(filled(g).length, 81);
  assert.equal(g.attr.needsUpdate, true);
});
