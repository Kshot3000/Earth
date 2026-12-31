import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The baked cities under public/data are data, not code: nothing type-checks
// them, and a bad re-bake would only show up as a broken tile in the game.
// These tests pin the format docs/TILES.md describes, across every tile.

const DATA = fileURLToPath(new URL('../public/data/', import.meta.url));
const index = JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8'));
const AREA_ORDER = ['residential', 'commercial', 'industrial', 'farm', 'meadow', 'park', 'grass', 'golf', 'wood', 'wetland', 'dirt', 'sand', 'track', 'pitch', 'playground', 'plaza', 'water', 'rock', 'runway', 'parking', 'pier'];

function tileFiles(id, z) {
  const dir = path.join(DATA, id, String(z)), out = [];
  if (!fs.existsSync(dir)) return out;
  for (const x of fs.readdirSync(dir)) for (const f of fs.readdirSync(path.join(dir, x))) out.push(`${x}/${f}`);
  return out.sort();
}
const lonOf = (x, z) => (x / 2 ** z) * 360 - 180;

test('the city index is self-consistent', () => {
  assert.ok(Array.isArray(index.cities) && index.cities.length > 0);
  const ids = new Set();
  for (const c of index.cities) {
    assert.ok(!ids.has(c.id), `duplicate city ${c.id}`); ids.add(c.id);
    assert.ok(typeof c.name === 'string' && c.name.length > 0, c.id);
    const [x0, y0, x1, y1] = c.tiles;
    assert.ok([x0, y0, x1, y1].every(Number.isInteger) && x0 <= x1 && y0 <= y1, `${c.id} tile rect`);
    const [w, s, e, n] = c.bbox;
    assert.ok(w < e && s < n, `${c.id} bbox`);
    // The bbox longitude edges are the tile rectangle's edges.
    assert.ok(Math.abs(w - lonOf(x0, 14)) < 1e-4, `${c.id} west edge ${w}`);
    assert.ok(Math.abs(e - lonOf(x1 + 1, 14)) < 1e-4, `${c.id} east edge ${e}`);
    assert.ok(c.spawn[0] >= w && c.spawn[0] <= e && c.spawn[1] >= s && c.spawn[1] <= n, `${c.id} spawn inside bbox`);
    assert.ok(Number.isFinite(c.waterLevel), `${c.id} waterLevel`);
    for (const r of c.runways) {
      assert.ok(r.length === 4 && r.every(Number.isFinite), `${c.id} runway shape`);
      assert.ok(r[0] !== r[2] || r[1] !== r[3], `${c.id} runway has length`);
    }
  }
  // Neighbouring cities touch without overlapping (docs/TILES.md).
  for (let i = 0; i < index.cities.length; i++) for (let j = i + 1; j < index.cities.length; j++) {
    const a = index.cities[i].bbox, b = index.cities[j].bbox;
    const overlapX = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
    const overlapY = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
    assert.ok(overlapX <= 1e-9 || overlapY <= 1e-9, `${index.cities[i].id} overlaps ${index.cities[j].id}`);
  }
});

test('every indexed tile is on disk, and nothing else is', () => {
  for (const c of index.cities) {
    const [x0, y0, x1, y1] = c.tiles, want14 = [], want12 = new Set();
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { want14.push(`${x}/${y}.json`); want12.add(`${Math.floor(x / 4)}/${Math.floor(y / 4)}.json`); }
    assert.deepEqual(tileFiles(c.id, 14), want14.sort(), `${c.id} detail tiles`);
    assert.deepEqual(tileFiles(c.id, 12), [...want12].sort(), `${c.id} distance tiles cover the detail rect`);
    assert.deepEqual(fs.readdirSync(path.join(DATA, c.id)).sort(), ['12', '14'], `${c.id} zoom dirs`);
  }
  // No city directory the index does not know about.
  const onDisk = [];
  const walk = (dir, rel) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { if (e.isDirectory()) { if (e.name === '12' || e.name === '14') onDisk.push(rel); else walk(path.join(dir, e.name), rel ? `${rel}/${e.name}` : e.name); } } };
  walk(DATA, '');
  assert.deepEqual([...new Set(onDisk)].sort(), index.cities.map((c) => c.id).sort(), 'city dirs match the index');
});

function checkRing(ring, where, minPoints) {
  assert.ok(Array.isArray(ring) && ring.length >= minPoints * 2 && ring.length % 2 === 0, `${where}: ring shape`);
  let x = 0, y = 0;
  for (let i = 0; i < ring.length; i += 2) {
    assert.ok(Number.isInteger(ring[i]) && Number.isInteger(ring[i + 1]), `${where}: integer steps`);
    x += ring[i]; y += ring[i + 1];
    // Shapes may spill past the tile edge, but a delta slip would land far away.
    assert.ok(x >= -8192 && x <= 24576 && y >= -8192 && y <= 24576, `${where}: point ${x},${y} far outside the tile`);
  }
}

test('every baked tile matches the documented schema', () => {
  let tiles = 0;
  for (const c of index.cities) for (const z of [14, 12]) for (const rel of tileFiles(c.id, z)) {
    const where = `${c.id}/${z}/${rel}`, t = JSON.parse(fs.readFileSync(path.join(DATA, c.id, String(z), rel), 'utf8'));
    tiles++;
    assert.equal(t.v, 1, where);
    assert.deepEqual(Object.keys(t).sort(), z === 12 ? ['a', 'v'] : ['a', 'b', 'n', 'o', 'p', 'r', 't', 'v'], `${where} keys`);
    const names = t.n || [];
    assert.ok(names.every((s) => typeof s === 'string' && s.length > 0), `${where} street names`);
    assert.equal(new Set(names).size, names.length, `${where} duplicate street names`);
    for (const [kind, height, base, ring] of t.b || []) {
      assert.ok(typeof kind === 'string' && kind.length > 0, `${where} building kind`);
      assert.ok(Number.isInteger(height) && height >= 0 && height <= 2000, `${where} building height ${height} dm`);
      assert.ok(Number.isInteger(base) && base >= 0 && base <= 2000, `${where} building base ${base} dm`);
      checkRing(ring, `${where} building`, 3);
    }
    for (const [kind, name, oneway, limit, level, line] of t.r || []) {
      assert.ok(typeof kind === 'string' && kind.length > 0, `${where} road kind`);
      assert.ok(name === -1 || (Number.isInteger(name) && name >= 0 && name < names.length), `${where} road name index ${name}`);
      assert.ok(oneway === -1 || oneway === 0 || oneway === 1, `${where} one-way ${oneway}`);
      assert.ok(Number.isInteger(limit) && limit >= 0 && limit <= 130, `${where} speed limit ${limit}`);
      assert.ok(Number.isInteger(level) && level >= 0 && level <= 5, `${where} bridge level ${level}`);
      checkRing(line, `${where} road`, 2);
    }
    let lastArea = -1;
    for (const row of t.a || []) {
      const order = AREA_ORDER.indexOf(row[0]);
      assert.ok(order >= 0, `${where} unknown area kind ${row[0]}`);
      assert.ok(order >= lastArea, `${where} areas out of drawing order at ${row[0]}`); lastArea = order;
      assert.ok(row.length >= 2, `${where} area has an outer ring`);
      for (const ring of row.slice(1)) checkRing(ring, `${where} area ${row[0]}`, 3);
    }
    const trees = t.t || [];
    assert.ok(trees.length % 2 === 0 && trees.every((v) => Number.isInteger(v) && v >= 0 && v <= 16384), `${where} trees`);
    for (const [kind, x, y] of t.o || []) {
      assert.ok(typeof kind === 'string' && kind.length > 0, `${where} object kind`);
      assert.ok(x >= 0 && x <= 16384 && y >= 0 && y <= 16384, `${where} object at ${x},${y}`);
    }
    for (const [name, category, x, y] of t.p || []) {
      assert.ok(typeof name === 'string' && name.length > 0 && typeof category === 'string', `${where} place`);
      assert.ok(x >= 0 && x <= 16384 && y >= 0 && y <= 16384, `${where} place ${name} at ${x},${y}`);
    }
  }
  assert.ok(tiles > 0);
});
