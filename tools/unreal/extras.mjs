// Small things the map does not list, placed where they normally stand: goals and nets on sports fields, a silo beside
// a barn, an air conditioner behind a house. Every place is checked against buildings, streets, parking and water.
import { hash2, rng } from '../../src/geo.js';
import { inside, ringArea } from '../../src/worker/buildings.js';
import { buildNodes } from '../../src/worker/ground.js';

/** The tightest box round a ring: centre, unit vector along the long side, length, width and how much of it the ring fills. */
export function tightBox(r) {
  let best = null;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const l = Math.hypot(r[i] - r[j], r[i + 1] - r[j + 1]); if (l < 0.3) continue; const c = (r[i] - r[j]) / l, s = (r[i + 1] - r[j + 1]) / l;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (let k = 0; k < r.length; k += 2) { const u = r[k] * c + r[k + 1] * s, v = -r[k] * s + r[k + 1] * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const w = u1 - u0, d = v1 - v0; if (best && w * d >= best.w * best.l) continue;
    const u = (u0 + u1) / 2, v = (v0 + v1) / 2, x = u * c - v * s, z = u * s + v * c; best = w >= d ? { x, z, c, s, l: w, w: d } : { x, z, c: -s, s: c, l: d, w };
  }
  if (best) best.fill = Math.abs(ringArea(r)) / (best.l * best.w); return best;
}
const at = (b, u, v) => [b.x + b.c * u - b.s * v, b.z + b.s * u + b.c * v];
function toSegment(x, z, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); }
const toRing = (x, z, r) => { let d = Infinity; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) d = Math.min(d, toSegment(x, z, r[j], r[j + 1], r[i], r[i + 1])); return d; };

/** What the ground is taken by, in cells of 60 m so that thousands of questions stay quick. */
export function obstacles(f, S) {
  const CELL = 60, n = Math.ceil(S / CELL) + 2, cells = new Map(), key = (i, j) => i * n + j;
  const add = (x0, z0, x1, z1, item) => { for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const k = key(i, j); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(item); } };
  const ring = (r, tag) => { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); } add(x0 - 8, z0 - 8, x1 + 8, z1 + 8, { ring: r, tag }); };
  for (const b of f.buildings) ring(b.ring, 'building'); for (const a of f.areas) if (/^(parking|water|pier|runway)$/.test(a.kind)) ring(a.rings[0], a.kind);
  for (const r of f.roads) for (let i = 2; i < r.pts.length; i += 2) { const [ax, az, bx, bz] = [r.pts[i - 2], r.pts[i - 1], r.pts[i], r.pts[i + 1]], h = r.width / 2; add(Math.min(ax, bx) - h - 8, Math.min(az, bz) - h - 8, Math.max(ax, bx) + h + 8, Math.max(az, bz) + h + 8, { seg: [ax, az, bx, bz], h }); }
  /** Is a circle of `room` metres (at most 8) free? `own` is a building ring that may be nearer than that. */
  return (x, z, room, own) => {
    if (x < room || z < room || x > S - room || z > S - room) return false;
    for (const o of cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || []) if (o.seg ? toSegment(x, z, ...o.seg) < o.h + room : inside(x, z, o.ring) || o.ring !== own && toRing(x, z, o.ring) < room) return false;
    return true;
  };
}

/** `f` is the tile's map data, `fitted` the building models on it. Returns `{ kind, x, z, a }`, `a` is the way the front looks. */
export function extras(f, fitted, S, seed) {
  buildNodes(f.roads); // gives every road its width
  const out = [], free = obstacles(f, S), R = rng(hash2(seed, 77)), put = (kind, x, z, dx, dz) => out.push({ kind, x, z, a: Math.atan2(dx, dz) });
  const near = (x, z, d) => out.some((o) => Math.hypot(o.x - x, o.z - z) < d);
  const beside = (x, z, r0, r1, kind, n, room = 1.6) => { for (let k = 0, done = 0; k < 30 && done < n; k++) { const t = R() * 6.283, r = r0 + R() * (r1 - r0), px = x + Math.cos(t) * r, pz = z + Math.sin(t) * r; if (free(px, pz, room) && !near(px, pz, 2.5) && !f.areas.some((a) => a.kind === 'pitch' && inside(px, pz, a.rings[0]))) { put(kind, px, pz, x - px, z - pz); done++; } } };

  const courts = [];
  for (const p of f.areas.filter((a) => a.kind === 'pitch')) {
    const ring = p.rings[0], b = tightBox(ring); if (!b) continue; const long = b.l / b.w;
    if (b.l > 21 && b.l < 27 && b.w > 9 && b.w < 13.5 && b.fill > 0.9) courts.push(b);
    else if (b.l > 25 && b.l < 32 && b.w > 13 && b.w < 18 && b.fill > 0.9) for (const e of [1, -1]) { const [x, z] = at(b, e * (b.l / 2 - 0.6), 0); if (free(x, z, 0.5)) put('basketball_hoop', x, z, -e * b.c, -e * b.s); }
    else if (b.l > 60 && b.l < 135 && long > 1.3 && long < 2.4 && b.fill > 0.9) for (const e of [1, -1]) { const [x, z] = at(b, e * (b.l / 2 - 3), 0); if (free(x, z, 3)) put('soccer_goal', x, z, -e * b.c, -e * b.s); }
    else if (b.l > 35 && b.l < 135 && long < 1.35 && b.fill < 0.93 && ring.length >= 10) { // a ball field is a quarter circle: home plate lies opposite the box corner that is cut off most
      let far = [0]; for (const u of [1, -1]) for (const v of [1, -1]) { const [x, z] = at(b, u * b.l / 2, v * b.w / 2), d = toRing(x, z, ring); if (d > far[0]) far = [d, u, v]; }
      if (far[0] < b.l * 0.1) continue; const [hx, hz] = at(b, -far[1] * b.l / 2, -far[2] * b.w / 2), l = Math.hypot(b.x - hx, b.z - hz), dx = (b.x - hx) / l, dz = (b.z - hz) / l;
      if (free(hx + dx * 2, hz + dz * 2, 3)) { put('backstop', hx + dx * 2, hz + dz * 2, dx, dz); beside(hx - dx * 6, hz - dz * 6, 4, 12, 'trash_can', 1, 0.8); beside(hx - dx * 6, hz - dz * 6, 5, 16, 'picnic_table', 1); }
    }
  }
  // Tennis courts that lie together share one fence, with a gap to walk in.
  while (courts.length) {
    const g = [courts.pop()]; for (let i = 0; i < g.length; i++) for (let k = courts.length - 1; k >= 0; k--) if (Math.hypot(g[i].x - courts[k].x, g[i].z - courts[k].z) < 30) g.push(...courts.splice(k, 1));
    const b = g[0]; let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const q of g) { put('tennis_net', q.x, q.z, q.c, q.s); for (const s of [1, -1]) for (const t of [1, -1]) { const [x, z] = at(q, s * q.l / 2, t * q.w / 2), u = (x - b.x) * b.c + (z - b.z) * b.s, v = -(x - b.x) * b.s + (z - b.z) * b.c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } }
    u0 -= 4.5; u1 += 4.5; v0 -= 2.5; v1 += 2.5; const P = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    P.forEach(([u, v], i) => { const [q, w] = P[(i + 1) % 4], l = Math.hypot(q - u, w - v), n = Math.round(l / 3), du = (q - u) / l, dv = (w - v) / l; for (let k = 0; k < n; k++) { if (i === 0 && k === n >> 1) continue; const t = (k + 0.5) * l / n, [x, z] = at(b, u + du * t, v + dv * t); if (free(x, z, 0.3)) put('chain_fence', x, z, b.c * dv + b.s * du, b.s * dv - b.c * du); } });
  }
  for (const a of f.areas.filter((q) => q.kind === 'playground')) {
    const b = tightBox(a.rings[0]); if (!b || b.w < 7 || !inside(b.x, b.z, a.rings[0]) || !free(b.x, b.z, 3.5)) continue;
    put('playground_set', b.x, b.z, b.c, b.s); beside(b.x, b.z, 7, 7 + b.l / 2, 'picnic_table', 2); beside(b.x, b.z, 7, 7 + b.l / 2, 'trash_can', 1, 0.8);
  }
  for (const o of f.objects) if (/^(bench|busstop)$/.test(o.kind) && R() < 0.6) beside(o.x, o.z, 1.8, 2.8, 'trash_can', 1, 0.5);

  for (const b of f.buildings) {
    const q = tightBox(b.ring); if (!q) continue;
    if (b.kind === 'barn' && q.l * q.w > 120 && R() < 0.5) {
      const silo = R() < 0.55, n = silo ? 1 : 1 + Math.floor(R() * 2.5), r = silo ? 3.2 : 3.3;
      search: for (const e of [1, -1]) for (const [u, v, s, t] of [[e * (q.l / 2 + r + 1.2), 0, 0, 1], [0, e * (q.w / 2 + r + 1.2), 1, 0]]) { const spots = Array.from({ length: n }, (_, k) => at(q, u + s * k * 7.2, v + t * k * 7.2)); if (!spots.every(([x, z]) => free(x, z, r, b.ring))) continue; for (const [x, z] of spots) put(silo ? 'silo' : 'grain_bin', x, z, x - q.x, z - q.z); break search; }
    }
    if (b.kind !== 'house' || q.l * q.w < 60 || R() > 0.8) continue;
    // Behind the house or on its side: the walls that look away from the nearest street, seen from the box the model fills.
    let road = null, far = 80; for (const r of f.roads) if (r.drive && !/motorway|parking|driveway|alley/.test(r.cls)) for (let i = 2; i < r.pts.length; i += 2) { const d = toSegment(q.x, q.z, r.pts[i - 2], r.pts[i - 1], r.pts[i], r.pts[i + 1]); if (d < far) { far = d; road = [r.pts[i - 2], r.pts[i - 1], r.pts[i], r.pts[i + 1]]; } }
    if (!road) continue; const boxy = fitted.some((m) => Math.hypot(m.x - q.x, m.z - q.z) < 2 && !/_l_/.test(m.name));
    const sides = [[1, 0, q.l], [-1, 0, q.l], [0, 1, q.w], [0, -1, q.w]].map(([u, v, l]) => { const [x, z] = at(q, u * q.l / 2, v * q.w / 2); return { u, v, l, x, z, d: toSegment(x, z, ...road) }; }).sort((m, n) => n.d - m.d);
    for (const s of sides.slice(0, 2)) {
      const slide = (R() - 0.5) * 0.5 * (s.u ? q.w : q.l), nx = q.c * s.u - q.s * s.v, nz = q.s * s.u + q.c * s.v; let x = s.x + nx * 0.75 - (s.u ? q.s : -q.c) * slide, z = s.z + nz * 0.75 + (s.u ? q.c : q.s) * slide;
      if (!boxy) { let k = 0; while (k < 24 && !inside(x - nx * 0.75, z - nz * 0.75, b.ring)) { x -= nx * 0.25; z -= nz * 0.25; k++; } if (k === 24) continue; }
      if (free(x, z, 0.6, b.ring)) { put('ac_unit', x, z, nx, nz); break; }
    }
  }
  // The green transformer boxes of newer streets.
  for (const r of f.roads) if (r.cls === 'residential') { let l = 0; for (let i = 2; i < r.pts.length; i += 2) l += Math.hypot(r.pts[i] - r.pts[i - 2], r.pts[i + 1] - r.pts[i - 1]); for (let t = 40 + R() * 60; t < l - 25; t += 170) { let s = t; for (let i = 2; i < r.pts.length; i += 2) { const dx = r.pts[i] - r.pts[i - 2], dz = r.pts[i + 1] - r.pts[i - 1], e = Math.hypot(dx, dz); if (s > e) { s -= e; continue; } const side = R() < 0.5 ? 1 : -1, nx = -dz / e * side, nz = dx / e * side, o = r.width / 2 + 5.2, x = r.pts[i - 2] + dx / e * s + nx * o, z = r.pts[i - 1] + dz / e * s + nz * o; if (free(x, z, 1.2) && !near(x, z, 40)) put('utility_box', x, z, -nx, -nz); break; } } }
  return out;
}
