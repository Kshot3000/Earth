// Builds everything one map tile needs: terrain, ground drawing, buildings, water, street furniture.
import earcut from 'earcut';
import { Q, rng, hash2 } from '../geo.js';
import { N, sampler } from './dem.js';
import { Paint, GROUND, buildNodes, drawRoads, pointAt, miter, lineLength } from './ground.js';
import { Mesh } from './mesh.js';
import { addBuilding, fitModel, foundation, inside, ringArea } from './buildings.js';

const OCC = 900; // occupancy grid, about 2 m a cell
export const TREE = { broad: 0, tall: 1, spruce: 2, pine: 3, palm: 4 };

/** Occupancy grid: 1 building, 2 pavement, 4 water. */
class Occupancy {
  constructor(S) { this.k = OCC / S; this.g = new Uint8Array(OCC * OCC); }
  poly(ring, bit) {
    const k = this.k, n = ring.length; let z0 = Infinity, z1 = -Infinity; for (let i = 1; i < n; i += 2) { z0 = Math.min(z0, ring[i]); z1 = Math.max(z1, ring[i]); }
    for (let j = Math.max(0, Math.floor(z0 * k)); j <= Math.min(OCC - 1, Math.floor(z1 * k)); j++) {
      const z = (j + 0.5) / k, xs = []; for (let i = 0, p = n - 2; i < n; p = i, i += 2) if (ring[i + 1] > z !== ring[p + 1] > z) xs.push(((ring[p] - ring[i]) * (z - ring[i + 1])) / (ring[p + 1] - ring[i + 1]) + ring[i]);
      xs.sort((a, b) => a - b); for (let q = 0; q + 1 < xs.length; q += 2) for (let i = Math.max(0, Math.floor(xs[q] * k)); i <= Math.min(OCC - 1, Math.floor(xs[q + 1] * k)); i++) this.g[j * OCC + i] |= bit;
    }
  }
  line(p, half, bit) { for (let i = 2; i < p.length; i += 2) { const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * half, nz = (dx / l) * half; this.poly([p[i - 2] + nx, p[i - 1] + nz, p[i] + nx, p[i + 1] + nz, p[i] - nx, p[i + 1] - nz, p[i - 2] - nx, p[i - 1] - nz], bit); } }
  at(x, z) { const i = Math.floor(x * this.k), j = Math.floor(z * this.k); return i < 0 || j < 0 || i >= OCC || j >= OCC ? 0 : this.g[j * OCC + i]; }
  near(x, z, r) { return this.at(x, z) | this.at(x - r, z) | this.at(x + r, z) | this.at(x, z - r) | this.at(x, z + r); }
}

/** Sinks the terrain under water and returns the level of each water polygon. */
export function carveWater(areas, grid, S, waterLevel) {
  const W = N + 3, out = [];
  for (const a of areas) {
    if (a.kind !== 'water' && a.kind !== 'ocean') continue;
    const cells = [], hs = []; let [x0, z0, x1, z1] = bounds(a.rings[0]); const k = N / S;
    for (let j = Math.max(-1, Math.ceil(z0 * k)); j <= Math.min(N + 1, Math.floor(z1 * k)); j++) for (let i = Math.max(-1, Math.ceil(x0 * k)); i <= Math.min(N + 1, Math.floor(x1 * k)); i++) {
      const x = Math.min(S - 0.01, Math.max(0.01, i / k)), z = Math.min(S - 0.01, Math.max(0.01, j / k)); // the outer row copies the edge
      if (inside(x, z, a.rings[0]) && !a.rings.slice(1).some((h) => inside(x, z, h))) { const o = (j + 1) * W + i + 1; cells.push(o); hs.push(grid[o]); }
    }
    if (!hs.length) { const H = sampler(grid, S), r = a.rings[0]; for (let i = 0; i < r.length; i += 2) hs.push(H(r[i], r[i + 1])); }
    hs.sort((p, q) => p - q); let level = Math.round(hs[Math.floor(hs.length * 0.12)] * 4) / 4;
    if (a.kind === 'ocean') level = 0; else if (waterLevel != null && Math.abs(level - waterLevel) < 2.5) level = waterLevel;
    a.level = level; out.push([a, cells]);
  }
  for (const [a, cells] of out) for (const o of cells) grid[o] = Math.min(grid[o], a.level - 2.5);
  return out.map(([a]) => a);
}
const bounds = (r) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); c = Math.max(c, r[i]); b = Math.min(b, r[i + 1]); d = Math.max(d, r[i + 1]); } return [a, b, c, d]; };

export function terrainMesh(grid, S) {
  const W = N + 3, V = N + 1, pos = new Float32Array(V * V * 3), nor = new Int8Array(V * V * 4), idx = new Uint32Array(N * N * 6), k = S / N;
  for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
    const o = j * V + i, g = (j + 1) * W + i + 1, dx = (grid[g - 1] - grid[g + 1]) / (2 * k), dz = (grid[g - W] - grid[g + W]) / (2 * k), l = Math.hypot(dx, 1, dz);
    pos[o * 3] = i * k; pos[o * 3 + 1] = grid[g]; pos[o * 3 + 2] = j * k; nor[o * 4] = (dx / l) * 127; nor[o * 4 + 1] = 127 / l; nor[o * 4 + 2] = (dz / l) * 127;
    if (i < N && j < N) idx.set([o, o + V, o + 1, o + 1, o + V, o + V + 1], (j * N + i) * 6);
  }
  return { pos, nor, idx };
}

export function waterMesh(waters, H, S) {
  const p = [], ix = [], bank = [], bi = [];
  for (const a of waters) {
    const flat = a.rings.flat(), holes = []; let n = 0; for (let k = 0; k < a.rings.length - 1; k++) { n += a.rings[k].length / 2; holes.push(n); }
    const o = p.length / 3; for (let i = 0; i < flat.length; i += 2) p.push(flat[i], a.level, flat[i + 1]);
    const t = earcut(flat, holes); for (let i = 0; i < t.length; i += 3) ix.push(o + t[i], o + t[i + 2], o + t[i + 1]);
    for (const r of a.rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { // bank between land edge and water
      const [ax, az, bx, bz] = [r[j], r[j + 1], r[i], r[i + 1]], e = 0.5;
      if ((ax < e && bx < e) || (az < e && bz < e) || (ax > S - e && bx > S - e) || (az > S - e && bz > S - e)) continue;
      const m = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 8)); for (let q = 0; q < m; q++) { const u0 = q / m, u1 = (q + 1) / m, x0 = ax + (bx - ax) * u0, z0 = az + (bz - az) * u0, x1 = ax + (bx - ax) * u1, z1 = az + (bz - az) * u1, b = bank.length / 3; bank.push(x0, Math.max(a.level, H(x0, z0)) + 0.02, z0, x1, Math.max(a.level, H(x1, z1)) + 0.02, z1, x1, a.level - 1.5, z1, x0, a.level - 1.5, z0); bi.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    }
  }
  return { pos: new Float32Array(p), idx: new Uint32Array(ix), bank: new Float32Array(bank), bankIdx: new Uint32Array(bi) };
}

/** Low detail version for the distance: terrain, land colour and water only. */
/** Land with no mapped use: lawn-like by default, bare earth in the big deserts. */
const base = (p, S, dry) => p.quad(0, 0, 0, S, S, S, S, 0, dry ? [186, 160, 122, 128] : f0);
const f0 = [92, 106, 62, 128];
export function buildFar(f, grid, S, waterLevel, dry) {
  const waters = carveWater(f.areas, grid, S, waterLevel), H = sampler(grid, S), paint = new Paint(); base(paint, S, dry);
  for (const a of f.areas) paint.polygon(a.rings, GROUND[a.kind] || (a.kind === 'ocean' ? GROUND.water : GROUND.park));
  return { terrain: terrainMesh(grid, S), water: waterMesh(waters, H, S), areas: paint.done() };
}

export function buildTile(f, grid, S, tx, ty, opt) {
  const waters = carveWater(f.areas, grid, S, opt.waterLevel), H = sampler(grid, S), R = rng(hash2(tx, ty)), occ = new Occupancy(S);
  const nodes = buildNodes(f.roads); markSignals(f, nodes);
  const urban = f.buildings.length > 150;

  // --- flat ground drawing
  const areas = new Paint(), pave = new Paint(); if (opt.marks) pave.marks = new Paint(); base(areas, S, opt.dry);
  for (const a of f.areas) { areas.polygon(a.rings, GROUND[a.kind] || (a.kind === 'ocean' ? GROUND.water : GROUND.park)); if (a.kind === 'water' || a.kind === 'ocean') occ.poly(a.rings[0], 4); if (/parking|pier|runway|rock/.test(a.kind)) { occ.poly(a.rings[0], 2); if (a.kind === 'pier') a.pier = true; } }
  for (const b of f.buildings) occ.poly(b.ring, 1);

  // --- buildings, in 16 blocks so off-screen ones are skipped
  const near = roadFinder(f.roads.filter((r) => r.drive && !/motorway|parking|driveway/.test(r.cls)), S), CELLS = 4, cells = Array.from({ length: CELLS * CELLS }, () => new Mesh()), solids = [], yards = [], models = [], swap = new Mesh(), swapAt = [];
  const sideStreet = (x, z, dx, dz) => { const r = near(x + dx * 5, z + dz * 5, 14); return !!r && r[0] * dx + r[1] * dz > 0.85; }; // is there a street right beside this wall
  for (const b of f.buildings) {
    if (b.ring.length < 6) continue; const [x0, z0, x1, z1] = bounds(b.ring), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const ci = Math.min(3, Math.max(0, Math.floor((cx / S) * CELLS))), cj = Math.min(3, Math.max(0, Math.floor((cz / S) * CELLS)));
    // a footprint that fits a delivered model gets both: the model close up, the plain building from far away
    const road = near(cx, cz, 75), seed = hash2(Math.round((cx * 2 * Q) / S) + tx * 7919, Math.round((cz * 2 * Q) / S) + ty * 104729), fit = fitModel(b, H, b.kind === 'barn' ? longWay(b.ring) : road || near(cx, cz, 400), seed, opt.models, sideStreet), n0 = swap.n;
    const info = addBuilding(fit ? swap : cells[cj * CELLS + ci], b, H, road, seed, opt.models);
    if (fit) { for (let i = n0; i < swap.n; i++) swapAt.push(fit.x, fit.z); models.push(fit); foundation(cells[cj * CELLS + ci], b.ring, fit); } else if (info.model) { if (info.model.name === 'pier_light' && opt.waterLevel != null) info.model.y = Math.max(info.model.y, opt.waterLevel - 0.3); models.push(info.model); }
    if (b.kind !== 'canopy') solids.push(info); if (fit) info.porch = null; info.road = road; if (fit?.yard && info.door) garageWing(info, fit); if (info.door) yards.push(info);
  }
  const cars = [], signs = signsFor(solids, f.places, H);
  for (const s of [...solids]) if (s.porch) solids.push({ ring: s.porch, base: s.base, top: s.base + 3, wheels: true }); // cars bump into porches, people walk up to the door
  for (const y of yards) { // front walks, driveways and the car on them
    const d = y.door, rd = near(d.x, d.z, 45); if (!rd || y.kind === 'garage' && y.area > 200) continue; const [, , dist, half] = rd;
    if (y.path) for (const q of y.path) pave.quad(...q, [160, 156, 148, 255]); else if (y.kind === 'house' && dist - half < 30) { const e = dist - half - 0.2; pave.quad(d.x + d.nz * 0.55, d.z - d.nx * 0.55, d.x - d.nz * 0.55, d.z + d.nx * 0.55, d.x + d.nx * e - d.nz * 0.55, d.z + d.nz * e + d.nx * 0.55, d.x + d.nx * e + d.nz * 0.55, d.z + d.nz * e - d.nx * 0.55, [160, 156, 148, 255]); }
    const side = y.seed < 0.5 ? 1 : -1, isGarage = y.kind === 'garage' || !!y.path, off = isGarage ? 0 : side * (d.l / 2 + 2), dx = -d.nz * off, dz = d.nx * off, w = isGarage ? Math.min(2.9, d.l / 2) : 1.5, back = isGarage ? 0 : -7;
    if ((isGarage || y.kind === 'house') && dist - half < 40) {
      const X = (a, o) => d.x + dx - d.nz * o + d.nx * a, Z = (a, o) => d.z + dz + d.nx * o + d.nz * a, e = dist - half + 0.3; let clear = dist - half > 5; for (let a = isGarage ? 2 : back; a < e - 1; a += 2) if (occ.at(X(a, 0), Z(a, 0)) & 5) clear = false;
      if (clear) { const c = y.seed * 7 % 1 < 0.6 ? [150, 147, 141, 255] : [86, 86, 88, 255]; pave.quad(X(back, -w), Z(back, -w), X(back, w), Z(back, w), X(e, w), Z(e, w), X(e, -w), Z(e, -w), c); for (let a = back; a < e; a += 1.5) occ.poly([X(a, -w), Z(a, -w), X(a, w), Z(a, w), X(a + 2, w), Z(a + 2, w), X(a + 2, -w), Z(a + 2, -w)], 2); if (R() < 0.5 && e > 6) { const a = Math.min(e - 5.5, 3); cars.push(X(a, 0), Z(a, 0), Math.atan2(d.nx, d.nz) + (R() < 0.8 ? 0 : Math.PI), R()); } }
    }
  }
  drawRoads(pave, f.roads, nodes, urban);
  for (const r of f.roads) if (r.cls !== 'rail') occ.line(r.pts, r.width / 2 + 0.6, 2);

  // --- bridges get a real deck
  const decks = new Mesh(), deckList = [];
  for (const r of f.roads) if (r.level > 0 && !/rail|tram/.test(r.cls)) deck(decks, r, H, deckList);
  for (const a of f.areas) if (a.pier) pierDeck(decks, a, H, opt.waterLevel, waters, deckList);

  // --- street furniture
  const lamps = [], signals = [], stops = [], misc = [], trees = [];
  const treeAt = (x, z, kind, s) => { if (x > 0 && z > 0 && x < S && z < S) trees.push(x, H(x, z) - 0.1, z, s, kind); };
  const haveLamps = f.objects.filter((o) => o.kind === 'lamp'); for (const o of haveLamps) lamps.push(o.x, H(o.x, o.z), o.z, R() * 6.28, 0);
  for (const o of f.objects) if (!/lamp|signal|^stop/.test(o.kind)) {
    let { x, z } = o, a = near(x, z, 40);
    if (o.kind === 'busstop') { if (!a) continue; const back = a[3] + 2.6 - a[2]; if (back > 0) { x -= a[0] * back; z -= a[1] * back; } if (occ.at(x, z) & 5) continue; } // the map often marks the stop on the road itself
    misc.push({ kind: o.kind, x, y: H(x, z), z, a });
  }
  if (urban) for (const r of f.roads) { // a mailbox on some street corners
    if (!r.walk || r.level || r.len < 60 || hash2(Math.round(r.pts[0]) + tx * 31, Math.round(r.pts[1]) + ty * 17) % 9) continue;
    const p = pointAt(r.pts, r.back[0] + 7), o = r.width / 2 + 1.0, x = p[0] - p[3] * o, z = p[1] + p[2] * o; if (x > 0 && z > 0 && x < S && z < S && !(occ.at(x, z) & 7)) misc.push({ kind: 'mailbox', x, y: H(x, z), z, a: [-p[3], p[2]] });
  }
  moorBoats(f, waters, occ, misc, hash2(tx, ty)); fuelPumps(f, H, misc, solids);
  const forest = opt.lat != null && Math.abs(opt.lat) < 24 ? [TREE.broad, TREE.palm] : [TREE.broad, TREE.tall];
  const kindOf = () => (R() < 0.13 ? (R() < 0.6 ? TREE.spruce : TREE.pine) : forest[R() < 0.55 ? 0 : 1]);
  for (const r of f.roads) {
    if (!r.drive || r.level) continue; const w = r.width / 2, main = /^(trunk|primary|secondary|tertiary|motorway)/.test(r.cls), str = main || /residential|unclassified|living/.test(r.cls);
    if (str && urban) { const step = main ? 38 : 55; for (let s = step * 0.4, k = 0; s < r.len; s += step, k++) { const p = pointAt(r.pts, s), side = k % 2 ? 1 : -1, o = side * (w + 0.9), x = p[0] - p[3] * o, z = p[1] + p[2] * o; if (occ.at(x, z) & 5) continue; lamps.push(x, H(x, z), z, Math.atan2(p[3] * side, -p[2] * side), main ? 1 : 0); } }
    if (r.walk && !(main && opt.lat && R() < 0.3)) for (const side of [-1, 1]) for (let s = 7 + R() * 9; s < r.len - 9; s += 9 + R() * 12) { if (R() < 0.35) continue; const p = pointAt(r.pts, s), o = side * (w + 1.15), x = p[0] - p[3] * o, z = p[1] + p[2] * o; if (occ.at(x, z) & 5 || occ.at(x + 1.5, z) & 1) continue; treeAt(x, z, R() < 0.6 ? TREE.broad : TREE.tall, 0.65 + R() * 0.55); }
    if (/^residential|tertiary/.test(r.cls) && urban && r.len > 40) for (const side of r.oneway ? [1] : [-1, 1]) for (let s = r.back[0] + 14; s < r.len - r.back[1] - 14; s += 6.4) if (R() < (r.cls === 'tertiary' ? 0.1 : 0.17)) { const p = pointAt(r.pts, s), o = side * (w - 0.95); cars.push(p[0] - p[3] * o, p[1] + p[2] * o, Math.atan2(p[2] * side, p[3] * side), R()); }
    if (r.cls === 'parking_aisle') for (const side of [-1, 1]) for (let s = 4.35; s < r.len - 4; s += 2.7) if (R() < 0.36) { const p = pointAt(r.pts, s), o = side * (w + 2.6), x = p[0] - p[3] * o, z = p[1] + p[2] * o; if (occ.at(x, z) & 5) continue; cars.push(x, z, Math.atan2(-p[3] * side, p[2] * side) + (R() < 0.7 ? 0 : Math.PI), R()); }
  }
  for (let i = 0; i < f.trees.length; i += 2) treeAt(f.trees[i], f.trees[i + 1], kindOf(), 0.8 + R() * 0.6);
  for (const y of yards) if (y.kind === 'house') for (let k = 0; k < 2; k++) { const a = R() * 6.28, d = 9 + R() * 10, x = y.cx + Math.cos(a) * d, z = y.cz + Math.sin(a) * d; if (R() < 0.5 && !occ.near(x, z, 2)) treeAt(x, z, kindOf(), 0.5 + R() * 0.7); }
  for (const a of f.areas) { const den = a.kind === 'wood' ? 75 : a.kind === 'park' ? 900 : a.kind === 'wetland' ? 700 : 0; if (!den) continue; const [x0, z0, x1, z1] = bounds(a.rings[0]), m = Math.min(5000, ((x1 - x0) * (z1 - z0)) / den); for (let k = 0; k < m; k++) { const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); if (trees.length < 45000 && inside(x, z, a.rings[0]) && !occ.near(x, z, 1.5)) treeAt(x, z, kindOf(), 0.7 + R() * 0.7); } }
  for (const [key, n] of nodes) {
    if (n.deg < 3) continue; const id = hash2(n.edge[0] + tx * Q, n.edge[1] + ty * Q);
    let major = 0; for (const e of n.roads) major = Math.max(major, e.r.width);
    for (const e of n.roads) { // e.dx points away from the junction, so traffic arrives along -e
      if (/alley|service|driveway|parking/.test(e.r.cls) || (e.r.oneway > 0 && e.end === 0) || (e.r.oneway < 0 && e.end === 1)) continue;
      const hx = -e.dx, hz = -e.dz, w = e.r.width / 2, rx = -hz, rz = hx;
      if (n.signal) { const x = n.x + hx * (n.half + 1.4) + rx * (w + 1.2), z = n.z + hz * (n.half + 1.4) + rz * (w + 1.2); signals.push(x, H(x, z), z, Math.atan2(hx, hz), id % 1000, axisOf(hx, hz), Math.min(9, w + 1.5)); }
      else if (e.r.width < major || (n.deg > 3 && major < 9 && urban)) { const x = n.x - hx * (n.half + 2) + rx * (w + 0.8), z = n.z - hz * (n.half + 2) + rz * (w + 0.8); stops.push(x, H(x, z), z, Math.atan2(hx, hz)); e.stop = true; }
    }
  }
  // Things measured from their own street can land in the mouth of another one. Trees and lamps there go, signs and signals step back to the curb.
  const inRoad = (x, z) => { const q = near(x, z, 14); return q && q[3] + 0.5 > q[2] ? q : null; };
  for (const [list, n] of [[trees, 5], [lamps, 5]]) { const keep = []; for (let i = 0; i < list.length; i += n) if (!inRoad(list[i], list[i + 2])) for (let k = 0; k < n; k++) keep.push(list[i + k]); list.length = 0; for (const v of keep) list.push(v); }
  for (const [list, n] of [[stops, 4], [signals, 7]]) for (let i = 0; i < list.length; i += n) { const q = inRoad(list[i], list[i + 2]); if (!q) continue; const by = q[3] + 0.6 - q[2]; list[i] -= q[0] * by; list[i + 2] -= q[1] * by; list[i + 1] = H(list[i], list[i + 2]); }
  const carOut = []; for (let i = 0; i < cars.length; i += 4) carOut.push(cars[i], H(cars[i], cars[i + 1]), cars[i + 1], cars[i + 2], cars[i + 3]);

  const edges = f.roads.filter((r) => r.drive && !/driveway|parking/.test(r.cls)).map((r) => ({
    cls: r.cls, name: r.name, w: r.width, one: r.oneway, speed: r.speed, len: r.len, walk: r.walk, level: r.level, pts: r.pts, back: r.back,
    a: `${r.raw[0] + tx * Q},${r.raw[1] + ty * Q}`, b: `${r.raw[2] + tx * Q},${r.raw[3] + ty * Q}`,
    ctl: r.ends.map((n, e) => (n.deg < 3 ? 0 : n.signal ? 1 : n.roads.find((q) => q.r === r && q.end === e)?.stop ? 2 : 0)), ids: r.ends.map((n) => hash2(n.edge[0] + tx * Q, n.edge[1] + ty * Q) % 1000),
  }));
  return {
    terrain: terrainMesh(grid, S), grid, water: waterMesh(waters, H, S), areas: areas.done(), pave: pave.done(), marks: pave.marks?.done(),
    buildings: cells.map((c) => c.done()), swap: { ...swap.done(), at: new Float32Array(swapAt) }, models, decks: decks.done(), deckList,
    solids: solids.map((s) => ({ ring: s.ring, base: s.base, top: s.top, kind: s.kind, ...(s.wheels ? { wheels: true } : {}) })),
    trees: new Float32Array(trees), lamps: new Float32Array(lamps), signals: new Float32Array(signals), stops: new Float32Array(stops), cars: new Float32Array(carOut), misc,
    edges, signs, places: f.places, runways: f.roads.filter((r) => r.cls === 'runway').map((r) => r.pts), footways: f.roads.filter((r) => /foot|path|cycle|pedes/.test(r.cls)).map((r) => ({ pts: r.pts, w: r.width })), waters: waters.map((w) => ({ level: w.level, rings: w.rings })), beaches: f.areas.filter((a) => a.kind === 'sand' && Math.abs(ringArea(a.rings[0])) > 1500).map((a) => a.rings[0]),
  };
}
/** Real business names go on the front of the building they are in. */
function signsFor(solids, places, H) {
  const fronts = solids.filter((s) => s.door && s.door.l > 3 && !/house|garage|barn/.test(s.kind)), by = new Map();
  for (const p of places) { const s = fronts.find((q) => Math.abs(q.cx - p.x) < 120 && Math.abs(q.cz - p.z) < 120 && inside(p.x, p.z, q.ring) && (q.kind !== 'church' || /church|worship|relig|temple|mosque|synagogue/.test(p.cat))); if (s) (by.get(s) || by.set(s, []).get(s)).push(p); }
  const out = [];
  for (const [s, list] of by) { const d = s.door, n = Math.max(1, Math.min(list.length, Math.floor(d.l / 6.5))), slot = d.l / n, ux = d.nz, uz = -d.nx; for (let i = 0; i < n; i++) { const o = (i + 0.5) * slot - d.l / 2, x = d.x + ux * o, z = d.z + uz * o; out.push({ t: list[i].name, x: x + d.nx * 0.12, y: H(x, z) + (s.top - s.base < 4.6 ? 2.95 : s.top - s.base > 6 ? 3.75 : 3.42), z: z + d.nz * 0.12, nx: d.nx, nz: d.nz, w: Math.min(slot - 0.6, 7.5) }); } }
  return out;
}
/** 0 for the north-south signal phase, 1 for east-west. */
export const axisOf = (dx, dz) => (Math.abs(dx) > Math.abs(dz) ? 1 : 0);

function markSignals(f, nodes) {
  const pts = f.objects.filter((o) => o.kind === 'signal'), list = [...nodes.values()].filter((n) => n.roads.length > 2);
  for (const o of pts) { let best = null, bd = 28; for (const n of list) { const d = Math.hypot(n.x - o.x, n.z - o.z); if (d < bd && n.roads.some((e) => /primary|secondary|tertiary|trunk/.test(e.r.cls))) { bd = d; best = n; } } if (best) best.signal = true; }
  if (!pts.length) for (const n of list) if (n.roads.filter((e) => /^(primary|secondary|trunk)$/.test(e.r.cls)).length > 2 || (n.roads.length > 3 && n.roads.filter((e) => /^(primary|secondary|tertiary|trunk)$/.test(e.r.cls)).length > 3)) n.signal = true;
}

/** Nearest road lookup: (x, z, reach) -> [dirx, dirz, distance, half width, name]. */
/** An L-shaped house has its garage in the front wing: the driveway starts there, and a short walk joins it to the front door. */
function garageWing(info, fit) {
  const nx = Math.sin(fit.h), nz = Math.cos(fit.h), at = (x, z) => { const a = x * fit.s[0] * (fit.mirror ? -1 : 1), d = z * fit.s[2]; return [fit.x + a * nz + d * nx, fit.z - a * nx + d * nz]; };
  const [side, front, wall] = fit.yard, [x, z] = at(side, front), strip = (x0, z0, x1, z1) => [...at(x0, z0), ...at(x1, z0), ...at(x1, z1), ...at(x0, z1)];
  info.door = { x, z, nx, nz, l: 6 * fit.s[0] }; info.path = [strip(-0.7, wall, 0.5, front + 2), strip(0.5, front + 0.8, side - 1.9, front + 2)];
}

/** Pump islands under the canopies of gas stations, across the canopy so cars drive through between them. */
function fuelPumps(f, H, misc, solids) {
  const fuel = f.places.filter((p) => /gas station|fuel/.test(p.cat));
  for (const b of f.buildings) {
    if (b.kind !== 'canopy') continue; const p = b.ring, [x0, z0, x1, z1] = bounds(p), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; if (!fuel.some((q) => Math.hypot(q.x - cx, q.z - cz) < 60)) continue;
    let l = 0, ux = 1, uz = 0; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, dx = p[j] - p[i], dz = p[j + 1] - p[i + 1], d = Math.hypot(dx, dz); if (d > l) { l = d; ux = dx / d; uz = dz / d; } }
    let a0 = Infinity, a1 = -Infinity, d0 = Infinity, d1 = -Infinity; for (let i = 0; i < p.length; i += 2) { const a = p[i] * ux + p[i + 1] * uz, d = -p[i] * uz + p[i + 1] * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); d0 = Math.min(d0, d); d1 = Math.max(d1, d); }
    const L = a1 - a0, W = d1 - d0; if (W < 5.6 || L < 7) continue; const n = Math.max(1, Math.floor(L / 8)), rows = W > 17 ? 2 : 1;
    for (let i = 0; i < n; i++) for (let r = 0; r < rows; r++) {
      const a = a0 + ((i + 0.5) * L) / n, d = d0 + ((r + 0.5) * W) / rows, x = a * ux - d * uz, z = a * uz + d * ux; if (!inside(x, z, p)) continue; const y = H(x, z), c = (s, t) => [x + ux * s - uz * t, z + uz * s + ux * t];
      misc.push({ kind: 'fuel_island', x, y, z, a: [-uz, ux] }); const ring = [...c(-0.6, -2.5), ...c(0.6, -2.5), ...c(0.6, 2.5), ...c(-0.6, 2.5)]; solids.push({ ring, base: y, top: y + 1.8 });
    }
  }
}

/** Boats tied up along narrow docks. Long breakwaters and fishing piers stay empty. */
function moorBoats(f, waters, occ, misc, seed) {
  const R = rng(seed + 5), docks = f.areas.filter((a) => a.pier), taken = [];
  for (const a of docks) {
    const p = a.rings[0], area = Math.abs(ringArea(p)); let per = 0; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; per += Math.hypot(p[j] - p[i], p[j + 1] - p[i + 1]); }
    if ((area * 2) / per > 5 || per < 20 || per > 700) continue; // average width of a dock, in metres
    for (let i = 0; i < p.length; i += 2) {
      const j = (i + 2) % p.length, dx = p[j] - p[i], dz = p[j + 1] - p[i + 1], l = Math.hypot(dx, dz); if (l < 8) continue; const ux = dx / l, uz = dz / l;
      for (let s = l < 11 ? l / 2 : 5.5; s < l - 3.5; s += 11.5) for (const side of [-1, 1]) {
        if (R() < 0.35) continue; const x = p[i] + ux * s - uz * side * 2.7, z = p[i + 1] + uz * s + ux * side * 2.7;
        const wet = [-5, 0, 5].every((q) => [-1.7, 0, 1.7].every((o) => { const X = x + ux * q - uz * o, Z = z + uz * q + ux * o; return occ.at(X, Z) & 4 && !docks.some((d) => inside(X, Z, d.rings[0])); }));
        if (!wet || taken.some(([u, v]) => Math.hypot(u - x, v - z) < 7.5)) continue; const w = waters.find((q) => inside(x, z, q.rings[0])); if (!w) continue;
        taken.push([x, z]); const d = R() < 0.5 ? 1 : -1; misc.push({ kind: R() < 0.72 ? 'sailboat' : 'fishing_boat', x, y: w.level - 0.45, z, a: [ux * d, uz * d] });
      }
    }
  }
}

/** Farm buildings turn their gable end along their length, whatever the street does. */
function longWay(p) { let best = [0, 1], l = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const dx = p[i] - p[j], dz = p[i + 1] - p[j + 1], d = Math.hypot(dx, dz); if (d > l) { l = d; best = [dx / d, dz / d]; } } return best; }
function roadFinder(roads, S) {
  const C = 40, M = Math.ceil(S / C) + 2, g = new Map();
  for (const r of roads) for (let i = 2; i < r.pts.length; i += 2) { const s = [r.pts[i - 2], r.pts[i - 1], r.pts[i], r.pts[i + 1], r], L = Math.hypot(s[2] - s[0], s[3] - s[1]), m = Math.ceil(L / 20); let last = -1; for (let q = 0; q <= m; q++) { const k = Math.floor((s[0] + ((s[2] - s[0]) * q) / m) / C) * M + Math.floor((s[1] + ((s[3] - s[1]) * q) / m) / C); if (k !== last) (g.get(k) || g.set(k, []).get(k)).push(s); last = k; } }
  return (x, z, reach) => {
    let best = null, bd = reach; const i0 = Math.floor(x / C), j0 = Math.floor(z / C), n = Math.ceil(reach / C);
    for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) for (const s of g.get(i * M + j) || []) { const dx = s[2] - s[0], dz = s[3] - s[1], u = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))), qx = s[0] + dx * u - x, qz = s[1] + dz * u - z, d = Math.hypot(qx, qz) + (s[4].cls === 'alley' ? 18 : s[4].cls === 'service' ? 8 : 0); if (d < bd) { bd = d; const l = Math.hypot(qx, qz) || 1; best = [qx / l, qz / l, l, s[4].width / 2, s[4].name]; } }
    return best;
  };
}

const CONC = [168, 165, 158], SURF = [84, 84, 86], INFO = [23, 0.4, 1, 1];
function deck(m, r, H, list) {
  const p = r.pts, n = p.length, L = lineLength(p), h0 = H(p[0], p[1]), h1 = H(p[n - 2], p[n - 1]), w = r.width / 2 + (r.width > 4 ? 1.1 : 0.2), dense = [];
  for (let s = 0; s < L; s += 6) dense.push(...pointAt(p, s).slice(0, 2)); dense.push(p[n - 2], p[n - 1]);
  const path = []; let s = 0, prev = null;
  for (let k = 0; k < dense.length; k += 2) {
    if (k) s += Math.hypot(dense[k] - dense[k - 2], dense[k + 1] - dense[k - 1]); const y = Math.max(h0 + ((h1 - h0) * s) / L, H(dense[k], dense[k + 1])) + 0.12, [nx, nz] = miter(dense, k), at = (o, yy) => [dense[k] + nx * o, y + yy, dense[k + 1] + nz * o];
    const cur = { l: at(-w, 0), r: at(w, 0), li: at(-w + 0.35, 0), ri: at(w - 0.35, 0), lt: at(-w, 0.85), rt: at(w, 0.85), lb: at(-w, -1), rb: at(w, -1), lit: at(-w + 0.35, 0.85), rit: at(w - 0.35, 0.85) };
    if (prev) { const f = (a, b, c, d, col) => m.face([a, b, c, d], INFO, col); f(prev.li, prev.ri, cur.ri, cur.li, r.width > 4 ? SURF : CONC); f(prev.rb, cur.rb, cur.rt, prev.rt, CONC); f(cur.lb, prev.lb, prev.lt, cur.lt, CONC); f(cur.rit, cur.ri, prev.ri, prev.rit, CONC); f(prev.lit, prev.li, cur.li, cur.lit, CONC); f(prev.rit, prev.rt, cur.rt, cur.rit, CONC); f(prev.lt, prev.lit, cur.lit, cur.lt, CONC); f(prev.rb, prev.lb, cur.lb, cur.rb, CONC); }
    prev = cur; path.push(dense[k], y, dense[k + 1]);
  }
  list.push({ path, w: w - 0.4 });
}
/** Piers and docks stand a little above the water they cross. */
function pierDeck(m, a, H, level, waters, list) {
  const r = a.rings[0]; let y = -Infinity, wet = null; for (const w of waters) for (let i = 0; i < r.length; i += 2) if (inside(r[i], r[i + 1], w.rings[0])) wet = w.level;
  const lv = wet ?? level; if (lv == null) return; y = lv + 1.35; const ccw = ringArea(r) > 0, o = m.n, t = earcut(r);
  for (let i = 0; i < r.length; i += 2) m.v(r[i], y, r[i + 1], 0, 1, 0, r[i], r[i + 1], INFO, CONC); for (let i = 0; i < t.length; i += 3) m.tri(o + t[i], o + t[i + 2], o + t[i + 1]);
  for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, [p, q] = ccw ? [j, i] : [i, j]; m.face([[r[p], lv - 1.5, r[p + 1]], [r[q], lv - 1.5, r[q + 1]], [r[q], y, r[q + 1]], [r[p], y, r[p + 1]]], INFO, [132, 128, 120]); }
  list.push({ ring: r, y });
}
