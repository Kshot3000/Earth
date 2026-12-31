// The Unreal shader (unreal/Shaders/Earth.ush) is a hand port of the browser
// shaders, and the photo-layer numbers differ between the two engines
// (browser SAND is 7, Unreal SAND is 6 and BARK is 7). These tests pin the
// agreements that have to hold for the same picture to land on the same
// surface in both, and keep dead port leftovers out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const ush = read('unreal/Shaders/Earth.ush');

// "#define SAND 7." -> { SAND: 7 }
const defines = (src) => Object.fromEntries(
  [...src.matchAll(/#define ([A-Z]+) (\d+)\./g)].map((m) => [m[1], Number(m[2])]));

test('browser layer numbers match the order textures.js loads them in', () => {
  const layers = read('src/render/textures.js')
    .match(/export const LAYERS = \[([^\]]+)\]/)[1]
    .match(/'([a-z]+)'/g).map((s) => s.slice(1, -1));
  for (const [name, n] of Object.entries(defines(read('src/render/shared.js'))))
    assert.equal(layers[n], name.toLowerCase(), `${name} is layer ${n} in shared.js but textures.js loads ${layers[n]} there`);
});

test('Unreal layer numbers match the order make_assets.py stacks them in', () => {
  const layers = read('unreal/Tools/make_assets.py')
    .match(/^LAYERS = \[([^\]]+)\]/m)[1]
    .match(/"([a-z]+)"/g).map((s) => s.slice(1, -1));
  const defs = defines(ush);
  assert.deepEqual(Object.keys(defs).sort(), layers.map((l) => l.toUpperCase()).sort());
  for (const [name, n] of Object.entries(defs))
    assert.equal(layers[n], name.toLowerCase(), `${name} is layer ${n} in Earth.ush but make_assets.py stacks ${layers[n]} there`);
});

test('pack.py and public/tex cover exactly the same layers', () => {
  const packed = [...read('tools/textures/pack.py')
    .match(/LAYERS = \{([^}]+)\}/)[1].matchAll(/'([a-z]+)':/g)].map((m) => m[1]).sort();
  const shipped = readdirSync(new URL('../public/tex/', import.meta.url))
    .map((f) => f.replace(/_[cn]\.webp$/, ''));
  assert.deepEqual([...new Set(shipped)].sort(), packed);
  for (const layer of packed)
    for (const kind of ['c', 'n'])
      assert.ok(shipped.includes(layer), `public/tex/${layer}_${kind}.webp missing`);
});

test('no dead duplicate branch in the facade port', () => {
  // In the browser the photo branch is guarded by uTexOn and the procedural
  // branch is the textures-off fallback. The port dropped the guard, so a
  // second branch on the same condition can never run.
  assert.ok(!/else if\(k==21\.\)\{ float r=/.test(ush), 'unreachable procedural shingle branch');
  assert.ok(!/else if\(brick\)\{ float2 b=/.test(ush), 'unreachable procedural brick branch');
});
