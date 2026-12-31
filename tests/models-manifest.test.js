// Consistency guards for the model catalogue: the built manifest
// (public/models/manifest.json), the model scripts (tools/models/models/),
// the built .glb files (public/models/) and the budgets in
// tools/models/specs.json must all agree. These are the checks that used to
// be re-run by hand on every model QA pass; a model merged without its
// manifest entry (or with a stale one) now fails CI instead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const list = (p) => readdirSync(new URL(p, root));

const manifest = JSON.parse(read('public/models/manifest.json')).models;
const specs = JSON.parse(read('tools/models/specs.json'));
const scripts = list('tools/models/models').filter((f) => f.endsWith('.py')).map((f) => f.slice(0, -3));
const glbs = list('public/models').filter((f) => f.endsWith('.glb'));
const names = manifest.map((m) => m.name);

test('manifest names are unique and files follow the naming rule', () => {
  assert.equal(new Set(names).size, names.length);
  for (const m of manifest) {
    assert.equal(m.file, `${m.name}.glb`, m.name);
    if (m.lod) assert.equal(m.lod, `${m.name}_lod.glb`, m.name);
  }
});

test('every manifest model has a script and every script is in the manifest', () => {
  assert.deepEqual([...names].sort(), [...scripts].sort());
});

test('built .glb files on disk are exactly the ones the manifest references', () => {
  const referenced = manifest.flatMap((m) => (m.lod ? [m.file, m.lod] : [m.file]));
  assert.deepEqual([...glbs].sort(), referenced.sort());
});

test('every built model has a spec; spec-only entries are the queued models', () => {
  for (const name of names) assert.ok(specs[name], `${name} has no spec`);
  for (const name of Object.keys(specs)) {
    if (!names.includes(name)) {
      assert.ok(!scripts.includes(name), `${name} has a script but is not built`);
      assert.ok(!glbs.includes(`${name}.glb`), `${name} has a .glb but is not in the manifest`);
    }
  }
});

test('triangle and LOD budgets from specs.json are respected', () => {
  for (const m of manifest) {
    const s = specs[m.name];
    assert.ok(m.triangles > 0 && m.triangles <= s.max_tris, `${m.name}: ${m.triangles}/${s.max_tris} tris`);
    assert.equal(Boolean(m.lod), Boolean(s.lod), `${m.name}: LOD presence disagrees with spec`);
    if (s.lod) assert.ok(m.lod_triangles > 0 && m.lod_triangles <= s.lod, `${m.name}: LOD ${m.lod_triangles}/${s.lod}`);
  }
});

test('kind and node sets match the spec', () => {
  for (const m of manifest) {
    const s = specs[m.name];
    assert.equal(m.kind, s.kind, m.name);
    assert.deepEqual([...m.nodes].sort(), [...s.nodes].sort(), m.name);
    assert.equal(new Set(m.nodes).size, m.nodes.length, `${m.name}: duplicate nodes`);
  }
});

test('built sizes are positive and within the checker slack of the spec', () => {
  // Manifest size is [width, height, length]; the model checker allows
  // 6% + 2 cm over the spec size on each axis.
  for (const m of manifest) {
    const s = specs[m.name].size;
    const want = [s.width, s.height, s.length];
    assert.equal(m.size.length, 3, m.name);
    m.size.forEach((got, i) => {
      assert.ok(got > 0, `${m.name}: non-positive size`);
      assert.ok(got <= want[i] * 1.06 + 0.02, `${m.name}: axis ${i} ${got} over spec ${want[i]}`);
    });
  }
});

test('specs are sane: positive budgets and sizes, a body node, mats within only', () => {
  for (const [name, s] of Object.entries(specs)) {
    assert.ok(s.max_tris > 0, name);
    assert.ok(s.size.length > 0 && s.size.width > 0 && s.size.height > 0, name);
    assert.ok(s.nodes.includes('body'), `${name}: no body node`);
    if (s.mats && s.only) for (const mat of s.mats) assert.ok(s.only.includes(mat), `${name}: ${mat} not in only`);
    if (s.max_mats) assert.ok(s.max_mats > 0, name);
  }
});

test('gen_specs.py defines each spec exactly once and covers specs.json', () => {
  // A duplicated key in the dict literal silently shadows the earlier
  // definition (fountain/watertower were defined twice); guard against it.
  const keys = [...read('tools/models/gen_specs.py').matchAll(/'(\w+)': \{/g)].map((m) => m[1]);
  assert.deepEqual(keys.filter((k, i) => keys.indexOf(k) !== i), [], 'duplicate spec definitions');
  assert.deepEqual([...keys].sort(), Object.keys(specs).sort());
});
