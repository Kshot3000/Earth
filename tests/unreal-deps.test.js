// The Earth module's dependency list must match what its code uses.
// Slate/SlateCore sat in Earth.Build.cs with no Slate include or type
// anywhere in the module (the HUD is canvas-drawn AHUD), so every build
// linked two UI modules the game never touches. Guard both directions:
// modules the code includes must be declared, and Slate must not creep
// back in until code actually uses it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

const buildCs = read('unreal/Source/Earth/Earth.Build.cs');
const deps = [...buildCs.matchAll(/"([A-Za-z]+)"/g)].map((m) => m[1]);

const dir = new URL('unreal/Source/Earth/', root);
const sources = readdirSync(dir)
  .filter((f) => f.endsWith('.h') || f.endsWith('.cpp'))
  .map((f) => readFileSync(new URL(f, dir), 'utf8'))
  .join('\n');

test('no Slate dependency while no source uses Slate', () => {
  assert.ok(!/#include\s*"(Slate|Widgets)\//.test(sources), 'source includes Slate');
  assert.ok(!/\b(FSlate|SWidget|SNew)\b/.test(sources), 'source uses Slate types');
  assert.ok(!deps.includes('Slate'), 'Slate declared but unused');
  assert.ok(!deps.includes('SlateCore'), 'SlateCore declared but unused');
});

test('modules the code includes are declared', () => {
  const used = [
    ['HTTP', /#include\s*"(HttpModule|Interfaces\/IHttp)/],
    ['Json', /#include\s*"(Dom\/Json|Serialization\/Json)/],
    ['InputCore', /#include\s*"InputCoreTypes\.h"/],
  ];
  for (const [name, pattern] of used) {
    assert.ok(pattern.test(sources), `${name} include not found`);
    assert.ok(deps.includes(name), `${name} used but not declared`);
  }
});

test('core engine modules stay declared', () => {
  for (const name of ['Core', 'CoreUObject', 'Engine']) {
    assert.ok(deps.includes(name), `${name} missing`);
  }
});
