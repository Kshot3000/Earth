// The ground is drawn flat, top-down, into textures that follow the player.
// This file builds that flat drawing: land use, pavement, lane markings, driveways.
import earcut from 'earcut';

// alpha codes the material: 0 water, 0.5 natural, 1 paved
const NAT = 128, PAVE = 255, WATER = 0;
export const GROUND = {
  residential: [92, 106, 62, NAT], commercial: [136, 134, 128, NAT + 88], industrial: [122, 119, 110, NAT + 66], farm: [122, 108, 72, NAT], meadow: [116, 116, 70, NAT],
  park: [84, 106, 54, NAT], grass: [88, 110, 56, NAT], golf: [74, 116, 50, NAT], wood: [70, 72, 44, NAT], wetland: [84, 88, 58, NAT], dirt: [122, 104, 80, NAT], sand: [196, 178, 140, NAT],
  track: [140, 70, 52, PAVE], pitch: [80, 114, 52, NAT], playground: [120, 92, 66, NAT], plaza: [150, 146, 138, PAVE], water: [30, 50, 58, WATER], rock: [132, 128, 120, NAT + 40],
  runway: [92, 92, 92, PAVE], parking: [78, 78, 79, PAVE], pier: [152, 148, 140, PAVE], ice: [226, 232, 238, NAT],
};
export const WIDTH = { motorway: 11.5, trunk: 13.6, primary: 13.6, secondary: 12.4, tertiary: 10.4, unclassified: 8, residential: 8.8, living_street: 7, service: 5.6, alley: 4, driveway: 3.2, parking_aisle: 6.4, motorway_link: 5.6, trunk_link: 5.4, primary_link: 5.2, secondary_link: 5.2, tertiary_link: 5, track: 3, footway: 1.7, sidewalk: 1.6, crosswalk: 2.6, path: 1.6, cycleway: 2.6, pedestrian: 4, rail: 3, tram: 2.6, runway: 40, taxiway: 14 };
export const DRIVABLE = /^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|alley|driveway|parking_aisle)/;
const MAJOR = /^(trunk|primary|secondary)$/;
export const roadWidth = (r) => (r.oneway && /^(trunk|primary|secondary|tertiary)$/.test(r.cls) ? 8.4 : WIDTH[r.cls] || 5);

export class Paint {
  constructor() { this.p = []; this.c = []; this.i = []; }
  get n() { return this.p.length / 2; }
  v(x, z, c) { this.p.push(x, z); this.c.push(c[0], c[1], c[2], c[3]); return this.p.length / 2 - 1; }
  quad(ax, az, bx, bz, cx, cz, dx, dz, c) { const o = this.v(ax, az, c); this.v(bx, bz, c); this.v(cx, cz, c); this.v(dx, dz, c); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  polygon(rings, c) {
    const flat = rings.flat(), holes = []; let n = 0;
    for (let k = 0; k < rings.length - 1; k++) { n += rings[k].length / 2; holes.push(n); }
    const o = this.n; for (let k = 0; k < flat.length; k += 2) this.v(flat[k], flat[k + 1], c);
    for (const t of earcut(flat, holes)) this.i.push(o + t);
  }
  disc(x, z, r, c, m = 14) { const o = this.v(x, z, c); for (let k = 0; k <= m; k++) { const a = (k / m) * 6.2832; this.v(x + Math.cos(a) * r, z + Math.sin(a) * r, c); if (k) this.i.push(o, o + k, o + k + 1); } }
  /** A strip along a line, from offset `a` to `b` (metres to the right), with optional trims. */
  strip(pts, a, b, c, t0 = 0, t1 = 0, dash = 0, gap = 0) {
    for (const seg of dash ? dashes(pts, t0, t1, dash, gap) : [trim(pts, t0, t1)]) {
      if (!seg || seg.length < 4) continue;
      let prev = -1;
      for (let k = 0; k < seg.length; k += 2) {
        const [nx, nz] = miter(seg, k), l = this.v(seg[k] + nx * a, seg[k + 1] + nz * a, c); this.v(seg[k] + nx * b, seg[k + 1] + nz * b, c);
        if (prev >= 0) this.i.push(prev, prev + 1, l, prev + 1, l + 1, l); prev = l;
      }
    }
  }
  done() { return { pos: new Float32Array(this.p), col: new Uint8Array(this.c), idx: new Uint32Array(this.i) }; }
}

/** Right-hand normal at a vertex, lengthened so the strip keeps its width round a bend. */
export function miter(p, k) {
  const n = p.length; let ax = 0, az = 0, bx = 0, bz = 0;
  if (k > 0) { ax = p[k] - p[k - 2]; az = p[k + 1] - p[k - 1]; const l = Math.hypot(ax, az) || 1; ax /= l; az /= l; }
  if (k < n - 2) { bx = p[k + 2] - p[k]; bz = p[k + 3] - p[k + 1]; const l = Math.hypot(bx, bz) || 1; bx /= l; bz /= l; }
  if (k === 0) return [-bz, bx]; if (k >= n - 2) return [-az, ax];
  let nx = -az - bz, nz = ax + bx; const l = Math.hypot(nx, nz); if (l < 0.3) return [-az, ax];
  nx /= l; nz /= l; const s = Math.min(1.8, 1 / Math.max(0.3, -az * nx + ax * nz)); return [nx * s, nz * s];
}
export function lineLength(p) { let l = 0; for (let k = 2; k < p.length; k += 2) l += Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); return l; }
export function pointAt(p, s) { // -> [x, z, dirx, dirz]
  for (let k = 2; k < p.length; k += 2) { const dx = p[k] - p[k - 2], dz = p[k + 1] - p[k - 1], l = Math.hypot(dx, dz); if (s <= l || k === p.length - 2) { const u = l ? Math.min(1, s / l) : 0; return [p[k - 2] + dx * u, p[k - 1] + dz * u, dx / (l || 1), dz / (l || 1)]; } s -= l; }
  return [p[0], p[1], 1, 0];
}
export function trim(p, t0, t1) {
  if (!t0 && !t1) return p; const L = lineLength(p); if (L <= t0 + t1 + 0.2) return null;
  const out = [], a = pointAt(p, t0), b = pointAt(p, L - t1); out.push(a[0], a[1]); let s = 0;
  for (let k = 2; k < p.length - 2; k += 2) { s += Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); if (s > t0 + 0.05 && s < L - t1 - 0.05) out.push(p[k], p[k + 1]); }
  out.push(b[0], b[1]); return out;
}
function dashes(p, t0, t1, dash, gap) { const L = lineLength(p), out = []; for (let s = t0; s < L - t1 - 0.5; s += dash + gap) out.push(trim(p, s, Math.max(0, L - Math.min(L - t1, s + dash)))); return out; }

/** Street network of one tile: which roads meet where. */
export function buildNodes(roads) {
  const nodes = new Map();
  roads.forEach((r, i) => {
    r.id = i; r.width = roadWidth(r); r.drive = DRIVABLE.test(r.cls); if (!r.drive) return;
    r.len = lineLength(r.pts); const n = r.pts.length;
    r.ends = [[0, 0, 1], [n - 2, 2, n - 4]].map(([k, q]) => {
      const key = `${r.raw[q]},${r.raw[q + 1]}`; let nd = nodes.get(key);
      if (!nd) nodes.set(key, (nd = { x: r.pts[k], z: r.pts[k + 1], roads: [], signal: false, edge: [r.raw[q], r.raw[q + 1]] }));
      const o = k === 0 ? 2 : n - 4; const dx = r.pts[o] - nd.x, dz = r.pts[o + 1] - nd.z, l = Math.hypot(dx, dz) || 1;
      nd.roads.push({ r, end: q ? 1 : 0, dx: dx / l, dz: dz / l }); return nd;
    });
  });
  return nodes;
}

export function drawRoads(paint, roads, nodes, urban) {
  const JOINT = [112, 108, 101, PAVE], GUTTER = [126, 124, 118, PAVE], FACE = [70, 69, 67, PAVE], CURB = [168, 165, 158, PAVE], WALK = [158, 154, 146, PAVE], WHITE = [214, 214, 208, PAVE], YELLOW = [212, 164, 52, PAVE];
  const mark = paint.marks || paint; // Unreal gets the markings as thin meshes of their own
  const tone = (r) => { const v = /motorway/.test(r.cls) ? 96 : MAJOR.test(r.cls) ? 74 : r.cls === 'alley' ? 98 : 80; return [v, v, v + 1, PAVE]; };
  const cars = roads.filter((r) => r.drive), foot = roads.filter((r) => !r.drive);
  for (const n of nodes.values()) {
    const big = n.roads.filter((e) => !/alley|driveway|service/.test(e.r.cls));
    n.half = big.length > 2 || (n.roads.length > 2 && big.length) ? Math.max(...big.map((e) => e.r.width)) / 2 : 0; n.deg = big.length;
  }
  const setback = (r, e) => { const n = r.ends[e]; if (n.deg < 3) return 0; let w = 0; for (const o of n.roads) if (o.r !== r && !/alley|driveway|service/.test(o.r.cls)) { const me = n.roads.find((q) => q.r === r && q.end === e); if (Math.abs(me.dx * o.dx + me.dz * o.dz) < 0.85) w = Math.max(w, o.r.width / 2); } return w; };
  for (const r of cars) { r.back = [setback(r, 0), setback(r, 1)]; r.walk = (typeof urban === 'function' ? urban(r) : urban) && r.level === 0 && /^(primary|secondary|tertiary|residential|unclassified|living_street)$/.test(r.cls); }
  for (const r of foot) {
    if (r.cls === 'rail' || r.cls === 'tram') continue;
    if (r.cls === 'runway' || r.cls === 'taxiway') { paint.strip(r.pts, -r.width / 2, r.width / 2, GROUND.runway); if (r.cls === 'runway') mark.strip(r.pts, -0.5, 0.5, WHITE, 60, 60, 36, 24); else mark.strip(r.pts, -0.12, 0.12, YELLOW); continue; }
    if (r.cls !== 'crosswalk') paint.strip(r.pts, -r.width / 2, r.width / 2, /path|track/.test(r.cls) ? [128, 116, 94, 200] : WALK);
  }
  const TER = 1.9, SW = 1.5; // grass strip and sidewalk, metres
  for (const r of cars) if (r.walk) for (const s of [-1, 1]) {
    const o = r.width / 2 + TER; paint.strip(r.pts, s * o, s * (o + SW), WALK, r.back[0] ? r.back[0] + 0.5 : 0, r.back[1] ? r.back[1] + 0.5 : 0);
    for (let d = r.back[0] + 1.2; d < r.len - r.back[1] - 1; d += 1.5) { const p = pointAt(r.pts, d), a = s * (o + 0.02), b = s * (o + SW - 0.02), c = JOINT; paint.quad(p[0] - p[3] * a - p[2] * 0.03, p[1] + p[2] * a - p[3] * 0.03, p[0] - p[3] * b - p[2] * 0.03, p[1] + p[2] * b - p[3] * 0.03, p[0] - p[3] * b + p[2] * 0.03, p[1] + p[2] * b + p[3] * 0.03, p[0] - p[3] * a + p[2] * 0.03, p[1] + p[2] * a + p[3] * 0.03, c); }
  }
  for (const r of cars) if (r.level === 0) { const w = r.width / 2 + (r.walk ? 0.28 : 0.1); const c = r.walk ? CURB : [104, 100, 88, 210]; paint.strip(r.pts, -w, w, c); }
  for (const r of foot) if (r.cls === 'rail' || r.cls === 'tram') {
    if (r.cls === 'rail') { paint.strip(r.pts, -1.9, 1.9, [112, 104, 96, 190]); paint.strip(r.pts, -1.25, 1.25, [74, 62, 54, 200], 0, 0, 0.25, 0.4); }
    for (const s of [-0.75, 0.75]) paint.strip(r.pts, s - 0.05, s + 0.05, [150, 148, 146, PAVE]);
  }
  const order = (r) => (MAJOR.test(r.cls) || /motorway/.test(r.cls) ? 2 : /alley|service|driveway|aisle/.test(r.cls) ? 0 : 1);
  cars.sort((a, b) => order(a) - order(b));
  for (const r of cars) { const c = tone(r); paint.strip(r.pts, -r.width / 2, r.width / 2, c); }
  for (const n of nodes.values()) { let w = 0, c = null, up = false; for (const e of n.roads) { if (e.r.level) up = true; if (e.r.width > w) { w = e.r.width; c = tone(e.r); } } if (n.roads.length > 1 && !up) paint.disc(n.x, n.z, w / 2, c); }
  for (const r of cars) {
    const [a, b] = r.back, w = r.width / 2, two = !r.oneway, ink = r.level ? paint : mark;
    if (r.level === 0 && r.drive && !/driveway|aisle/.test(r.cls) && r.len > 8) { // worn wheel paths, sealed cracks, manholes, and a concrete gutter at the kerb
      const c = tone(r)[0], lanes = r.oneway && r.width < 7 ? [0] : [-w / 2, w / 2]; for (const l of lanes) for (const s of [-0.8, 0.8]) paint.strip(r.pts, l + s - 0.28, l + s + 0.28, [c - 7, c - 7, c - 6, PAVE], a, b);
      const [sx, sz] = r.seed || r.pts; let q = Math.abs(Math.sin(sx * 12.9 + sz * 78.2)) * 1e4; const rnd = () => (q = (q * 16807 + 11) % 2147483647) / 2147483647;
      for (let d = a + rnd() * 18; d < r.len - b; d += 7 + rnd() * 22) { const p = pointAt(r.pts, d), k = rnd(); if (k < 0.75) { let o0 = -w + 0.4, z0 = 0; while (o0 < w - 0.4) { const o1 = Math.min(w - 0.4, o0 + 0.7 + rnd()), z1 = z0 + (rnd() - 0.5) * 0.5, P = (o, z) => [p[0] - p[3] * o + p[2] * z, p[1] + p[2] * o + p[3] * z]; paint.quad(...P(o0, z0 - 0.035), ...P(o1, z1 - 0.035), ...P(o1, z1 + 0.035), ...P(o0, z0 + 0.035), [40, 40, 42, PAVE]); o0 = o1; z0 = z1; } } else if (k < 0.87) { const o = (rnd() - 0.5) * w, x = p[0] - p[3] * o, z = p[1] + p[2] * o; paint.disc(x, z, 0.42, [104, 103, 100, PAVE], 18); paint.disc(x, z, 0.33, [52, 50, 48, PAVE], 18); } }
      if (r.walk) for (const s of [-1, 1]) { const t0 = a ? a + 2 : 0, t1 = b ? b + 2 : 0; paint.strip(r.pts, s * (w - 0.42), s * w, GUTTER, t0, t1); paint.strip(r.pts, s * (w - 0.01), s * (w + 0.09), FACE, t0, t1); }
    }
    if (/^(motorway|trunk|primary|secondary|tertiary)$/.test(r.cls)) {
      if (two) for (const s of [-0.16, 0.16]) ink.strip(r.pts, s - 0.06, s + 0.06, YELLOW, a && a + 3.6, b && b + 3.6);
      else if (r.cls === 'motorway') { ink.strip(r.pts, -w + 1.4, -w + 1.52, YELLOW); ink.strip(r.pts, w - 2.4, w - 2.28, WHITE); }
      const split = r.cls === 'motorway' ? [-0.4] : two ? (r.cls === 'tertiary' ? [] : [-w / 2, w / 2]) : [0];
      for (const s of split) ink.strip(r.pts, s - 0.06, s + 0.06, WHITE, a && a + 3.6, b && b + 3.6, 3, 9);
    }
    for (const e of [0, 1]) { // stop line and crosswalk where the junction is controlled
      const n = r.ends[e]; if (!n.signal || n.deg < 3 || !r.walk || r.len < 16) continue;
      const L = r.len, at = (s) => pointAt(r.pts, e ? L - s : s), back = r.back[e];
      for (let o = -w + 0.5; o < w - 0.3; o += 1.2) { const p = at(back + 1), q = at(back + 3.2); ink.quad(p[0] - p[3] * o, p[1] + p[2] * o, q[0] - q[3] * o, q[1] + q[2] * o, q[0] - q[3] * (o + 0.5), q[1] + q[2] * (o + 0.5), p[0] - p[3] * (o + 0.5), p[1] + p[2] * (o + 0.5), WHITE); }
      const lo = e ? (two ? 0.2 : -w + 0.2) : -w + 0.2, hi = e ? w - 0.2 : two ? -0.2 : 0; // traffic keeps right
      if (hi > lo && !(r.oneway > 0 && e === 0) && !(r.oneway < 0 && e === 1)) { const p = at(back + 4.2), q = at(back + 4.7); ink.quad(p[0] - p[3] * lo, p[1] + p[2] * lo, q[0] - q[3] * lo, q[1] + q[2] * lo, q[0] - q[3] * hi, q[1] + q[2] * hi, p[0] - p[3] * hi, p[1] + p[2] * hi, WHITE); }
    }
    if (r.cls === 'parking_aisle') for (const s of [-1, 1]) for (let d = 3; d < r.len - 3; d += 2.7) { const p = pointAt(r.pts, d), o0 = s * w, o1 = s * (w + 5.2); ink.quad(p[0] - p[3] * o0 - p[2] * 0.05, p[1] + p[2] * o0 - p[3] * 0.05, p[0] - p[3] * o1 - p[2] * 0.05, p[1] + p[2] * o1 - p[3] * 0.05, p[0] - p[3] * o1 + p[2] * 0.05, p[1] + p[2] * o1 + p[3] * 0.05, p[0] - p[3] * o0 + p[2] * 0.05, p[1] + p[2] * o0 + p[3] * 0.05, WHITE); }
  }
}
