// Lays flat road markings on the ground: cuts them along the edges of the ground's triangles, so they follow every slope exactly.
import { sampler } from '../../src/worker/dem.js';

const LIFT = 0.015, PAINTED = 23; // metres above the asphalt; the facade material's plain painted surface

/** Splits a convex outline where f crosses whole numbers. Calls back with each piece and the number below it. */
function slice(poly, f, done) {
  const v = poly.map(f), lo = Math.floor(Math.min(...v) + 1e-7), hi = Math.ceil(Math.max(...v) - 1e-7);
  if (hi - lo <= 1) { done(poly, lo); return; }
  for (let k = lo; k < hi; k++) { const p = cut(cut(poly, (q) => f(q) - k), (q) => k + 1 - f(q)); if (p.length > 2) done(p, k); }
}
function cut(poly, side) {
  const out = [];
  poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], sa = side(a), sb = side(b); if (sa >= 0) out.push(a); if ((sa > 0 && sb < 0) || (sa < 0 && sb > 0)) { const u = sa / (sa - sb); out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); } });
  return out;
}
const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };

/** marks: { pos: x and z pairs, col: four bytes a point, idx }. grid, size, cells: the ground of this tile. */
export function drape({ pos, col, idx }, grid, size, cells) {
  const H = sampler(grid, size), k = cells / size, out = { pos: [], nor: [], uv: [], info: [], col: [], idx: [] };
  for (let t = 0; t < idx.length; t += 3) {
    const tri = [0, 1, 2].map((i) => [pos[idx[t + i] * 2], pos[idx[t + i] * 2 + 1]]), c = idx[t] * 4;
    slice(tri, (p) => p[0] * k, (a, i) => { if (i < 0 || i >= cells) return; slice(a, (p) => p[1] * k, (b, j) => { if (j < 0 || j >= cells) return; slice(b, (p) => (p[0] + p[1]) * k, (piece) => {
      const A = area(piece); if (Math.abs(A) < 1e-5) return; if (A > 0) piece = [...piece].reverse(); // seen from above
      const o = out.pos.length / 3, [p, q, r] = piece.map((v) => [v[0], H(v[0], v[1]), v[1]]);
      const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], w = [r[0] - p[0], r[1] - p[1], r[2] - p[2]]; let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n); n = l > 1e-9 ? n.map((v) => v / l) : [0, 1, 0];
      for (const v of piece) { out.pos.push(v[0], H(v[0], v[1]) + LIFT, v[1]); out.nor.push(...n); out.uv.push(v[0], v[1]); out.info.push(PAINTED, 0, 0, 0); out.col.push(col[c], col[c + 1], col[c + 2]); }
      for (let m = 2; m < piece.length; m++) out.idx.push(o, o + m - 1, o + m);
    }); }); });
  }
  return { pos: new Float32Array(out.pos), nor: new Float32Array(out.nor), uv: new Float32Array(out.uv), info: new Float32Array(out.info), col: new Uint8Array(out.col), idx: new Uint32Array(out.idx) };
}
