// The three .gitignore files (root, tools/models, unreal) are the only thing
// keeping generator output out of git: vite's dist/, the Unreal export's
// build/, Blender model glb/pics/logs, and everything the game PC makes
// under unreal/. Nothing pinned them, so a tidy-up could silently start
// committing build output — or, worse, a broad pattern could start hiding
// tracked files (public/models/*.glb sits one directory away from the
// ignored tools/models/glb/). These tests pin both directions with a small
// matcher for the pattern shapes actually used here: `name/`, `*.ext` and
// plain names, each scoped to the directory its .gitignore lives in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

const SCOPES = [
  { dir: '', file: '.gitignore' },
  { dir: 'tools/models', file: 'tools/models/.gitignore' },
  { dir: 'unreal', file: 'unreal/.gitignore' },
].map(({ dir, file }) => ({
  dir,
  patterns: read(file).split('\n').map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#')),
}));

// Does one pattern match a path relative to its .gitignore's directory?
// A trailing slash means directories only; a pattern with no other slash
// matches at any depth; `*` is the only wildcard in use.
function matches(pattern, rel) {
  const dirOnly = pattern.endsWith('/');
  const body = dirOnly ? pattern.slice(0, -1) : pattern;
  const parts = rel.split('/');
  const re = new RegExp('^' + body.replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '[^/]*') + '$');
  // A directory pattern matches everything under a matching component;
  // a plain pattern matches the last component (or any, for files under
  // a matched directory git would also ignore, but no pattern here is a
  // bare directory name without the slash).
  const limit = dirOnly ? parts.length - 1 : parts.length;
  for (let i = 0; i < limit; i++) if (re.test(parts[i])) return true;
  return false;
}

function ignored(path) {
  return SCOPES.some(({ dir, patterns }) => {
    if (dir && !path.startsWith(dir + '/')) return false;
    const rel = dir ? path.slice(dir.length + 1) : path;
    return patterns.some((p) => matches(p, rel));
  });
}

test('root ignores the browser build and python caches', () => {
  for (const p of [
    'node_modules/three/package.json',
    'dist/index.html',
    'dist/assets/main.js',
    '__pycache__/kit.cpython-312.pyc',
    'tools/models/__pycache__/kit.cpython-312.pyc',
    '.DS_Store',
    'public/.DS_Store',
  ]) assert.ok(ignored(p), `${p} should be ignored`);
});

test('the Unreal export default output stays ignored', () => {
  // export.mjs writes tiles, meshes and city.json under build/unreal by
  // default; the root build/ pattern is what keeps that out of git.
  assert.match(read('tools/unreal/export.mjs'), /arg\('out', 'build\/unreal'\)/);
  for (const p of [
    'build/unreal/city.json',
    'build/unreal/14_4250_6123.glb',
    'build/unreal/parts.json',
  ]) assert.ok(ignored(p), `${p} should be ignored`);
});

test('model build output stays ignored', () => {
  // build.py writes glb/<name>.json and pics/<name>.png next to itself.
  const build = read('tools/models/build.py');
  assert.match(build, /'glb', name \+ '\.json'/);
  assert.match(build, /'pics',/);
  for (const p of [
    'tools/models/glb/sedan.json',
    'tools/models/glb/sedan.glb',
    'tools/models/pics/sedan.png',
    'tools/models/logs/sedan.log',
  ]) assert.ok(ignored(p), `${p} should be ignored`);
});

test('everything the game PC makes under unreal/ stays ignored', () => {
  for (const p of [
    'unreal/Binaries/Win64/Earth.exe',
    'unreal/Build/Win64/Earth/PackageInfo.json',
    'unreal/Builds/Windows/Earth.exe',
    'unreal/Content/City/city.json',
    'unreal/Content/Models/sedan.uasset',
    'unreal/DerivedDataCache/cache.bin',
    'unreal/Intermediate/Build/file.obj',
    'unreal/Saved/Logs/Earth.log',
    'unreal/Saved/Shots/shot.png',
    'unreal/Earth.sln',
    'unreal/Earth.slnx',
    'unreal/.vs/Earth/v17/file.suo',
    'unreal/.vsconfig',
  ]) assert.ok(ignored(p), `${p} should be ignored`);
});

test('no tracked path is hidden by an ignore pattern', () => {
  // One representative per tracked area, especially the ones a broad
  // pattern could plausibly swallow: shipped model glbs, the model
  // scripts themselves, Unreal source/config, baked data, textures.
  for (const p of [
    'index.html',
    'play.html',
    'package.json',
    'src/main.js',
    'src/site.js',
    'tests/gitignore.test.js',
    'docs/TEAM.md',
    'public/data/index.json',
    'public/models/manifest.json',
    'public/models/ac_unit.glb',
    'public/tex/bark_c.webp',
    'public/img/earth.jpg',
    'public/og-card.jpg',
    'tools/models/build.py',
    'tools/models/kit.py',
    'tools/models/specs.json',
    'tools/models/models/sedan.py',
    'tools/unreal/export.mjs',
    'tools/data/bake_city.py',
    'unreal/Earth.uproject',
    'unreal/Config/DefaultEngine.ini',
    'unreal/Source/Earth.Target.cs',
    'unreal/scripts/build.sh',
    'unreal/README.md',
  ]) assert.ok(!ignored(p), `${p} is tracked and must not be ignored`);
});
