#!/usr/bin/env node
// Bakes a city into files Unreal can import, using the same map code as the browser game.
//   node tools/unreal/export.mjs --city us/wi/kenosha --radius 1 --out build/unreal
//   --city us/wi/kenosha,us/wi/racine joins cities that touch. --radius all takes every tile of them. --px is the size of the ground pictures downtown and along the lake, --px-far elsewhere.
// Each tile gets <x>_<y>.glb (metres, y up), <x>_<y>_ground.png (colour) and _kind.png (0 water, 128 natural, 255 paved),
// and <x>_<y>.json with everything that is placed, already in Unreal's units: centimetres, X east, Y south, Z up, yaw in degrees.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Frame, lonLatToTile } from '../../src/geo.js';
import { beyond } from './beyond.mjs';
import { boulders } from './shore.mjs';
import { animals } from './animals.mjs';
import { borderMarks, borderPaint, onNeighbour, roadsAround } from './borders.mjs';
import { extras } from './extras.mjs';
import { landmarks } from './landmarks.mjs';
import { readPng, writePng } from './png.mjs';
import { glb } from './glb.mjs';
import { drape } from './drape.mjs';
import { farMeshes } from './far.mjs';
import { N, sampler } from '../../src/worker/dem.js';
import { gltfToUnrealCm, headingToYaw, manifestSizeCm, modelScale, round1, toUnrealCm } from './units.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export function normals(pos, idx) {
  const n = new Float32Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], u = [0, 1, 2].map((i) => pos[b + i] - pos[a + i]), v = [0, 1, 2].map((i) => pos[c + i] - pos[a + i]), f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const o of [a, b, c]) for (let i = 0; i < 3; i++) n[o + i] += f[i]; }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]); if (l) { n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; } else n[i + 1] = 1; } return n;
}
const pick = (a, n, from, to) => { const m = a.length / n, d = new Float32Array(m * (to - from)); for (let i = 0; i < m; i++) for (let k = from; k < to; k++) d[i * (to - from) + k - from] = a[i * n + k]; return d; };
/** Walls keep what the window shader needs: UV0 metres along and up, UV1 kind and seed, UV2 the other two values, and the colour. */
export const solid = (name, material, m) => { const nor = new Float32Array(m.nor.length); for (let i = 0; i < nor.length; i += 3) { const l = Math.hypot(m.nor[i], m.nor[i + 1], m.nor[i + 2]) || 1; for (let k = 0; k < 3; k++) nor[i + k] = m.nor[i + k] / l; } const c = new Uint8Array((m.col.length / 3) * 4).fill(255); for (let i = 0, j = 0; i < m.col.length; i += 3, j += 4) { c[j] = m.col[i]; c[j + 1] = m.col[i + 1]; c[j + 2] = m.col[i + 2]; } return { name, material, pos: m.pos, nor, uvs: [m.uv, pick(m.info, 4, 0, 2), pick(m.info, 4, 2, 4)], col: c, idx: m.idx }; };

/** Flat triangles drawn from above. Four samples a pixel, so lane lines stay clean. A layer with a `band` only draws that many metres along the border. */
export function rasterize(layers, S, px) {
  const W = px * 2, rgb = new Uint8Array(W * W * 3), kind = new Uint8Array(W * W), k = W / S;
  for (const { pos, col, idx, band } of layers) for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]], x = [a, b, c].map((i) => pos[i * 2] * k), z = [a, b, c].map((i) => pos[i * 2 + 1] * k), q = a * 4;
    const y0 = Math.max(0, Math.ceil(Math.min(...z) - 0.5)), y1 = Math.min(W - 1, Math.floor(Math.max(...z) - 0.5));
    for (let y = y0; y <= y1; y++) {
      let lo = Infinity, hi = -Infinity; const v = y + 0.5, wide = band * k, middle = band && v > wide && v < W - wide;
      for (let e = 0; e < 3; e++) { const f = (e + 1) % 3; if ((z[e] <= v) === (z[f] <= v)) continue; const m = x[e] + ((v - z[e]) * (x[f] - x[e])) / (z[f] - z[e]); lo = Math.min(lo, m); hi = Math.max(hi, m); }
      for (let i = Math.max(0, Math.ceil(lo - 0.5)), n = Math.min(W - 1, Math.ceil(hi - 0.5) - 1); i <= n; i++) { if (middle && i + 0.5 > wide && i + 0.5 < W - wide) continue; const o = y * W + i; rgb[o * 3] = col[q]; rgb[o * 3 + 1] = col[q + 1]; rgb[o * 3 + 2] = col[q + 2]; kind[o] = col[q + 3]; }
    }
  }
  const half = (src, ch) => { const d = new Uint8Array(px * px * ch); for (let y = 0; y < px; y++) for (let i = 0; i < px; i++) for (let c = 0; c < ch; c++) { const o = (y * 2 * W + i * 2) * ch + c; d[(y * px + i) * ch + c] = (src[o] + src[o + ch] + src[o + W * ch] + src[o + (W + 1) * ch] + 2) >> 2; } return d; };
  return [half(rgb, 3), half(kind, 1)];
}

/** GlTF meshes for one built tile, still in metres. */
export function meshesFromTile(t, S) {
  const uv = new Float32Array((t.terrain.pos.length / 3) * 2); for (let i = 0; i < uv.length / 2; i++) { uv[i * 2] = t.terrain.pos[i * 3] / S; uv[i * 2 + 1] = t.terrain.pos[i * 3 + 2] / S; }
  const meshes = [{ name: 'terrain', material: 'M_Ground', pos: t.terrain.pos, nor: normals(t.terrain.pos, t.terrain.idx), uvs: [uv], idx: t.terrain.idx }];
  if (t.water.idx.length) meshes.push({ name: 'water', material: 'M_Water', pos: t.water.pos, nor: normals(t.water.pos, t.water.idx), idx: t.water.idx });
  if (t.water.bankIdx.length) meshes.push({ name: 'bank', material: 'M_Bank', pos: t.water.bank, nor: normals(t.water.bank, t.water.bankIdx), idx: t.water.bankIdx });
  t.buildings.forEach((b, i) => { if (b.idx.length) meshes.push(solid(`buildings_${i}`, 'M_Facade', b)); }); if (t.decks.idx.length) meshes.push(solid('decks', 'M_Facade', t.decks));
  if (t.marks?.idx.length && t.grid) { const marks = drape(t.marks, t.grid, S, N); if (marks.idx.length) meshes.push(solid('marks', 'M_Facade', marks)); }
  return meshes;
}

/** Placements for one built tile, already in Unreal's centimetres and yaw. */
export function placementFromTile(t, x, y, ox, oz, S) {
  const P = (px, py, pz) => toUnrealCm(px, py, pz, ox, oz), rows = (a, n, f) => { const l = []; for (let i = 0; i < a.length; i += n) l.push(f(a.subarray(i, i + n))); return l; };
  const line = (p) => { const l = []; for (let i = 0; i < p.length; i += 2) l.push(P(p[i], 0, p[i + 1]).slice(0, 2)); return l; };
  return {
    tile: [x, y], origin: P(0, 0, 0), size: round1(S * 100),
    models: t.models.map((m) => ({ name: m.name, at: P(m.x, m.y, m.z), yaw: headingToYaw(m.h), scale: modelScale(m.s, m.mirror), seed: m.seed ?? 0 })),
    trees: rows(t.trees, 5, (a) => ({ at: P(a[0], a[1], a[2]), scale: +a[3].toFixed(3), kind: a[4] })), lamps: rows(t.lamps, 5, (a) => ({ at: P(a[0], a[1], a[2]), yaw: headingToYaw(a[3]), tall: !!a[4] })),
    signals: rows(t.signals, 7, (a) => ({ at: P(a[0], a[1], a[2]), yaw: headingToYaw(a[3]), node: a[4], axis: a[5], arm: round1(a[6] * 100) })), stops: rows(t.stops, 4, (a) => ({ at: P(a[0], a[1], a[2]), yaw: headingToYaw(a[3]) })),
    parked: rows(t.cars, 5, (a) => ({ at: P(a[0], a[1], a[2]), yaw: headingToYaw(a[3]), pick: +a[4].toFixed(4) })), objects: t.misc.map((m) => ({ kind: m.kind === 'sailboat' ? ['motorboat', 'motorboat', 'cabin_cruiser', 'sailboat', 'sailboat'][Math.abs(Math.round(m.x * 7 + m.z * 13)) % 5] : m.kind, at: P(m.x, m.y, m.z), yaw: m.a ? headingToYaw(Math.atan2(m.a[0], m.a[1])) : 0 })),
    animals: [],   // main() fills this: it needs the ground and the lake level
    signs: t.signs.map((s) => ({ text: s.t, at: P(s.x, s.y, s.z), yaw: headingToYaw(Math.atan2(s.nx, s.nz)), width: round1(s.w * 100) })),
    roads: t.edges.map((e) => ({ class: e.cls, name: e.name, width: round1(e.w * 100), oneway: e.one, kmh: e.speed, level: e.level, walk: e.walk, from: e.a, to: e.b, control: e.ctl, back: e.back.map((v) => round1(v * 100)), nodes: e.ids, line: line(e.pts) })),
  };
}

/** Size and part pivots of one manifest model, in Unreal centimetres. */
export function partsFromGlb(model, buffer) {
  const jsonLen = buffer.readUInt32LE(12), doc = JSON.parse(buffer.subarray(20, 20 + jsonLen).toString('utf8')), nodes = {};
  const walk = (i, at) => { const n = doc.nodes[i], [x, y, z] = n.translation || [0, 0, 0], w = [at[0] + x, at[1] + y, at[2] + z]; if (n.name) nodes[n.name] = gltfToUnrealCm(w[0], w[1], w[2]); for (const c of n.children || []) walk(c, w); };
  for (const i of doc.scenes[doc.scene || 0].nodes) walk(i, [0, 0, 0]);
  return { size: manifestSizeCm(model.size), nodes };
}

/** Removes bake files from an earlier bake that this one did not write (a smaller radius, a tile
 * turned to open lake, leaves gone), so the importer cannot pick them up by existence. Only the
 * top level: tex/, trees/ and sounds/ beside the bake are not this script's to delete. */
export function pruneBake(out, written) {
  for (const name of fs.readdirSync(out)) {
    if (written.has(name)) continue;
    if (/^\d+_\d+(_far|_leaves|_ground|_kind)?\.(glb|png|json)$/.test(name) || ['beyond.glb', 'city.json', 'parts.json'].includes(name)) fs.rmSync(path.join(out, name));
  }
}

async function main() {
  // the height reader was written for a browser worker; give it the two things it needs
  globalThis.createImageBitmap = async (blob) => readPng(Buffer.from(await blob.arrayBuffer()));
  globalThis.OffscreenCanvas = class { getContext() { let img; return { drawImage: (b) => { img = b; }, getImageData: () => img }; } };
  const { heights } = await import('../../src/worker/dem.js'), { fromBaked } = await import('../../src/worker/source.js'), { buildTile } = await import('../../src/worker/tile.js');
  const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
  const out = path.resolve(arg('out', 'build/unreal')), R = arg('radius', '1'), PX = +arg('px', 4096), FAR = Math.min(PX, +arg('px-far', 4096));
  const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p))), index = fs.readdirSync(path.join(root, 'public/data')).find((f) => f.endsWith('.json'));
  // Several cities make one map; the first one gives the start point. Together they may have any shape: the land beyond fills the gaps.
  const cities = arg('city', 'us/wi/kenosha').split(',').map((id) => read(`public/data/${index}`).cities.find((c) => c.id === id)), [city] = cities; if (cities.includes(undefined)) throw new Error('unknown city');
  const sizes = Object.fromEntries(read('public/models/manifest.json').models.filter((m) => m.kind === 'building').map((m) => [m.name, m.size]));
  const [lon, lat] = city.spawn, frame = new Frame(lon, lat), S = frame.S, [cx, cy] = lonLatToTile(lon, lat).map(Math.floor);

  const [x0, y0, x1, y1] = R === 'all' ? [0, 1, 2, 3].map((i) => Math[i < 2 ? 'min' : 'max'](...cities.map((c) => c.tiles[i]))) : [cx - +R, cy - +R, cx + +R, cy + +R];
  const downtown = cities.map((c) => lonLatToTile(...c.spawn).map(Math.floor));
  fs.mkdirSync(out, { recursive: true }); const written = new Set(), write = (name, data) => { written.add(name); fs.writeFileSync(path.join(out, name), data); }; const tiles = [], lake = [], pixels = {}, count = {}, grounds = {};
  const fileOf = (x, y) => cities.map((c) => path.join(root, `public/data/${c.id}/14/${x}/${y}.json`)).find((f) => fs.existsSync(f)), mapOf = (x, y) => { const f = fileOf(x, y); return f ? fromBaked(JSON.parse(fs.readFileSync(f)), S) : null; };
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const file = fileOf(x, y); if (!file) continue;
    const grid = await heights(14, x, y); if (!grid.some((v) => v)) throw new Error(`no heights for ${x}/${y}: is the network up?`);
    const build = (models, marks) => buildTile(fromBaked(JSON.parse(fs.readFileSync(file)), S), grid.slice(), S, x, y, { waterLevel: city.waterLevel, lat, models, marks }), t = build(sizes, true), id = `${x}_${y}`;
    if (R !== 'all' || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => !fileOf(x + u, y + v))) grounds[id] = sampler(t.grid, S);
    const around = roadsAround((dx, dy) => mapOf(x + dx, y + dy), S); t.marks = borderMarks(around, t.marks, S);
    const [ox, oz] = frame.tileOrigin(x, y), meshes = meshesFromTile(t, S), data = placementFromTile(t, x, y, ox, oz, S);
    const map = mapOf(x, y), stand = sampler(t.grid, S), rocks = map.areas.filter((a) => a.kind === 'rock').map((a) => a.rings[0]);
    // What stands on a street of the tile next door goes; the map cut that street at the border.
    const blocked = onNeighbour(around, S), off = (q) => !blocked(q.at[0] / 100 - ox, q.at[1] / 100 - oz);
    for (const k of ['trees', 'lamps', 'parked', 'objects']) { const n = data[k].length; data[k] = data[k].filter(off); count.cleared = (count.cleared || 0) + n - data[k].length; }
    data.objects.push(...boulders(rocks, t.waters, stand, S, x * 31 + y).map((b) => ({ kind: b.kind, at: toUnrealCm(b.x, b.y, b.z, ox, oz), yaw: headingToYaw(b.a), scale: b.scale })));
    data.objects.push(...extras(map, t.models, S, x * 31 + y).map((o) => ({ kind: o.kind, at: toUnrealCm(o.x, stand(o.x, o.z), o.z, ox, oz), yaw: headingToYaw(o.a) })).filter(off));
    data.animals = animals(map, t, S, x * 31 + y, city.waterLevel).map((h) => ({ kind: h.kind, at: toUnrealCm(h.x, h.level ?? stand(h.x, h.z), h.z, ox, oz), r: round1(h.r * 100), n: h.n }));
    for (const m of landmarks(x, y, S)) {
      data.objects.push({ kind: m.name, at: toUnrealCm(m.x, stand(m.x, m.z), m.z, ox, oz), yaw: headingToYaw(m.a) });
      const c = toUnrealCm(m.x, 0, m.z, ox, oz); data.trees = data.trees.filter((q) => Math.hypot(q.at[0] - c[0], q.at[1] - c[1]) > m.clear * 100);
    }
    write(`${id}.glb`, glb(meshes));
    // A small picture first tells how much of the tile is water.
    const rough = rasterize([t.areas, t.pave], S, 256)[1], wet = rough.reduce((n, v) => n + (v === 0), 0) / rough.length, shore = wet > 0.02 && t.waters.some((w) => w.level === city.waterLevel);
    if (wet === 1) lake.push(id);
    else {
      const { far, leaves } = farMeshes(t, build({}, false), S, { normals, solid });
      write(`${id}_far.glb`, glb(far)); if (leaves.length) write(`${id}_leaves.glb`, glb(leaves));
      count.far = (count.far || 0) + far.concat(leaves).reduce((n, m) => n + m.idx.length / 3, 0);
    }
    const px = pixels[id] = wet === 1 ? Math.min(512, FAR) : shore || downtown.some(([u, v]) => Math.max(Math.abs(x - u), Math.abs(y - v)) <= 1) ? PX : FAR;
    const [rgb, kind] = rasterize([t.areas, t.pave, borderPaint(around)], S, px); write(`${id}_ground.png`, writePng(px, px, rgb, 3)); write(`${id}_kind.png`, writePng(px, px, kind, 1));
    write(`${id}.json`, JSON.stringify(data)); tiles.push(id);
    for (const k of Object.keys(data)) if (Array.isArray(data[k]) && !['tile', 'origin'].includes(k)) count[k] = (count[k] || 0) + data[k].length; console.log(id, meshes.reduce((n, m) => n + m.idx.length / 3, 0), 'triangles');
  }
  if (!tiles.length) throw new Error('no baked tiles here');
  // One mesh for everything outside the map, however big the map is.
  const [bx, bz] = frame.tileOrigin(x0, y0), cells = tiles.map((id) => id.split('_').map(Number)).map(([x, y]) => [x - x0, y - y0]);
  // A place on a border lies on two tiles or more, and one of them can be missing.
  const edge = (x, z) => { const u = (x - bx) / S, v = (z - bz) / S; for (const i of new Set([Math.floor(u + 1e-6), Math.floor(u - 1e-6)])) for (const j of new Set([Math.floor(v + 1e-6), Math.floor(v - 1e-6)])) { const g = grounds[`${x0 + i}_${y0 + j}`]; if (g) return g(x - bx - i * S, z - bz - j * S); } return null; };
  const out60 = beyond([bx, bz], cells, edge, city.waterLevel, S), sheet = (name, material, m) => ({ name, material, ...m, nor: normals(m.pos, m.idx) });
  write('beyond.glb', glb([sheet('land', 'M_Land', out60.land), ...(out60.water.idx.length ? [sheet('lake', 'M_Water', out60.water)] : [])])); count.beyond = (out60.land.idx.length + out60.water.idx.length) / 3;
  const parts = {}; for (const m of read('public/models/manifest.json').models) {
    if (!/vehicle|aircraft|person|animal/.test(m.kind)) continue;
    parts[m.name] = partsFromGlb(m, fs.readFileSync(path.join(root, 'public/models', m.file)));
  }
  write('parts.json', JSON.stringify(parts));
  const spawnH = await (async () => { const [ox, oz] = frame.tileOrigin(cx, cy); return sampler(await heights(14, cx, cy), S)(-ox, -oz); })();
  write('city.json', JSON.stringify({ city: cities.map((c) => c.name).join(' and '), lon, lat, tiles, lake, tileSize: round1(S * 100), waterLevel: city.waterLevel * 100, spawn: [0, 0, round1(spawnH * 100)], groundPixels: PX, pixels, far: true }, null, 1)); pruneBake(out, written); console.log(count);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
