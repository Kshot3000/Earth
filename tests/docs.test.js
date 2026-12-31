// The docs make claims about the tree: links, paths, scripts, counts.
// Pin them so a rename or a re-bake cannot leave the docs quietly wrong.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = [
  'README.md',
  'docs/MODELS.md',
  'docs/SOUNDS.md',
  'docs/STREAMING.md',
  'docs/TEAM.md',
  'docs/TILES.md',
  'docs/UNREAL.md',
  'tools/models/HELPING.md',
  'tools/models/README.md',
  'unreal/README.md',
];
const read = (p) => readFileSync(join(root, p), 'utf8');
const docs = DOCS.map((p) => [p, read(p)]);

test('relative markdown links resolve', () => {
  for (const [path, text] of docs) {
    for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?:|#|mailto:)/.test(target)) continue;
      const file = target.split('#')[0];
      assert.ok(
        existsSync(join(root, dirname(path), file)),
        `${path} links to missing ${target}`,
      );
    }
  }
});

test('backtick repo paths exist', () => {
  // unreal/Sounds/ is where a person drops replacement WAVs (docs/SOUNDS.md);
  // it is created by hand, so it is the one path git does not hold.
  const byHand = new Set(['unreal/Sounds/']);
  for (const [path, text] of docs) {
    for (const [, p] of text.matchAll(/`((?:src|tools|docs|public|unreal)\/[^`\s]*)`/g)) {
      if (byHand.has(p) || p.includes('<')) continue; // <id> paths are templates
      assert.ok(existsSync(join(root, p)), `${path} names missing path ${p}`);
    }
  }
});

test('no bullet is repeated within a doc', () => {
  for (const [path, text] of docs) {
    const seen = new Set();
    for (const line of text.split('\n')) {
      if (!line.startsWith('- ') || line.length < 40) continue;
      assert.ok(!seen.has(line), `${path} repeats: ${line.slice(0, 60)}...`);
      seen.add(line);
    }
  }
});

test('npm scripts named in the docs exist', () => {
  const scripts = JSON.parse(read('package.json')).scripts;
  for (const [path, text] of docs) {
    for (const [, name] of text.matchAll(/npm run ([\w-]+)/g)) {
      assert.ok(name in scripts, `${path} names missing script ${name}`);
    }
    if (/npm test\b/.test(text)) assert.ok('test' in scripts, `${path} names npm test`);
  }
});

test('SOUNDS.md scene count matches the mixes on disk', () => {
  const words = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
  const [, word] = read('docs/SOUNDS.md').match(/holds (\w+) mixes/);
  const scenes = readdirSync(join(root, 'docs/sounds/scenes')).filter((f) => f.endsWith('.mp3'));
  assert.equal(scenes.length, words[word]);
});

test('STREAMING.md tile counts match the baked data', () => {
  const tiles = (city) => {
    const dir = join(root, 'public/data/us/wi', city, '14');
    return readdirSync(dir, { recursive: true }).filter((f) => String(f).endsWith('.json')).length;
  };
  const kenosha = tiles('kenosha');
  const racine = tiles('racine');
  const milwaukee = tiles('milwaukee');
  const text = read('docs/STREAMING.md');
  const named = (re) => Number(text.match(re)[1]);
  assert.equal(named(/export takes all (\d+) tiles/), kenosha);
  assert.equal(named(/racine` \((\d+) tiles\)/), racine);
  assert.equal(named(/one map of (\d+) tiles/), kenosha + racine);
  assert.equal(named(/same with (\d+) tiles/), kenosha + racine + milwaukee);
});

test('unreal/README.md classes are declared in the headers', () => {
  const dir = join(root, 'unreal/Source/Earth');
  const headers = readdirSync(dir)
    .filter((f) => f.endsWith('.h'))
    .map((f) => readFileSync(join(dir, f), 'utf8'))
    .join('\n');
  for (const [, name] of read('unreal/README.md').matchAll(/`([AF]Earth\w+)`/g)) {
    assert.ok(new RegExp(`(?:class|struct) (?:\\w+_API )?${name}\\b`).test(headers), `${name} not declared`);
  }
});

test('MODELS.md identifiers live in the files it names', () => {
  assert.match(read('src/sim/people.js'), /\bKINDS\b/);
  assert.match(read('src/render/furniture.js'), /\bDELIVERED\b/);
  assert.match(read('src/worker/buildings.js'), /\bFITS\b/);
});
