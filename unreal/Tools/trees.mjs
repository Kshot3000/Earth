// Grows the trees as real geometry, twigs and all: Nanite draws them, so there are no flat pictures of leaves.
//   node unreal/Tools/trees.mjs     writes build/unreal/trees/tree_<kind>_<variant>[_bare].glb
// Kinds are those of the tile files: 0 street maple, 1 tall elm, 2 spruce, 3 pine. Metres, y up.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { glb } from '../../tools/unreal/glb.mjs';
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../build/unreal/trees'); fs.mkdirSync(out, { recursive: true });
const rng = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const frame = (d) => { const x = unit(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)); return [x, cross(d, x)]; };
const lean = (d, tilt, turn) => { const [x, z] = frame(d); return unit(add(add([d[0] * Math.cos(tilt), d[1] * Math.cos(tilt), d[2] * Math.cos(tilt)], x, Math.sin(tilt) * Math.cos(turn)), z, Math.sin(tilt) * Math.sin(turn))); };

class Mesh {
  constructor(name, material) { this.name = name; this.material = material; this.p = []; this.n = []; this.i = []; }
  /** A bent tube through points with their radii. */
  tube(pts, rad, sides) {
    const start = this.p.length / 3; let [x] = frame(unit(add(pts[1], pts[0], -1)));
    pts.forEach((q, k) => {
      const d = unit(add(pts[Math.min(k + 1, pts.length - 1)], pts[Math.max(k - 1, 0)], -1)), z = unit(cross(d, x)); x = cross(z, d);
      for (let s = 0; s < sides; s++) { const t = (s / sides) * 6.28318, n = add([x[0] * Math.cos(t), x[1] * Math.cos(t), x[2] * Math.cos(t)], z, Math.sin(t)); this.p.push(...add(q, n, rad[k])); this.n.push(...n); }
    });
    for (let k = 0; k + 1 < pts.length; k++) for (let s = 0; s < sides; s++) { const a = start + k * sides + s, b = start + k * sides + ((s + 1) % sides); this.i.push(a, a + sides, b, b, a + sides, b + sides); }
  }
  /** A leaf or a needle tuft: a folded diamond. */
  leaf(at, dir, side, len, wide, n) {
    const o = this.p.length / 3, mid = add(at, dir, len * 0.45);
    for (const q of [at, add(mid, side, wide / 2), add(at, dir, len), add(mid, side, -wide / 2)]) { this.p.push(...q); this.n.push(...n); }
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  out() { return { name: this.name, material: this.material, pos: new Float32Array(this.p), nor: new Float32Array(this.n), idx: new Uint32Array(this.i) }; }
}

function branch(r, from, dir, len, rad, parts, wander, rise) {
  const pts = [from], rads = [rad]; let d = dir;
  for (let k = 1; k <= parts; k++) { d = unit([d[0] + (r() - 0.5) * wander, d[1] + (r() - 0.5) * wander + rise, d[2] + (r() - 0.5) * wander]); pts.push(add(pts[k - 1], d, len / parts)); rads.push(rad * (1 - 0.72 * (k / parts))); }
  return { pts, rads, at: (t) => { const f = Math.min(t * parts, parts - 1e-4), k = Math.floor(f), g = f - k; return { p: add(pts[k], add(pts[k + 1], pts[k], -1), g), r: rads[k] + (rads[k + 1] - rads[k]) * g, d: unit(add(pts[k + 1], pts[k], -1)) }; } };
}

/** Trunk, limbs, branches, twigs, twig ends. `o` holds what makes a species. */
function broadleaf(seed, o, leaves) {
  const r = rng(seed), leafy = rng(seed + 99), wood = new Mesh('wood', 'bark'), green = new Mesh('leaves', 'leaf'), centre = [0, o.height * 0.62, 0];
  const sides = [10, 7, 5, 3, 3], parts = [9, 7, 5, 3, 2];
  const grow = (from, dir, len, rad, level) => {
    const b = branch(r, from, dir, len, rad, parts[level], [0.1, 0.3, 0.38, 0.45, 0.4][level], [0.02, o.rise, o.rise * 0.7, 0.03, 0.02][level]); wood.tube(b.pts, b.rads, sides[level]);
    if (level === 4) { if (leaves) for (let k = 0; k < 5; k++) { const e = b.at(0.25 + k * 0.18), dn = lean(e.d, 0.7 + leafy() * 0.6, leafy() * 6.28), n = unit(add(unit(add(e.p, centre, -1)), [0, 0.6, 0])); green.leaf(e.p, unit([dn[0], dn[1] - 0.25, dn[2]]), frame(dn)[0], o.leaf * (0.8 + leafy() * 0.5), o.leaf * 0.72, n); } return; }
    const n = o.kids[level], first = level ? 0.22 : o.clear; let turn = r() * 6.28;
    for (let k = 0; k < n; k++) {
      const u = (k + r() * 0.6) / n, t = first + (1 - first) * u, e = b.at(Math.min(t, 0.985)); turn += 2.4 + (r() - 0.5) * 0.7;
      const l = level ? len * o.ratio * (1.15 - 0.6 * u) * (0.75 + r() * 0.5) : o.reach * (level === 0 ? 0.62 + 0.55 * Math.sin(Math.PI * Math.min(1, 0.18 + u * 0.8)) : 1) * (0.8 + r() * 0.35);
      grow(e.p, lean(e.d, (level ? 0.75 : o.spread * (1.1 - 0.65 * u)) * (0.8 + r() * 0.4), turn), l, Math.min(e.r * 0.72, [0, 0.085, 0.03, 0.011, 0.005][level + 1] * (0.8 + r() * 0.4) * o.height / 11), level + 1);
    }
  };
  grow([0, -0.35, 0], unit([(r() - 0.5) * 0.06, 1, (r() - 0.5) * 0.06]), o.height * 0.82, o.height * 0.0185, 0);
  // the flare where the trunk meets the ground
  wood.tube([[0, -0.3, 0], [0, 0.12, 0], [0, 0.5, 0]], [o.height * 0.032, o.height * 0.0245, o.height * 0.0175], 10);
  return leaves ? [wood.out(), green.out()] : [wood.out()];
}

function conifer(seed, o) {
  const r = rng(seed), wood = new Mesh('wood', 'bark'), green = new Mesh('needles', 'needle'), H = o.height;
  wood.tube([[0, -0.3, 0], [0, 0.3, 0], [0.03, H * 0.5, 0.02], [0, H, 0]], [H * 0.02, H * 0.0155, H * 0.009, 0.012], 9);
  const tuft = (p, d, len) => { for (let k = 0; k < o.tuft; k++) { const v = lean(d, 0.45 + r() * 0.5, r() * 6.28), n = unit([v[0] * 0.6 + p[0] * 0.25, 0.75, v[2] * 0.6 + p[2] * 0.25]); green.leaf(p, v, frame(v)[0], len * (0.8 + r() * 0.5), len * o.fat, n); } };
  for (let y = H * o.clear, turn = 0; y < H * 0.985; y += H * o.step * (1.2 - 0.6 * (y / H))) {
    const u = (y - H * o.clear) / (H * (1 - o.clear)), L = o.width * (o.round ? Math.sin(Math.PI * Math.min(1, 0.22 + u * 0.75)) : 1 - u * 0.95) * (0.82 + r() * 0.3) + 0.12, n = o.whorl;
    turn += 0.9; for (let k = 0; k < n; k++) {
      const a = turn + (k / n) * 6.28 + (r() - 0.5) * 0.5, d = unit([Math.cos(a), o.pitch * (1 - u) + 0.5 * u, Math.sin(a)]), b = branch(r, [0, y + (r() - 0.5) * H * 0.02, 0], d, L, 0.012 + L * 0.012, 5, 0.12, 0.035); wood.tube(b.pts, b.rads, 4);
      const m = Math.max(3, Math.round(L / o.gap)); for (let j = 1; j <= m; j++) { const e = b.at(j / m), w = L * 0.36 * (1.1 - 0.75 * (j / m)) + 0.1; for (const s of [-1, 1]) { const side = unit(add(e.d, frame(e.d)[0], s * 1.15)), c = Math.max(1, Math.round(w / o.gap)); for (let q = 1; q <= c; q++) tuft(add(add(e.p, side, (w * q) / c), [0, -0.05 * (w * q) / c, 0]), side, o.needle); } tuft(e.p, e.d, o.needle); }
    }
  }
  return [wood.out(), green.out()];
}

const MAPLE = { height: 11, clear: 0.24, spread: 0.95, reach: 4.4, ratio: 0.47, rise: 0.07, kids: [15, 9, 8, 6], leaf: 0.17 }, ELM = { height: 14.5, clear: 0.3, spread: 0.7, reach: 5.2, ratio: 0.45, rise: 0.05, kids: [16, 9, 8, 6], leaf: 0.17 };
const SPRUCE = { height: 11, clear: 0.05, step: 0.03, width: 2.3, whorl: 7, pitch: -0.18, gap: 0.21, tuft: 7, needle: 0.2, fat: 0.24 }, PINE = { height: 13, clear: 0.28, step: 0.05, width: 2.7, whorl: 6, pitch: 0.12, gap: 0.26, tuft: 11, needle: 0.27, fat: 0.13, round: true };
const save = (name, parts) => { fs.writeFileSync(path.join(out, name + '.glb'), glb(parts)); console.log(name, parts.map((m) => `${m.name} ${m.idx.length / 3}`).join(', ')); };
for (let v = 0; v < 3; v++) {
  for (const [k, o] of [[0, MAPLE], [1, ELM]]) { save(`tree_${k}_${v}`, broadleaf(11 + v * 7 + k * 50, o, true)); save(`tree_${k}_${v}_bare`, broadleaf(11 + v * 7 + k * 50, o, false)); }
  save(`tree_2_${v}`, conifer(3 + v, SPRUCE)); save(`tree_3_${v}`, conifer(23 + v, PINE));
}
