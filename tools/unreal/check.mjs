#!/usr/bin/env node
// Checks a bake from tools/unreal/export.mjs against the units the Windows game reads.
//   node tools/unreal/check.mjs build/unreal
// city.json and the tile JSON are centimetres, X east, Y south, Z up.
// GlTF meshes stay in metres, x east, y up, z south, until import turns them.
// Road `control`, `nodes` and `back` are pairs, one value for each end. AEarthCity and AEarthStreets read them that way.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const TILE_CM = [80_000, 400_000]; // one z14 tile, from the equator to about 60 degrees
const PLACEMENT = ['models', 'trees', 'lamps', 'signals', 'stops', 'parked', 'objects', 'signs', 'animals'];

const num = (v) => typeof v === 'number' && Number.isFinite(v);
const pair = (v) => Array.isArray(v) && v.length === 2 && v.every(num);
const vec = (v, n) => Array.isArray(v) && v.length === n && v.every(num);

export function pngHeader(buf) {
  if (!buf || buf.length < 26 || buf[0] !== 137 || buf.toString('latin1', 1, 4) !== 'PNG') return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), depth: buf[24], color: buf[25] };
}

export function glbDocument(buf) {
  if (!buf || buf.length < 28 || buf.toString('latin1', 0, 4) !== 'glTF') throw new Error('not a glb');
  if (buf.readUInt32LE(4) !== 2) throw new Error('glb is not version 2');
  const len = buf.readUInt32LE(12);
  if (buf.toString('latin1', 16, 20) !== 'JSON') throw new Error('glb JSON chunk is missing');
  if (20 + len > buf.length) throw new Error('glb JSON chunk is short');
  return JSON.parse(buf.subarray(20, 20 + len).toString('utf8'));
}

function push(out, ok, msg) { if (!ok) out.push(msg); }

export function checkCity(city) {
  const out = [];
  push(out, city && typeof city.city === 'string' && city.city.length > 0, 'city.json: city name is missing');
  push(out, num(city?.lon) && num(city?.lat), 'city.json: lon and lat must be numbers');
  push(out, Array.isArray(city?.tiles) && city.tiles.length > 0 && city.tiles.every((id) => /^\d+_\d+$/.test(id)), 'city.json: tiles must be a list of x_y ids');
  push(out, num(city?.tileSize) && city.tileSize >= TILE_CM[0] && city.tileSize <= TILE_CM[1], `city.json: tileSize ${city?.tileSize} is not a z14 tile in centimetres (${TILE_CM[0]} to ${TILE_CM[1]})`);
  push(out, num(city?.waterLevel), 'city.json: waterLevel must be a number of centimetres');
  push(out, vec(city?.spawn, 3) && city.spawn[0] === 0 && city.spawn[1] === 0, 'city.json: spawn must be [0, 0, height in centimetres]');
  push(out, (city?.lake ?? []).every((id) => city.tiles?.includes(id)), 'city.json: lake names a tile that is not in tiles');
  push(out, Number.isInteger(city?.groundPixels) && city.groundPixels >= 16, 'city.json: groundPixels must be an integer of at least 16');
  return out;
}

export function checkParts(parts) {
  const out = [];
  push(out, parts && typeof parts === 'object' && !Array.isArray(parts), 'parts.json: expected an object of models');
  if (!parts || typeof parts !== 'object') return out;
  for (const [name, info] of Object.entries(parts)) {
    const where = `parts.json ${name}`;
    push(out, vec(info?.size, 3) && info.size.every((v) => v > 5 && v < 20_000), `${where}: size must be centimetres [across, along, up], each between 5 and 20000`);
    push(out, info?.nodes && typeof info.nodes === 'object', `${where}: nodes are missing`);
    for (const [node, at] of Object.entries(info?.nodes || {})) push(out, vec(at, 3), `${where}: node ${node} must be [X, Y, Z] centimetres`);
  }
  return out;
}

/** `expect` is the city record, used for the tile size and for messages. */
export function checkTile(tile, expect) {
  const out = [], id = `${tile?.tile?.[0]}_${tile?.tile?.[1]}`;
  const size = expect?.tileSize;
  push(out, vec(tile?.tile, 2) && tile.tile.every(Number.isInteger), `${id}: tile must be [x, y]`);
  push(out, vec(tile?.origin, 3) && tile.origin[2] === 0, `${id}: origin must be centimetres with Z 0`);
  push(out, num(tile?.size) && num(size) && Math.abs(tile.size - size) < 0.05, `${id}: size ${tile?.size} does not match city tileSize ${size}`);
  const origin = tile?.origin || [0, 0, 0], margin = 20_000; // big buildings and their signs reach over the edge
  const inside = (at, what) => {
    push(out, vec(at, 3), `${id}: ${what} at must be [X, Y, Z] centimetres`);
    if (!vec(at, 3) || !num(size)) return;
    push(out, at[0] >= origin[0] - margin && at[0] <= origin[0] + size + margin && at[1] >= origin[1] - margin && at[1] <= origin[1] + size + margin, `${id}: ${what} at ${at[0]},${at[1]} sits outside the tile`);
  };
  for (const key of PLACEMENT) {
    push(out, Array.isArray(tile?.[key]), `${id}: ${key} must be a list`);
    for (const [i, row] of (tile?.[key] || []).entries()) {
      inside(row?.at, `${key}[${i}]`);
      if ('yaw' in (row || {})) push(out, num(row.yaw) && row.yaw >= -180 && row.yaw <= 180, `${id}: ${key}[${i}] yaw ${row?.yaw} is outside -180 to 180`);
    }
  }
  for (const [i, m] of (tile?.models || []).entries()) {
    push(out, typeof m.name === 'string' && m.name.length > 0, `${id}: models[${i}] has no name`);
    push(out, vec(m.scale, 3) && m.scale[1] > 0 && m.scale[2] > 0 && m.scale.every((v) => Math.abs(v) <= 20), `${id}: models[${i}] scale must be Unreal X, Y, Z, with Y and Z positive`);
    push(out, num(m.seed), `${id}: models[${i}] seed must be a number`);
  }
  for (const [i, t] of (tile?.trees || []).entries()) {
    push(out, Number.isInteger(t.kind) && t.kind >= 0 && t.kind <= 4, `${id}: trees[${i}] kind ${t?.kind} is not 0 to 4`);
    push(out, num(t.scale) && t.scale > 0 && t.scale < 5, `${id}: trees[${i}] scale is not a tree size`);
  }
  for (const [i, s] of (tile?.signals || []).entries()) {
    push(out, num(s.node) && num(s.axis) && (s.axis === 0 || s.axis === 1), `${id}: signals[${i}] axis must be 0 or 1`);
    push(out, num(s.arm) && s.arm >= 0 && s.arm <= 5000, `${id}: signals[${i}] arm must be centimetres`);
  }
  for (const [i, p] of (tile?.parked || []).entries()) push(out, num(p.pick) && p.pick >= 0 && p.pick <= 1, `${id}: parked[${i}] pick must be from 0 to 1`);
  for (const [i, o] of (tile?.objects || []).entries()) push(out, typeof o.kind === 'string' && o.kind.length > 0, `${id}: objects[${i}] has no kind`);
  for (const [i, h] of (tile?.animals || []).entries()) push(out, typeof h.kind === 'string' && h.kind.length > 0 && num(h.r) && h.r > 100 && h.r < 20_000 && Number.isInteger(h.n) && h.n > 0 && h.n < 40, `${id}: animals[${i}] needs a kind, r in centimetres and a number n`);
  push(out, Array.isArray(tile?.roads), `${id}: roads must be a list`);
  for (const [i, r] of (tile?.roads || []).entries()) {
    const w = `${id}: roads[${i}]`;
    push(out, typeof r.class === 'string', `${w} has no class`);
    push(out, typeof r.from === 'string' && typeof r.to === 'string', `${w} from and to must be junction ids`);
    push(out, num(r.width) && r.width >= 100 && r.width <= 8000, `${w} width ${r.width} is not centimetres`);
    push(out, r.oneway === -1 || r.oneway === 0 || r.oneway === 1, `${w} oneway must be -1, 0 or 1`);
    push(out, pair(r.control) && r.control.every((v) => v === 0 || v === 1 || v === 2), `${w} control must be a pair of 0 none, 1 signal, 2 stop`);
    push(out, pair(r.nodes) && r.nodes.every((v) => Number.isInteger(v)), `${w} nodes must be a pair of junction numbers`);
    push(out, pair(r.back) && r.back.every((v) => v >= 0 && v <= size), `${w} back must be a pair of centimetres`);
    push(out, typeof r.walk === 'boolean', `${w} walk must be true or false`);
    push(out, num(r.kmh) && r.kmh >= 0 && r.kmh <= 140, `${w} kmh is not a speed`);
    push(out, Number.isInteger(r.level) && r.level >= 0 && r.level < 8, `${w} level must be a small integer`);
    push(out, Array.isArray(r.line) && r.line.length >= 2, `${w} line needs two points`);
    for (const p of r.line || []) {
      push(out, vec(p, 2), `${w} line points are [X, Y] centimetres`);
      if (!vec(p, 2) || !num(size)) continue;
      push(out, p[0] >= origin[0] - margin && p[0] <= origin[0] + size + margin && p[1] >= origin[1] - margin && p[1] <= origin[1] + size + margin, `${w} line point ${p[0]},${p[1]} sits outside the tile`);
    }
  }
  return out;
}

export function checkGlb(buf, tileSizeCm) {
  const out = [];
  let doc;
  try { doc = glbDocument(buf); } catch (e) { return [`glb: ${e.message}`]; }
  const node = (doc.nodes || []).find((n) => n.name === 'terrain');
  push(out, !!node, 'glb: terrain mesh is missing');
  if (!node || !Number.isInteger(node.mesh)) return out;
  const prim = doc.meshes?.[node.mesh]?.primitives?.[0];
  const pos = doc.accessors?.[prim?.attributes?.POSITION];
  const idx = doc.accessors?.[prim?.indices];
  const mat = doc.materials?.[prim?.material];
  const metres = tileSizeCm / 100;
  push(out, pos?.type === 'VEC3' && vec(pos.min, 3) && vec(pos.max, 3), 'glb: terrain position bounds are missing');
  if (vec(pos?.max, 3)) {
    push(out, pos.max[0] > 100 && pos.max[2] > 100 && pos.max[0] <= metres + 2 && pos.max[2] <= metres + 2, `glb: terrain spans x ${pos.max[0]} z ${pos.max[2]}, expected metres across a ${metres.toFixed(0)} m tile`);
    push(out, pos.max.every((v) => v < 20_000) && pos.min.every((v) => v > -1000), 'glb: terrain positions look like centimetres; the file must stay in metres');
  }
  push(out, idx?.componentType === 5125, 'glb: terrain indices must be unsigned 32-bit');
  push(out, mat?.name === 'M_Ground', 'glb: terrain material must be M_Ground');
  const names = new Set((doc.nodes || []).map((n) => n.name));
  for (const name of names) push(out, name === 'terrain' || name === 'water' || name === 'bank' || name === 'decks' || name === 'marks' || name === 'buildings' || name === 'conifers' || /^buildings_\d+$/.test(name), `glb: unexpected mesh ${name}`);
  return out;
}

export function checkLeaves(buf, tileSizeCm) {
  const out = [];
  let doc;
  try { doc = glbDocument(buf); } catch (e) { return [`glb: ${e.message}`]; }
  const names = (doc.nodes || []).map((n) => n.name);
  push(out, names.length === 1 && names[0] === 'leaves', `glb: leaves mesh is missing (found ${names.join(', ') || 'none'})`);
  const node = (doc.nodes || []).find((n) => n.name === 'leaves');
  if (!node || !Number.isInteger(node.mesh)) return out;
  const prim = doc.meshes?.[node.mesh]?.primitives?.[0];
  const pos = doc.accessors?.[prim?.attributes?.POSITION];
  const idx = doc.accessors?.[prim?.indices];
  const mat = doc.materials?.[prim?.material];
  const metres = tileSizeCm / 100;
  push(out, pos?.type === 'VEC3' && vec(pos.min, 3) && vec(pos.max, 3), 'glb: leaves position bounds are missing');
  if (vec(pos?.min, 3) && vec(pos?.max, 3)) {
    // Crowns overhang the edge a little; centimetres would put them a hundred tiles away.
    push(out, pos.min[0] >= -30 && pos.min[2] >= -30 && pos.max[0] <= metres + 30 && pos.max[2] <= metres + 30, `glb: leaves span x ${pos.min[0]}..${pos.max[0]} z ${pos.min[2]}..${pos.max[2]}, expected metres inside a ${metres.toFixed(0)} m tile`);
    push(out, pos.max.every((v) => v < 20_000) && pos.min.every((v) => v > -1000), 'glb: leaves positions look like centimetres; the file must stay in metres');
  }
  push(out, idx?.componentType === 5125, 'glb: leaves indices must be unsigned 32-bit');
  push(out, mat?.name === 'M_Facade', 'glb: leaves material must be M_Facade');
  return out;
}

export function checkPictures(ground, kind, px) {
  const out = [], g = pngHeader(ground), k = pngHeader(kind);
  push(out, g && g.w === px && g.h === px && g.depth === 8 && g.color === 2, `ground.png: expected ${px}px RGB, got ${g ? `${g.w}px color ${g.color}` : 'nothing'}`);
  push(out, k && k.w === px && k.h === px && k.depth === 8 && k.color === 0, `kind.png: expected ${px}px greyscale, got ${k ? `${k.w}px color ${k.color}` : 'nothing'}`);
  return out;
}

export function checkExport(dir) {
  const out = [], read = (name) => {
    const file = path.join(dir, name);
    if (!fs.existsSync(file)) { out.push(`missing ${name}`); return null; }
    return fs.readFileSync(file);
  };
  if (!fs.existsSync(dir)) return [`no bake at ${dir}`];
  const cityBuf = read('city.json'), partsBuf = read('parts.json');
  if (!cityBuf || !partsBuf) return out;
  let city, parts;
  try { city = JSON.parse(cityBuf); } catch { return ['city.json is not JSON']; }
  try { parts = JSON.parse(partsBuf); } catch { return ['parts.json is not JSON']; }
  out.push(...checkCity(city), ...checkParts(parts));
  if (!Array.isArray(city.tiles)) return out.slice(0, 40);
  if (city.far) { const b = read('beyond.glb'); if (b) { try { const names = glbDocument(b).nodes.map((n) => n.name); push(out, names.includes('land'), 'beyond.glb: land is missing'); } catch (e) { out.push(`beyond.glb: ${e.message}`); } } }
  for (const id of city.tiles) {
    const tileBuf = read(`${id}.json`), glb = read(`${id}.glb`), ground = read(`${id}_ground.png`), kind = read(`${id}_kind.png`);
    if (tileBuf) {
      try { out.push(...checkTile(JSON.parse(tileBuf), city)); } catch { out.push(`${id}.json is not JSON`); }
    }
    if (glb && num(city.tileSize)) out.push(...checkGlb(glb, city.tileSize).map((m) => `${id} ${m}`));
    if (city.far && !city.lake?.includes(id)) { const far = read(`${id}_far.glb`); if (far && num(city.tileSize)) out.push(...checkGlb(far, city.tileSize).map((m) => `${id} far ${m}`)); }
    // Leaves are only written when a tile has broadleaf crowns, but make_assets.py imports the file whenever it is there.
    if (city.far && num(city.tileSize) && fs.existsSync(path.join(dir, `${id}_leaves.glb`))) out.push(...checkLeaves(fs.readFileSync(path.join(dir, `${id}_leaves.glb`)), city.tileSize).map((m) => `${id} leaves ${m}`));
    if (ground || kind) out.push(...checkPictures(ground, kind, city.pixels?.[id] ?? city.groundPixels).map((m) => `${id} ${m}`));
  }
  return out.length > 40 ? [...out.slice(0, 40), `... ${out.length - 40} more`] : out;
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isCli) {
  const errors = checkExport(path.resolve(process.argv[2] || 'build/unreal'));
  if (errors.length) { for (const e of errors) console.error(e); process.exit(1); }
  console.log('ok');
}
