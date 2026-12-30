// Buildings: walls whose windows, siding and doors are drawn by the facade shader,
// and real roof shapes worked out from each footprint.
import earcut from 'earcut';
import { rng } from '../geo.js';

export const KIND = { house: 0, garage: 1, apartment: 2, retail: 3, civic: 4, industrial: 5, church: 6, school: 7, barn: 8, canopy: 9, lighthouse: 10 };
const FLAT = 20, SHINGLE = 21, METAL = 22, PLAIN = 23, LAMP = 24;
const SIDING = [[226, 224, 216], [205, 208, 206], [178, 188, 194], [214, 204, 180], [168, 178, 160], [150, 160, 172], [198, 184, 160], [232, 230, 226], [140, 148, 152], [186, 172, 150], [122, 134, 124], [212, 212, 208]];
const BRICK = [[138, 94, 80], [150, 103, 86], [176, 146, 118], [122, 82, 72], [196, 174, 142], [116, 78, 68]];
const STONE = [[192, 184, 168], [176, 170, 160], [206, 200, 186], [160, 152, 140]];
const PANEL = [[196, 198, 198], [172, 176, 178], [208, 204, 194], [150, 158, 164], [186, 180, 166]];
const ROOF = [[74, 70, 68], [92, 84, 76], [64, 66, 70], [104, 88, 74], [84, 78, 80], [58, 56, 56], [110, 96, 84]];
const pick = (a, r) => a[Math.floor(r * a.length)];

export function ringArea(p) { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return a / 2; }
export function inside(x, z, p) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }

/** Split a mostly right-angled footprint into overlapping rectangles, biggest first. */
export function rectangles(ring) {
  const n = ring.length; let c4 = 0, s4 = 0; // main wall direction, folded to 90 degrees
  for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, dx = ring[j] - ring[i], dz = ring[j + 1] - ring[i + 1], l = Math.hypot(dx, dz), a = Math.atan2(dz, dx) * 4; c4 += Math.cos(a) * l; s4 += Math.sin(a) * l; }
  const a = Math.atan2(s4, c4) / 4, c = Math.cos(a), s = Math.sin(a), px = [], pz = [];
  for (let i = 0; i < n; i += 2) { px.push(ring[i] * c + ring[i + 1] * s); pz.push(-ring[i] * s + ring[i + 1] * c); }
  const snap = (v) => { const o = [...v].sort((p, q) => p - q), out = [o[0]]; for (const q of o) if (q - out[out.length - 1] > 0.9) out.push(q); if (o[o.length - 1] > out[out.length - 1]) out[out.length - 1] = o[o.length - 1]; return out; };
  const X = snap(px), Y = snap(pz), local = px.flatMap((v, i) => [v, pz[i]]), nx = X.length - 1, ny = Y.length - 1;
  if (nx < 1 || ny < 1 || nx > 14 || ny > 14) return { rects: [], cover: 0, c, s };
  const full = [], used = []; let total = 0, got = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const f = inside((X[i] + X[i + 1]) / 2, (Y[j] + Y[j + 1]) / 2, local); full.push(f); used.push(!f); }
  const cell = (i, j) => (X[i + 1] - X[i]) * (Y[j + 1] - Y[j]); full.forEach((f, k) => { if (f) total += cell(k % nx, (k / nx) | 0); });
  const rects = [];
  while (rects.length < 5) {
    let best = null, bs = 0;
    for (let j0 = 0; j0 < ny; j0++) for (let i0 = 0; i0 < nx; i0++) { let lim = nx; for (let j1 = j0; j1 < ny && full[j1 * nx + i0]; j1++) {
      let i1 = i0; while (i1 < lim && full[j1 * nx + i1]) i1++; lim = i1;
      for (let e = i0 + 1; e <= lim; e++) { let gain = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i < e; i++) if (!used[j * nx + i]) gain += cell(i, j); const w = X[e] - X[i0], h = Y[j1 + 1] - Y[j0], score = gain * (0.5 + 0.5 * Math.min(1, Math.min(w, h) / 4)); if (score > bs + 0.01) { bs = score; best = [i0, j0, e, j1 + 1, gain]; } }
    } }
    if (!best || best[4] < Math.max(5, total * 0.05)) break;
    const [i0, j0, i1, j1, gain] = best; got += gain; for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) used[j * nx + i] = true;
    rects.push([X[i0], Y[j0], X[i1], Y[j1]]);
  }
  return { rects, cover: total / Math.max(1, Math.abs(ringArea(ring))) > 1.25 ? 0 : got / total, c, s };
}

function gable(m, r, c, s, y, pitch, over, info, wallInfo, col, wall, hip) {
  let [x0, z0, x1, z1] = r; const along = x1 - x0 >= z1 - z0, W = along ? z1 - z0 : x1 - x0, L = along ? x1 - x0 : z1 - z0, rise = (W / 2) * pitch, drop = over * pitch;
  // u along the ridge, w across
  const P = (u, w, yy) => { const a = along ? x0 + u : x0 + W - w, b = along ? z0 + w : z0 + u; return [a * c - b * s, yy, a * s + b * c]; };
  const e0 = -over, e1 = L + over, h = hip ? Math.min(W / 2, L / 2 - 0.05) : 0, ridge = y + rise + 0.12, eave = y - drop + 0.12, sl = Math.hypot(W / 2 + over, rise + drop);
  const uv = [[e0, 0], [e1, 0], [hip ? L - h : e1, sl], [hip ? h : e0, sl]];
  const r0 = hip ? h : e0, r1 = hip ? L - h : e1;
  m.face([P(e0, W + over, eave), P(e1, W + over, eave), P(r1, W / 2, ridge), P(r0, W / 2, ridge)], info, col, uv);
  m.face([P(e1, -over, eave), P(e0, -over, eave), P(r0, W / 2, ridge), P(r1, W / 2, ridge)], info, col, uv);
  const trim = [PLAIN, 0, 1, 1], white = [222, 220, 214];
  m.face([P(e0, W + over, eave - 0.2), P(e1, W + over, eave - 0.2), P(e1, W + over, eave), P(e0, W + over, eave)], trim, white);
  m.face([P(e1, -over, eave - 0.2), P(e0, -over, eave - 0.2), P(e0, -over, eave), P(e1, -over, eave)], trim, white);
  if (hip) {
    m.face([P(e1, W + over, eave), P(e1, -over, eave), P(r1, W / 2, ridge)], info, col, [[0, 0], [W, 0], [W / 2, sl]]); m.face([P(e0, -over, eave), P(e0, W + over, eave), P(r0, W / 2, ridge)], info, col, [[0, 0], [W, 0], [W / 2, sl]]);
    m.face([P(e1, W + over, eave - 0.2), P(e1, -over, eave - 0.2), P(e1, -over, eave), P(e1, W + over, eave)], trim, white); m.face([P(e0, -over, eave - 0.2), P(e0, W + over, eave - 0.2), P(e0, W + over, eave), P(e0, -over, eave)], trim, white);
  } else for (const [u, f] of [[L, 1], [0, -1]]) {
    const a = P(u, f > 0 ? W : 0, y), b = P(u, f > 0 ? 0 : W, y), t = P(u, W / 2, y + rise); m.face([a, b, t], [wallInfo[0], wallInfo[1], W, 0], wall, [[0, 0], [W, 0], [W / 2, rise]]);
    const g = u + f * over, q = (w, yy) => P(g, w, yy); // verge boards
    for (const [w0, w1] of f > 0 ? [[W + over, W / 2], [W / 2, -over]] : [[-over, W / 2], [W / 2, W + over]]) { const y0 = Math.abs(w0 - W / 2) < 0.01 ? ridge : eave, y1 = Math.abs(w1 - W / 2) < 0.01 ? ridge : eave; m.face([q(w0, y0 - 0.2), q(w1, y1 - 0.2), q(w1, y1), q(w0, y0)], trim, white); }
  }
  return rise;
}

/** Adds one building to the mesh. `toRoad` is [dx, dz, distance, roadHalfWidth, name] or null. Returns what other systems need. */
export function addBuilding(m, b, H, toRoad, seed, fixed) {
  const r = rng(seed); let ring = b.ring; if (ringArea(ring) < 0) { const f = []; for (let i = ring.length - 2; i >= 0; i -= 2) f.push(ring[i], ring[i + 1]); ring = f; }
  const n = ring.length, area = ringArea(ring); let lo = Infinity, hi = -Infinity, cx = 0, cz = 0;
  for (let i = 0; i < n; i += 2) { const h = H(ring[i], ring[i + 1]); lo = Math.min(lo, h); hi = Math.max(hi, h); cx += ring[i]; cz += ring[i + 1]; }
  cx /= n / 2; cz /= n / 2;
  const kind = b.kind, base = lo - 0.4, floor = hi + (kind === 'house' ? 0.35 : 0.05), s1 = r(), s2 = r(), s3 = r();
  if (kind === 'lighthouse' && b.h >= 16 && fixed?.lighthouse) return { ring, base, top: lo + 17, kind, cx, cz, model: { name: 'lighthouse', x: cx + 3, y: H(cx, cz), z: cz, h: Math.PI / 2, s: [1, 1, 1] } }; // the tower stands 3 m behind the model's centre
  if (kind === 'lighthouse' && fixed?.pier_light) return { ring, base, top: lo + 15, kind, cx, cz, model: { name: 'pier_light', x: cx, y: H(cx, cz), z: cz, h: 0, s: [1, 1, 1] } };
  if (kind === 'lighthouse') { lighthouse(m, cx, H(cx, cz), cz); return { ring, base, top: lo + 15, kind, cx, cz }; }

  let floors, wallH, pitched = false, pitch = 0.6, col, fh = 2.9;
  if (kind === 'house') { floors = b.h ? (b.h > 5.4 ? 2 : 1) : area > 190 ? 1 : s1 < 0.55 ? 2 : 1; fh = 2.75; wallH = floors * fh; pitched = true; pitch = floors === 1 ? 0.45 + s2 * 0.45 : 0.5 + s2 * 0.35; col = s3 < 0.78 ? pick(SIDING, r()) : pick(BRICK, r()); }
  else if (kind === 'garage') { floors = 1; wallH = fh = 2.6; pitched = area < 160; pitch = 0.42; col = pick(SIDING, r()); }
  else if (kind === 'barn') { floors = 1; wallH = fh = Math.max(4, b.h * 0.65); pitched = area < 900; pitch = 0.5; col = s1 < 0.5 ? [132, 48, 40] : [205, 202, 194]; }
  else if (kind === 'church') { floors = 1; wallH = fh = Math.max(5, (b.h || 9) * 0.7); pitched = true; pitch = 1.0; col = pick(s1 < 0.6 ? BRICK : STONE, r()); }
  else {
    fh = kind === 'retail' ? 4 : kind === 'industrial' ? 6 : kind === 'apartment' ? 3 : 3.7;
    const h = b.h || (kind === 'apartment' ? (area > 700 ? 9 : 6) : kind === 'industrial' ? 7.5 : kind === 'retail' ? (area < 500 && s1 < 0.45 ? 8 : 5) : 8);
    floors = Math.max(1, Math.round(h / fh)); wallH = Math.max(3.4, h); if (kind !== 'industrial') fh = wallH / floors;
    pitched = kind === 'apartment' && floors < 4 && area < 600 && s2 < 0.55; pitch = 0.4; if (pitched) wallH = Math.max(3, floors * 2.9);
    col = kind === 'industrial' ? pick(PANEL, r()) : kind === 'apartment' ? pick(s3 < 0.6 ? BRICK : SIDING, r()) : pick(s3 < 0.55 ? BRICK : s3 < 0.8 ? STONE : PANEL, r());
  }
  if (b.min && wallH <= b.min) wallH = b.min + fh; // a part starting at/above its roof would invert its walls; give it a storey
  const canopy = kind === 'canopy', y0 = b.min ? floor + b.min : canopy ? floor + Math.max(3.4, (b.h || 5) - 0.8) : base, top = canopy ? y0 + 0.8 : floor + wallH;
  const shape = pitched ? rectangles(ring) : null; if (pitched && !(shape.cover >= 0.82)) pitched = false; // cover is NaN when nothing fits
  const k = KIND[kind], parapet = pitched || canopy ? 0 : kind === 'house' || kind === 'garage' ? 0.15 : 0.7;

  // the wall most square to the street is the front
  let front = -1, best = 0;
  if (toRoad) for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, dx = ring[j] - ring[i], dz = ring[j + 1] - ring[i + 1], l = Math.hypot(dx, dz) || 1, dot = (dz * toRoad[0] - dx * toRoad[1]) / l; if (dot > 0.6) { const mx = (ring[i] + ring[j]) / 2 - cx, mz = (ring[i + 1] + ring[j + 1]) / 2 - cz, sc = l * dot + (mx * toRoad[0] + mz * toRoad[1]) * 0.4; if (l > 2 && sc > best) { best = sc; front = i; } } }
  let door = null;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n, ax = ring[i], az = ring[i + 1], bx = ring[j], bz = ring[j + 1], l = Math.hypot(bx - ax, bz - az); if (l < 0.05) continue;
    const nx = (bz - az) / l, nz = -(bx - ax) / l, info = [canopy ? PLAIN : k + (i === front ? 0.5 : 0), s1, l, floors + fh / 100], t = top + parapet;
    // seen from outside the ring runs right to left, so start the face from the far corner
    const o = m.v(bx, y0, bz, nx, 0, nz, 0, y0 - floor, info, col); m.v(ax, y0, az, nx, 0, nz, l, y0 - floor, info, col); m.v(ax, t, az, nx, 0, nz, l, t - floor, info, col); m.v(bx, t, bz, nx, 0, nz, 0, t - floor, info, col);
    m.tri(o, o + 1, o + 2); m.tri(o, o + 2, o + 3);
    if (i === front) door = { x: (ax + bx) / 2, z: (az + bz) / 2, nx, nz, l, ax, az, bx, bz };
  }
  if (!pitched && !canopy && area > 60 && !b.min) { // stone or metal cap along the top of the wall, with a cornice on older fronts
    const t = top + parapet, brick = col[0] - col[2] > 40, cap = kind === 'industrial' ? [120, 122, 124] : brick ? [186, 178, 162] : [150, 146, 138], old = kind !== 'industrial' && brick && s2 < 0.75;
    for (let i = 0; i < n; i += 2) {
      const j = (i + 2) % n, ax = ring[i], az = ring[i + 1], bx = ring[j], bz = ring[j + 1], l = Math.hypot(bx - ax, bz - az); if (l < 0.4) continue; const nx = (bz - az) / l, nz = -(bx - ax) / l;
      const band = (lo2, hi2, o) => { const A = (y, d) => [ax + nx * d, y, az + nz * d], B = (y, d) => [bx + nx * d, y, bz + nz * d], c = [PLAIN, s1, l, 1]; m.face([B(lo2, o), A(lo2, o), A(hi2, o), B(hi2, o)], c, cap); m.face([B(hi2, o), A(hi2, o), A(hi2, -0.28), B(hi2, -0.28)], c, cap); m.face([A(lo2, o), B(lo2, o), B(lo2, 0), A(lo2, 0)], c, cap); };
      band(t - 0.12, t + 0.06, 0.07); if (old && i === front) { band(t - 0.75, t - 0.45, 0.16); band(t - 0.45, t - 0.3, 0.3); }
    }
  }
  const roofCol = pick(ROOF, r());
  if (pitched) {
    const over = kind === 'garage' ? 0.25 : 0.42, hip = kind === 'house' && s3 > 0.55 && s3 < 0.8 && floors === 1;
    for (const q of shape.rects) gable(m, q, shape.c, shape.s, top, pitch, over, [kind === 'barn' ? METAL : SHINGLE, s2, 1, 1], [k, s1, 0, 0], roofCol, col, hip);
    const [x0, z0, x1, z1] = shape.rects[0], W = Math.min(x1 - x0, z1 - z0), ridge = top + (W / 2) * pitch, C = shape.c, S = shape.s;
    if (kind === 'house' && s2 < 0.6) { const u = x0 + (x1 - x0) * (0.3 + s1 * 0.4), w = z0 + (z1 - z0) * (0.35 + s1 * 0.2); m.box(u * C - w * S, top, u * S + w * C, 0.7, ridge - top + 0.7, 0.6, C, S, [PLAIN, 0.7, 1, 1], pick(BRICK, s1)); }
    if (kind === 'church' && door && area > 150) { const w = 4.2, x = door.x + door.nx * 0.5, z = door.z + door.nz * 0.5, hh = ridge - floor + 3; m.box(x, floor, z, w, hh, w, -door.nz, door.nx, [KIND.church, s1, w, 1.05], col); const a = [-1, 1, 1, -1], q = [-1, -1, 1, 1], P = (e) => [x + (-door.nz * a[e] - door.nx * q[e]) * 2.3, floor + hh, z + (door.nx * a[e] - door.nz * q[e]) * 2.3]; for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; m.face([P(f), P(e), [x, floor + hh + 8, z]], [SHINGLE, 0, 1, 1], roofCol); } } // spire corners in the tower frame, not axis-aligned
  } else {
    const o = m.n; for (let i = 0; i < n; i += 2) m.v(ring[i], top, ring[i + 1], 0, 1, 0, ring[i], ring[i + 1], [canopy ? PLAIN : FLAT, s2, 1, 1], canopy ? [215, 215, 212] : [118 + s2 * 70, 116 + s2 * 70, 112 + s2 * 70]);
    const t = earcut(ring); for (let i = 0; i < t.length; i += 3) m.tri(o + t[i], o + t[i + 2], o + t[i + 1]);
    if (canopy) { for (const [u, w] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < n; i += 2) { x0 = Math.min(x0, ring[i]); x1 = Math.max(x1, ring[i]); z0 = Math.min(z0, ring[i + 1]); z1 = Math.max(z1, ring[i + 1]); } const x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * w; if (inside(x, z, ring)) m.box(x, lo - 0.2, z, 0.4, y0 - lo + 0.2, 0.4, 1, 0, [PLAIN, 0, 1, 1], [200, 200, 200]); } }
    else if (area > 220) for (let u = Math.min(9, 1 + Math.floor(area / 600)); u > 0; u--) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < n; i += 2) { x0 = Math.min(x0, ring[i]); x1 = Math.max(x1, ring[i]); z0 = Math.min(z0, ring[i + 1]); z1 = Math.max(z1, ring[i + 1]); } const x = x0 + (x1 - x0) * (0.15 + r() * 0.7), z = z0 + (z1 - z0) * (0.15 + r() * 0.7); if (inside(x + 1.5, z, ring) && inside(x - 1.5, z, ring)) m.box(x, top, z, 1.6 + r() * 1.6, 1 + r() * 0.8, 1.5 + r(), 1, 0, [METAL, r(), 1, 1], [176, 178, 178]); }
  }
  const porchRing = door && kind === 'house' && porch(m, door, floor, lo, s1, s2, roofCol);
  if (door && kind === 'retail' && s2 < 0.6 && door.l > 5) { // awning
    const c = pick([[130, 34, 34], [30, 66, 50], [36, 48, 82], [60, 58, 56], [150, 120, 60]], s3), y = floor + 3.1, d = 1.3, { ax, az, bx, bz, nx, nz } = door, f = 0.06; const A = [ax + (bx - ax) * f, az + (bz - az) * f], B = [bx + (ax - bx) * f, bz + (az - bz) * f];
    m.face([[B[0] + nx * d, y - 0.5, B[1] + nz * d], [A[0] + nx * d, y - 0.5, A[1] + nz * d], [A[0], y + 0.3, A[1]], [B[0], y + 0.3, B[1]]], [PLAIN, 0.2, 1, 1], c);
    m.face([[B[0] + nx * d, y - 0.75, B[1] + nz * d], [A[0] + nx * d, y - 0.75, A[1] + nz * d], [A[0] + nx * d, y - 0.5, A[1] + nz * d], [B[0] + nx * d, y - 0.5, B[1] + nz * d]], [PLAIN, 0.2, 1, 1], c);
  }
  return { ring, base, top, kind, cx, cz, door, area, seed: s1, porch: door && kind === 'house' ? porchRing : null };
}

function porch(m, d, floor, lo, s1, s2, roof) {
  const w = Math.min(d.l * (s1 < 0.5 ? 0.95 : 0.45), 7), dep = s1 < 0.7 ? 1.9 : 1.2, dx = -d.nz, dz = d.nx, x = d.x + (d.nx * dep) / 2, z = d.z + (d.nz * dep) / 2, wood = [PLAIN, 0.4, 1, 1], white = [218, 216, 210];
  m.box(x, lo - 0.3, z, w, floor - lo + 0.28, dep, dx, dz, wood, [150, 146, 138]);
  m.box(d.x + d.nx * (dep + 0.3), lo - 0.3, d.z + d.nz * (dep + 0.3), 1.3, (floor - lo) / 2 + 0.3, 0.6, dx, dz, wood, [158, 154, 148]);
  const A = (a, o) => [x + dx * a * (w / 2) + d.nx * o * (dep / 2), z + dz * a * (w / 2) + d.nz * o * (dep / 2)], ring = [...A(-1, 1), ...A(1, 1), ...A(1, -1), ...A(-1, -1)];
  if (s2 > 0.85) return ring;
  const y = floor + 2.45; for (const s of w > 4.5 ? [-1, -0.33, 0.33, 1] : [-1, 1]) m.box(x + dx * s * (w / 2 - 0.12) + d.nx * (dep / 2 - 0.12), floor - 0.05, z + dz * s * (w / 2 - 0.12) + d.nz * (dep / 2 - 0.12), 0.14, 2.5, 0.14, dx, dz, wood, white);
  m.box(x, y, z, w + 0.4, 0.16, dep + 0.3, dx, dz, wood, white, true);
  const P = (a, o, yy) => [d.x + dx * a + d.nx * o, yy, d.z + dz * a + d.nz * o], h = w / 2 + 0.25;
  m.face([P(-h, dep + 0.2, y + 0.16), P(h, dep + 0.2, y + 0.16), P(h, 0, y + 0.75), P(-h, 0, y + 0.75)], [SHINGLE, 0.3, 1, 1], roof);
  return ring;
}

/** Kenosha's red north pier light, about 15 m tall. */
function lighthouse(m, x, y, z) {
  const red = [168, 34, 30], p = [PLAIN, 0.1, 1, 1], dark = [40, 38, 38];
  m.tube(x, y - 1, z, 3.4, 3.4, 1.6, p, [158, 154, 146], 24); m.tube(x, y + 0.6, z, 2.35, 1.6, 10, p, red, 24);
  m.tube(x, y + 10.6, z, 1.6, 2.4, 0.5, p, red, 24); m.tube(x, y + 11.1, z, 2.4, 2.4, 0.12, p, dark, 24); m.tube(x, y + 12.05, z, 2.35, 2.35, 0.06, p, dark, 24);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283; m.box(x + Math.cos(a) * 2.35, y + 11.1, z + Math.sin(a) * 2.35, 0.05, 1, 0.05, 1, 0, p, dark); }
  const o = m.n; m.v(x, y + 11.2, z, 0, 1, 0, 0, 0, p, dark); for (let k = 0; k <= 24; k++) { m.v(x + Math.cos(k / 3.8197) * 2.4, y + 11.2, z + Math.sin(k / 3.8197) * 2.4, 0, 1, 0, 0, 0, p, dark); if (k) m.tri(o, o + k + 1, o + k); }
  m.tube(x, y + 11.2, z, 1.15, 1.15, 0.7, p, red, 16); m.tube(x, y + 11.9, z, 1.1, 1.1, 1.5, [LAMP, 0, 1, 1], [255, 226, 170], 16); m.tube(x, y + 13.4, z, 1.35, 0.1, 1.1, p, red, 16); m.tube(x, y + 14.4, z, 0.16, 0.16, 0.5, p, dark, 8);
  m.box(x + 2.3, y + 0.6, z, 0.12, 2.1, 1, 1, 0, p, [120, 24, 22]);
}

/** Which delivered building model fits this footprint, if any. The size on the map decides, stretched only a little. `lo`/`hi` limit the stretch, `h` the mapped height, `fill` how much of its box the footprint covers, `wing` where an L-shaped model's front wing starts, across and front to back. */
const LOOSE = { lo: 0.77, hi: 1.28, fill: 0.8 };
export const FITS = {
  bungalow: { kinds: ['house'], h: [0, 5.4], ...LOOSE }, two_flat: { kinds: ['house', 'apartment'], h: [5.4, 11] }, frame_house: { kinds: ['house'], h: [5.4, 11], ...LOOSE }, frame_house_2: { kinds: ['house'], h: [5.4, 11], ...LOOSE },
  ranch_house: { kinds: ['house'], h: [0, 5.4], ...LOOSE }, cape_cod: { kinds: ['house'], h: [0, 5.4], ...LOOSE }, cottage: { kinds: ['house'], h: [0, 5.4], ...LOOSE },
  house_l_ranch: { kinds: ['house'], h: [0, 5.4], lo: 0.76, hi: 1.28, fill: 0.62, wing: [0.56, 0.56], yard: [4.3, 7.6, 1] },
  // yard: the garage door (metres to the side and forward) and the front wall beside it. back: the wing points away from the street.
  house_l_shallow: { kinds: ['house'], h: [0, 5.4], lo: 0.76, hi: 1.28, fill: 0.62, wing: [0.5, 0.7], yard: [4.4, 8.3, 3.5] }, house_l_back: { kinds: ['house'], h: [0, 5.4], lo: 0.76, hi: 1.28, fill: 0.62, wing: [0.5, 0.6], back: true },
  // step: a small corner is missing at the front and the opposite one at the back.
  house_notch_back: { kinds: ['house'], h: [0, 5.4], lo: 0.76, hi: 1.28, fill: 0.62, wing: [0.4, 0.7], back: true }, house_step: { kinds: ['house'], h: [0, 5.4], lo: 0.76, hi: 1.28, fill: 0.62, wing: [0.4, 0.8], step: true }, house_two_storey_notch: { kinds: ['house'], h: [5.4, 11], lo: 0.76, hi: 1.28, fill: 0.62, wing: [0.5, 0.8] },
  ranch_narrow: { kinds: ['house'], h: [0, 5.4], ...LOOSE }, mobile_home: { kinds: ['house'], h: [0, 5.4], ...LOOSE }, house_two_storey_small: { kinds: ['house'], h: [5.4, 11], ...LOOSE },
  shed_wide: { kinds: ['garage'], h: [0, 6], lo: 0.72, hi: 1.35, fill: 0.8 }, shed_small: { kinds: ['garage'], h: [0, 5], lo: 0.7, hi: 1.4, fill: 0.8 }, garage_long: { kinds: ['garage'], h: [0, 6], lo: 0.72, hi: 1.35, fill: 0.8 }, barn: { kinds: ['barn'], lo: 0.6, hi: 1.5, fill: 0.75 },
  house_square: { kinds: ['house'], h: [0, 5.4], ...LOOSE }, cottage_wide: { kinds: ['house'], h: [0, 5.4], ...LOOSE }, cottage_deep: { kinds: ['house'], h: [0, 5.4], ...LOOSE }, cottage_small: { kinds: ['house'], h: [0, 5.4], ...LOOSE },
  house_two_storey_square: { kinds: ['house'], h: [5.4, 11], ...LOOSE }, house_two_storey_deep: { kinds: ['house'], h: [5.4, 11], ...LOOSE }, apartment_low: { kinds: ['apartment'], h: [0, 6.5], lo: 0.72, hi: 1.35, fill: 0.75 },
  shop_wide: { kinds: ['retail'], h: [0, 6.5], lo: 0.72, hi: 1.35, fill: 0.72 }, shop_deep: { kinds: ['retail'], h: [0, 6.5], lo: 0.72, hi: 1.35, fill: 0.72 }, shop_narrow: { kinds: ['retail'], h: [0, 6.5], lo: 0.72, hi: 1.35, fill: 0.72 }, apartment_row: { kinds: ['apartment'], h: [0, 6.5], lo: 0.72, hi: 1.35, fill: 0.72 }, apartment_long: { kinds: ['apartment'], h: [6.5, 11], lo: 0.72, hi: 1.35, fill: 0.72 },
  warehouse: { kinds: ['industrial', 'retail'], lo: 0.7, hi: 1.4, fill: 0.8 }, big_box: { kinds: ['retail', 'industrial'], lo: 0.7, hi: 1.4, fill: 0.75 },
  ranch_wide: { kinds: ['house'], h: [0, 5.4], ...LOOSE }, bungalow_deep: { kinds: ['house'], h: [0, 5.4], ...LOOSE }, apartment_two_storey: { kinds: ['apartment'], h: [4.5, 8.5], ...LOOSE },
  house_two_storey_wide: { kinds: ['house'], h: [5.4, 11], ...LOOSE }, shop_box: { kinds: ['retail'], h: [0, 7], lo: 0.72, hi: 1.35, fill: 0.8 }, strip_mall: { kinds: ['retail'], h: [0, 7], lo: 0.72, hi: 1.35, fill: 0.8 },
  garage: { kinds: ['garage'], h: [0, 6], lo: 0.72, hi: 1.35, fill: 0.8 }, garage_two_car: { kinds: ['garage'], h: [0, 6], lo: 0.72, hi: 1.35, fill: 0.8 }, shed: { kinds: ['garage'], h: [0, 5], lo: 0.7, hi: 1.4, fill: 0.8 }, shop_single: { kinds: ['retail'], h: [0, 6.5], lo: 0.75, hi: 1.3 }, storefront: { kinds: ['retail'], h: [0, 11] }, tavern: { kinds: ['retail', 'apartment'], lo: 0.75, hi: 1.3, fill: 0.78, corner: true },
  church: { kinds: ['church'], lo: 0.72, hi: 1.6, fill: 0.62 }, school: { kinds: ['school'], lo: 0.7, hi: 1.4, fill: 0.72 }, factory: { kinds: ['industrial'], lo: 0.72, hi: 1.4, fill: 0.8 },
};
const SHARE = { house: 0.99, garage: 0.99, retail: 0.95, apartment: 0.95 }; // the rest keep the generated shape, for variety
const STEEP = 1.3;   // metres a lot may fall from its highest to its lowest corner

/** The concrete under a model on a slope: the walls of the footprint, a little inside the eaves, from below the lowest ground up to the floor. */
export function foundation(m, ring, fit) {
  if (fit.low == null || fit.y - fit.low < 0.06) return;
  const n = ring.length, turn = ringArea(ring) < 0 ? -1 : 1, IN = 0.4, side = (i) => { const j = (i + 2) % n, dx = ring[j] - ring[i], dz = ring[j + 1] - ring[i + 1], l = Math.hypot(dx, dz) || 1; return [-dz / l * turn, dx / l * turn]; };
  const p = []; for (let i = 0; i < n; i += 2) { const [ax, az] = side((i + n - 2) % n), [bx, bz] = side(i), k = IN / Math.max(0.5, 1 + ax * bx + az * bz); p.push([ring[i] + (ax + bx) * k, ring[i + 1] + (az + bz) * k]); }
  if (turn > 0) p.reverse();
  p.forEach((a, i) => { const b = p[(i + 1) % p.length]; m.face([[a[0], fit.low - 0.3, a[1]], [b[0], fit.low - 0.3, b[1]], [b[0], fit.y + 0.02, b[1]], [a[0], fit.y + 0.02, a[1]]], [PLAIN, 0, 1, 1], [150, 147, 141]); });
}

/** How well an L with its front wing on one side (1 or -1) covers the footprint, 0 to 1. `at` turns box fractions into a point. */
function covers(p, wing, side, at, step) {
  let same = 0; for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) { const u = (i + 0.5) / 14, v = (j + 0.5) / 14, [x, z] = at(side > 0 ? u : 1 - u, v); if (inside(x, z, p) === ((v < wing[1] || u > wing[0]) && !(step && u > 1 - wing[0] && v < 1 - wing[1]))) same++; }
  return same / 196;
}
export function fitModel(b, H, toRoad, seed, sizes, atCorner) {
  if (!toRoad || !sizes) return null; const p = b.ring, n = p.length; let best = 0, nx = 0, nz = 0, lo = Infinity, hi = -Infinity;
  const flip = ringArea(p) < 0 ? -1 : 1;
  for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, dx = p[j] - p[i], dz = p[j + 1] - p[i + 1], l = Math.hypot(dx, dz) || 1, dot = ((dz * toRoad[0] - dx * toRoad[1]) / l) * flip; if (dot > 0.8 && l * dot > best) { best = l * dot; nx = (dz / l) * flip; nz = (-dx / l) * flip; } const h = H(p[i], p[i + 1]); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  if (!best || hi - lo > STEEP) return null;
  let a0 = Infinity, a1 = -Infinity, d0 = Infinity, d1 = -Infinity; for (let i = 0; i < n; i += 2) { const a = p[i] * nz - p[i + 1] * nx, d = p[i] * nx + p[i + 1] * nz; a0 = Math.min(a0, a); a1 = Math.max(a1, a); d0 = Math.min(d0, d); d1 = Math.max(d1, d); }
  const w = a1 - a0, d = d1 - d0, fill = Math.abs(ringArea(p)) / (w * d);
  if ((seed % 1000) / 1000 > (SHARE[b.kind] ?? 1)) return null;
  const a = (a0 + a1) / 2, c = (d0 + d1) / 2, ok = [];
  // The floor lies at the ground in front, where the door and the driveway are. Behind, the house stands in the slope or on its foundation.
  const front = (H(a0 * nz + d1 * nx, -a0 * nx + d1 * nz) + H(a1 * nz + d1 * nx, -a1 * nx + d1 * nz)) / 2, y = Math.max(hi - 0.6, Math.min(hi, front + 0.05));
  for (const [name, f] of Object.entries(FITS)) {
    const m = sizes[name]; if (!m || !f.kinds.includes(b.kind) || f.h && b.h && (b.h < f.h[0] || b.h > f.h[1]) || fill < (f.fill || 0.86)) continue;
    const sx = w / m[0], sz = d / m[2]; if (Math.min(sx, sz) < (f.lo || 0.84) || Math.max(sx, sz) > (f.hi || 1.18)) continue;
    let mirror = false; if (f.wing) { const at = (u, v) => { const e = a0 + u * w, o = d0 + v * d; return [e * nz + o * nx, -e * nx + o * nz]; }, turn = f.back ? (u, v) => at(u, 1 - v) : at, R = covers(p, f.wing, 1, turn, f.step), L = covers(p, f.wing, -1, turn, f.step); if (Math.max(R, L) < 0.86 || fill > 0.9) continue; mirror = L > R; }
    if (f.corner && !atCorner?.(a1 * nz + (d1 - 4) * nx, -a1 * nx + (d1 - 4) * nz, nz, -nx)) continue;
    ok.push({ name, seed, mirror, wing: !!f.wing, yard: f.yard, x: a * nz + c * nx, y, low: lo, z: -a * nx + c * nz, h: Math.atan2(nx, nz), s: [sx, Math.min(1.25, Math.max(1, Math.min(sx, sz))), sz] });
  }
  const fits = ok.some((m) => m.wing) ? ok.filter((m) => m.wing) : ok; // an L-shaped lot gets the L-shaped house
  return fits.length ? fits[Math.floor(seed / 1000) % fits.length] : null;
}
