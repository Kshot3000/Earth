import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// package.json, package-lock.json and the bare imports in the tree must agree:
// the lockfile root once kept npm-init defaults (version 1.0.0, license ISC)
// while package.json said 0.1.0 / MIT, and nothing noticed.
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
const deps = pkg.dependencies ?? {}, devDeps = pkg.devDependencies ?? {};

function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p); else yield p;
  }
}
const bare = new Set(); // package names imported by shipped code + build config
for (const f of [...walk(path.join(root, 'src')), path.join(root, 'vite.config.js')]) {
  if (!/\.(js|css)$/.test(f)) continue;
  for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?:from\s+|import\s+|@import\s+)['"]([^'"]+)['"]/g)) {
    const spec = m[1];
    if (spec.startsWith('.') || spec.startsWith('/') || spec.startsWith('node:')) continue;
    bare.add(spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]);
  }
}

test('lockfile root mirrors package.json', () => {
  assert.equal(lock.name, pkg.name);
  assert.equal(lock.version, pkg.version);
  const r = lock.packages[''];
  assert.equal(r.name, pkg.name);
  assert.equal(r.version, pkg.version);
  assert.equal(r.license, pkg.license);
  assert.deepEqual(r.dependencies ?? {}, deps);
  assert.deepEqual(r.devDependencies ?? {}, devDeps);
});

test('the declared license is the LICENSE file', () => {
  const head = fs.readFileSync(path.join(root, 'LICENSE'), 'utf8').slice(0, 200);
  assert.ok(head.includes(`${pkg.license} License`), `LICENSE does not open with ${pkg.license} License`);
});

test('every runtime dependency is imported, and nothing undeclared is', () => {
  for (const name of Object.keys(deps)) assert.ok(bare.has(name), `${name} declared but never imported`);
  for (const name of bare) assert.ok(name in deps || name in devDeps, `${name} imported but not declared`);
});

test('shipped code does not import a devDependency', () => {
  // vite.config.js may; src/ may not — a production install must still build the game.
  const srcOnly = new Set();
  for (const f of walk(path.join(root, 'src'))) {
    if (!/\.(js|css)$/.test(f)) continue;
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?:from\s+|import\s+|@import\s+)['"]([^'"]+)['"]/g)) {
      const s = m[1];
      if (!s.startsWith('.') && !s.startsWith('/')) srcOnly.add(s.startsWith('@') ? s.split('/').slice(0, 2).join('/') : s.split('/')[0]);
    }
  }
  for (const name of srcOnly) assert.ok(name in deps, `src imports ${name}, which is not a runtime dependency`);
});

test('no package is both a dependency and a devDependency', () => {
  for (const name of Object.keys(deps)) assert.ok(!(name in devDeps), name);
});

test('every declared package is locked at a version its range allows', () => {
  const parse = (v) => v.split('.').map(Number);
  for (const [name, range] of Object.entries({ ...deps, ...devDeps })) {
    const entry = lock.packages[`node_modules/${name}`];
    assert.ok(entry, `${name} missing from lockfile`);
    assert.match(range, /^\^\d+\.\d+\.\d+$/, `${name} range ${range} is not a plain caret range this test understands`);
    const [base, got] = [parse(range.slice(1)), parse(entry.version)];
    const cmp = got[0] - base[0] || got[1] - base[1] || got[2] - base[2];
    assert.ok(cmp >= 0, `${name} locked at ${entry.version}, below ${range}`);
    // caret: same major, or same minor while the major is 0
    assert.ok(base[0] > 0 ? got[0] === base[0] : got[0] === 0 && got[1] === base[1],
      `${name} locked at ${entry.version}, outside ${range}`);
    assert.ok(entry.resolved?.startsWith('https://registry.npmjs.org/'), `${name} resolved off-registry`);
    assert.ok(entry.integrity?.startsWith('sha512-'), `${name} has no sha512 integrity`);
  }
});
