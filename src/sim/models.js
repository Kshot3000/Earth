// Vehicle and aircraft models. Anything in models/manifest.json replaces the built-in shape.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lit, lamp, modelMaterial } from '../render/materials.js';
import { DELIVERED } from '../render/furniture.js';
import { personGeometry } from './people.js';
import { FITS } from '../worker/buildings.js';

const std = (o) => new THREE.MeshStandardMaterial(o);
export const MAT = {
  paint: lit(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.06 }), 'paint', { color: 'diffuseColor.rgb*=1.-.25*smoothstep(.55,.8,texture2D(uNoise,vW.xz*.4+vW.y).g)*.4;' }),
  glass: lit(std({ color: 0x0a0d10, roughness: 0.05, metalness: 0.5 }), 'glass'), trim: lit(std({ color: 0x17181a, roughness: 0.6 }), 'trim'), tire: lit(std({ color: 0x101011, roughness: 0.92 }), 'tire'),
  window: lit(std({ color: 0x0b1013, roughness: 0.04, metalness: 0.45, transparent: true, depthWrite: false }), 'window', { color: 'diffuseColor.a=mix(.7,.96,pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.));' }), pane: lit(std({ color: 0x0a0d10, roughness: 0.04, metalness: 0.3, transparent: true, opacity: 0.35, depthWrite: false }), 'pane'), // glass on models that have an interior
  rim: lit(std({ color: 0xa8abb0, roughness: 0.3, metalness: 0.85 }), 'rim'), light_front: lamp(std({ color: 0xdfe6ea, roughness: 0.15, emissive: 0xfff1d6, emissiveIntensity: 0.05 }), 'lamp-front'), light_rear: lamp(std({ color: 0x5a0808, roughness: 0.25, emissive: 0xff1408, emissiveIntensity: 0.05 }), 'lamp-rear'),
};
export const setHeadlights = (night) => { MAT.light_front.emissiveIntensity = 0.05 + night * 9; MAT.light_rear.emissiveIntensity = 0.08 + night * 2.2; };
export const COLORS = [0xdcdedf, 0x16181a, 0x8b9094, 0x55595e, 0x7a1518, 0x1f3a5f, 0x2f4a38, 0xb8b2a4, 0x3c4650, 0xc4c8cc, 0x5b2a20, 0xf0f0ee];

// profile stations: z from rear to front, half width, sill height, belt height, roof height (0 = no cabin), roof half width
const SHAPES = {
  sedan: { L: 4.75, W: 0.92, wb: 2.8, wr: 0.33, top: [[-2.36, 0.62, 0.72, 0], [-2.2, 0.86, 0.94, 0], [-1.55, 0.91, 1.0, 0], [-0.75, 0.92, 0.98, 1.4], [0.25, 0.92, 0.96, 1.43], [1.0, 0.92, 0.95, 0], [1.9, 0.88, 0.84, 0], [2.2, 0.8, 0.72, 0], [2.36, 0.62, 0.6, 0]] },
  suv: { L: 4.8, W: 0.96, wb: 2.85, wr: 0.37, top: [[-2.38, 0.76, 0.98, 0], [-2.28, 0.92, 1.1, 0], [-2.0, 0.95, 1.12, 1.7], [-0.9, 0.96, 1.1, 1.76], [0.35, 0.96, 1.08, 1.73], [1.08, 0.96, 1.07, 0], [1.95, 0.92, 0.98, 0], [2.25, 0.85, 0.82, 0], [2.38, 0.68, 0.7, 0]] },
  pickup: { L: 5.8, W: 0.99, wb: 3.6, wr: 0.4, bed: true, top: [[-2.88, 0.95, 1.12, 0], [-2.8, 0.98, 1.16, 0], [-0.72, 0.98, 1.16, 0], [-0.55, 0.98, 1.16, 1.8], [0.75, 0.98, 1.13, 1.82], [1.5, 0.98, 1.12, 0], [2.5, 0.95, 1.06, 0], [2.78, 0.88, 0.9, 0], [2.9, 0.75, 0.74, 0]] },
  hatchback: { L: 4.1, W: 0.89, wb: 2.6, wr: 0.32, top: [[-2.05, 0.7, 0.86, 0], [-1.95, 0.86, 1.0, 0], [-1.55, 0.89, 1.02, 1.42], [-0.6, 0.89, 0.99, 1.5], [0.35, 0.89, 0.97, 1.46], [1.05, 0.89, 0.95, 0], [1.65, 0.84, 0.85, 0], [1.95, 0.74, 0.7, 0], [2.05, 0.6, 0.6, 0]] },
  van: { L: 5.9, W: 1.0, wb: 3.7, wr: 0.36, panel: true, top: [[-2.95, 0.94, 1.2, 2.45], [-2.8, 1.0, 1.2, 2.5], [0.9, 1.0, 1.2, 2.5], [1.5, 1.0, 1.15, 2.2], [2.2, 0.99, 1.12, 0], [2.7, 0.93, 0.95, 0], [2.95, 0.78, 0.7, 0]] },
  bus: { L: 11.8, W: 1.27, wb: 6.2, wr: 0.48, top: [[-5.9, 1.22, 1.25, 2.95], [-5.7, 1.27, 1.25, 3.0], [5.6, 1.27, 1.25, 3.0], [5.88, 1.2, 1.25, 2.9], [5.9, 1.1, 0.8, 0]] },
};
function soup() { const p = [], n = []; const tri = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...q); if (l < 1e-9) return; for (const w of [a, b, c]) { p.push(...w); n.push(q[0] / l, q[1] / l, q[2] / l); } }; return { quad: (a, b, c, d) => { tri(a, b, c); tri(a, c, d); }, tri, get: () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return p.length ? smooth(g) : null; } }; }
function smooth(g, cos = 0.72) { // average normals between faces that nearly agree
  const p = g.attributes.position.array, n = g.attributes.normal.array, m = new Map(), key = (i) => `${Math.round(p[i] * 500)},${Math.round(p[i + 1] * 500)},${Math.round(p[i + 2] * 500)}`; for (let i = 0; i < p.length; i += 3) { const k = key(i); (m.get(k) || m.set(k, []).get(k)).push(i); }
  const o = new Float32Array(n.length); for (const l of m.values()) for (const i of l) { let x = 0, y = 0, z = 0; for (const j of l) if (n[i] * n[j] + n[i + 1] * n[j + 1] + n[i + 2] * n[j + 2] > cos) { x += n[j]; y += n[j + 1]; z += n[j + 2]; } const q = Math.hypot(x, y, z) || 1; o[i] = x / q; o[i + 1] = y / q; o[i + 2] = z / q; } g.setAttribute('normal', new THREE.BufferAttribute(o, 3)); return g;
}
const strip = (g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; };
const box = (w, h, d, x, y, z) => strip(new THREE.BoxGeometry(w, h, d).translate(x, y, z));

function loft(s) {
  const paint = soup(), glass = soup(), trim = [], front = [], rear = [], T = s.top, sill = s.wr * 0.72; // evenly add stations so wheel arches can be cut
  const st = []; for (let i = 0; i < T.length - 1; i++) { const m = Math.max(1, Math.ceil((T[i + 1][0] - T[i][0]) / 0.16)); for (let k = 0; k < m; k++) st.push([...T[i].map((v, j) => v + (T[i + 1][j] - v) * (k / m)), i, k === 0]); } st.push([...T[T.length - 1], T.length - 1, true]);
  const arch = (z) => { let y = sill; for (const c of [-s.wb / 2, s.wb / 2]) { const d = Math.abs(z - c), R = s.wr * 1.18; if (d < R) y = Math.max(y, s.wr + Math.sqrt(R * R - d * d)); } return y; };
  const ring = (q) => { const [z, w, belt] = q, a = Math.min(arch(z), belt - 0.08), mid = a + (belt - a) * 0.55; return [[w * 0.94, a, z], [w, mid, z], [w * 0.985, belt - 0.06, z], [w * 0.93, belt, z], [w * 0.45, belt + 0.03, z], [0, belt + 0.035, z]]; };
  for (const f of [1, -1]) { const fl = (p) => [p[0] * f, p[1], p[2]], q4 = (a, b, c, d, o = paint) => (f > 0 ? o.quad(fl(a), fl(b), fl(c), fl(d)) : o.quad(fl(d), fl(c), fl(b), fl(a)));
    for (let i = 0; i < st.length - 1; i++) { const a = ring(st[i]), b = ring(st[i + 1]); for (let k = 0; k < 5; k++) q4(b[k], a[k], a[k + 1], b[k + 1]); }
    for (const [e, d] of [[0, -1], [st.length - 1, 1]]) { const r = ring(st[e]); for (let k = 0; k < 5; k++) { const c0 = [0, r[k][1], r[k][2]], c1 = [0, r[k + 1][1], r[k + 1][2]]; d > 0 ? q4(r[k], r[k + 1], c1, c0) : q4(c0, c1, r[k + 1], r[k]); } }
    for (let i = 0; i < T.length - 1; i++) { const A = T[i], B = T[i + 1]; if (!A[3] && !B[3]) continue; const at = (t) => { const w = t[1] * 0.93, has = t[3] > 0; return { b: [w, t[2], t[0]], c: [0, t[2] + 0.035, t[0]], t: has ? [w * 0.8, t[3] - 0.05, t[0]] : null, e: has ? [w * 0.72, t[3], t[0]] : null, m: has ? [0, t[3] + 0.03, t[0]] : null }; }, a = at(A), b = at(B);
      if (a.t && b.t) { q4(b.t, a.t, a.e, b.e); q4(b.e, a.e, a.m, b.m); if (s.panel && B[0] < 1) q4(b.b, a.b, a.t, b.t); else { const g = (p, q, u) => p.map((v, k) => v + (q[k] - v) * u), P = 0.045 / Math.max(0.2, B[0] - A[0]); q4(g(b.b, a.b, P), g(b.b, a.b, 1 - P), g(b.t, a.t, 1 - P), g(b.t, a.t, P), glass); q4(b.b, g(b.b, a.b, P), g(b.t, a.t, P), b.t); q4(g(b.b, a.b, 1 - P), a.b, a.t, g(b.t, a.t, 1 - P)); } }
      else if (a.t) { q4(b.b, a.b, a.t, b.b); q4(b.b, a.t, a.e, b.b); q4(b.c, b.b, a.e, a.m, glass); } else { q4(b.b, a.b, b.t, b.t); q4(b.t, a.b, b.e, b.e); q4(a.b, a.c, b.m, b.e, glass); } }
    if (T[0][3]) { const w = T[0][1] * 0.93, z = T[0][0]; q4([0, T[0][2], z - 0.005], [0, T[0][3], z - 0.005], [w * 0.75, T[0][3], z - 0.005], [w, T[0][2], z - 0.005], s.panel ? paint : glass); }
    const zf = s.L / 2, zr = -s.L / 2, hf = T[T.length - 1][2] - 0.1, hr = T[0][2] - 0.12, wf = T[T.length - 2][1]; front.push(box(0.34, 0.13, 0.12, f * (wf - 0.24), hf + 0.05, zf - 0.09)); rear.push(box(s.panel ? 0.12 : 0.3, s.panel ? 0.4 : 0.14, 0.1, f * (T[1][1] - 0.2), hr, zr + 0.06)); trim.push(box(0.17, 0.12, 0.09, f * (s.W + 0.09), T[Math.max(0, T.length - 5)][2] + 0.08, 0.72));
  }
  trim.push(box(s.W * 1.82, 0.12, s.L * 0.9, 0, sill + 0.03, 0), box(s.W * 1.5, 0.17, 0.12, 0, sill + 0.13, s.L / 2 - 0.02), box(s.W * 1.6, 0.17, 0.12, 0, sill + 0.13, -s.L / 2 + 0.02), box(s.W * 0.9, 0.16, 0.06, 0, T[T.length - 1][2] - 0.08, s.L / 2 + 0.005));
  if (s.bed) trim.push(box(1.66, 0.04, 2.0, 0, 1.2, -1.78));
  const R = s.wr, wheel = (x, z) => ({ x: x * (s.W - 0.12), y: R, z });
  return { parts: { paint: paint.get(), glass: glass.get(), trim: mergeGeometries(trim), light_front: mergeGeometries(front), light_rear: mergeGeometries(rear) }, wheel: wheelParts(R), wheels: [wheel(1, s.wb / 2), wheel(-1, s.wb / 2), wheel(1, -s.wb / 2), wheel(-1, -s.wb / 2)], size: [s.W * 2, T.reduce((a, t) => Math.max(a, t[3], t[2]), 0), s.L], wb: s.wb };
}
function wheelParts(R) {
  const w = 0.22, tire = strip(new THREE.LatheGeometry([[R * 0.62, -w / 2], [R * 0.93, -w / 2], [R, -w * 0.3], [R, w * 0.3], [R * 0.93, w / 2], [R * 0.62, w / 2]].map(([a, b]) => new THREE.Vector2(a, b)), 20).rotateZ(Math.PI / 2)), rim = [strip(new THREE.CylinderGeometry(R * 0.64, R * 0.64, w * 0.5, 20).rotateZ(Math.PI / 2)), strip(new THREE.CylinderGeometry(R * 0.16, R * 0.16, w * 0.9, 10).rotateZ(Math.PI / 2))]; for (let k = 0; k < 5; k++) rim.push(strip(new THREE.BoxGeometry(w * 0.82, R * 1.18, R * 0.15).rotateX((k / 5) * Math.PI))); return { tire, rim: mergeGeometries(rim) };
}

/** Reads a delivered GLB into the same shape as the built-in ones: one geometry per material. */
function fromGLB(scene) {
  scene.updateMatrixWorld(true); const groups = {}, wheels = {}, spin = [], own = {};
  scene.traverse((o) => { if (!o.isMesh) return; let n = o, w = null, s = null; while (n) { if (/^wheel_/i.test(n.name)) w = n; if (/^(prop|rotor)/i.test(n.name)) s = n; n = n.parent; } const name = String(o.material.name || 'trim').replace(/\.\d+$/, ''), role = name in MAT ? name : /light|lamp/.test(name) ? (/rear|tail|brake/.test(name) ? 'light_rear' : 'light_front') : name; if (!(role in MAT)) own[role] ||= lit(std({ color: o.material.color, roughness: o.material.roughness, metalness: o.material.metalness }), 'own');
    if (w) { const c = new THREE.Vector3().setFromMatrixPosition(w.matrixWorld), g = strip(o.geometry.clone().applyMatrix4(o.matrixWorld).translate(-c.x, -c.y, -c.z)); const e = (wheels[w.name] ||= { c, tire: [], rim: [] }); e[role === 'tire' ? 'tire' : 'rim'].push(g); } else if (s) { const c = new THREE.Vector3().setFromMatrixPosition(s.matrixWorld); let e = spin.find((q) => q.name === s.name); if (!e) spin.push((e = { name: s.name, c, geos: [] })); e.geos.push(strip(o.geometry.clone().applyMatrix4(o.matrixWorld).translate(-c.x, -c.y, -c.z))); } else (groups[role] ||= []).push(strip(o.geometry.clone().applyMatrix4(o.matrixWorld))); });
  const parts = Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, mergeGeometries(v)])), b = new THREE.Box3().setFromObject(scene), list = Object.entries(wheels).sort((a, c) => 'FL FR RL RR'.indexOf(a[0].slice(-2).toUpperCase()) - 'FL FR RL RR'.indexOf(c[0].slice(-2).toUpperCase())).map(([, w]) => w), f = list[0];
  if (parts.glass) { parts.window = parts.glass; delete parts.glass; }
  return { parts, mats: own, wheel: f ? { tire: f.tire.length ? mergeGeometries(f.tire) : null, rim: f.rim.length ? mergeGeometries(f.rim) : null } : null, wheels: list.map((w) => ({ x: w.c.x, y: w.c.y, z: w.c.z })), size: b.getSize(new THREE.Vector3()).toArray(), wb: f && list.length > 1 ? Math.abs(f.c.z - list[list.length - 1].c.z) : 2.7, spin: spin.map((s) => ({ c: s.c, geo: mergeGeometries(s.geos) })) };
}

function plane() { // high-wing light aircraft
  const P = [], tr = [], gl = []; const body = new THREE.LatheGeometry([[0.02, -4], [0.12, -3.9], [0.3, -2.4], [0.56, -0.9], [0.64, 0.2], [0.6, 1.2], [0.48, 2.0], [0.3, 2.35], [0.02, 2.4]].map(([a, b]) => new THREE.Vector2(a, b)), 18).rotateX(Math.PI / 2).scale(0.92, 1.12, 1).translate(0, 1.45, 0); P.push(strip(body));
  P.push(box(11, 0.13, 1.5, 0, 2.36, 0.35), box(3.4, 0.08, 0.95, 0, 1.6, -3.7)); const fin = new THREE.Shape([[0, 0], [1.25, 0], [0.45, 1.5], [-0.1, 1.5]].map(([a, b]) => new THREE.Vector2(a, b))); P.push(strip(new THREE.ExtrudeGeometry(fin, { depth: 0.08, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.04, 1.62, -4.05)));
  gl.push(box(1.13, 0.52, 1.5, 0, 2.0, 0.35), box(0.95, 0.4, 0.5, 0, 1.95, 1.2)); for (const s of [-1, 1]) { tr.push(strip(new THREE.CylinderGeometry(0.035, 0.035, 2.5, 6).rotateZ(s * 1.05).translate(s * 1.6, 1.72, 0.45)), box(0.08, 0.06, 0.1, s * 0.7, 0.75, 0)); tr.push(strip(new THREE.CylinderGeometry(0.04, 0.04, 1.15, 6).rotateZ(s * 0.85).translate(s * 0.75, 0.68, 0))); } tr.push(strip(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6).translate(0, 0.72, 1.75)));
  const w = wheelParts(0.24), wheels = [{ x: 1.2, y: 0.24, z: 0 }, { x: -1.2, y: 0.24, z: 0 }, { x: 0, y: 0.24, z: 1.75 }], prop = [box(0.16, 1.9, 0.05, 0, 0, 0), strip(new THREE.ConeGeometry(0.17, 0.4, 12).rotateX(Math.PI / 2).translate(0, 0, 0.12))];
  return { parts: { paint: mergeGeometries(P), trim: mergeGeometries(tr), glass: mergeGeometries(gl), light_front: box(0.16, 0.12, 0.1, 5.4, 2.36, 1.08), light_rear: box(0.1, 0.1, 0.1, 0, 3.15, -4.1) }, wheel: w, wheels, size: [11, 2.9, 8], wb: 2, spin: [{ c: new THREE.Vector3(0, 1.45, 2.45), geo: mergeGeometries(prop) }] };
}
function airliner() {
  const P = [strip(new THREE.LatheGeometry([[0.05, -19], [0.7, -17], [1.6, -12], [1.95, -7], [1.95, 13], [1.6, 16.5], [0.8, 18.6], [0.05, 19.2]].map(([a, b]) => new THREE.Vector2(a, b)), 20).rotateX(Math.PI / 2).translate(0, 3.6, 0))], wing = (sp, r, t, sw, y, z) => { for (const s of [-1, 1]) { const g = new THREE.BufferGeometry(), v = [[0, 0, r / 2], [sp, 0.05 * sp, t / 2 - sw], [sp, 0.05 * sp, -t / 2 - sw], [0, 0, -r / 2]], p = []; const q = (a, b, c) => p.push(...[a, b, c].flatMap((k) => k)); const up = v.map(([x, h, d]) => [x * s, h + y + 0.22 * (1 - x / sp * 0.7), d + z]), lo = v.map(([x, h, d]) => [x * s, h + y - 0.12, d + z]); q(up[0], up[1], up[2]); q(up[0], up[2], up[3]); q(lo[2], lo[1], lo[0]); q(lo[3], lo[2], lo[0]); for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; q(up[k], lo[k], lo[n]); q(up[k], lo[n], up[n]); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); P.push(g); } }; wing(17, 6.5, 1.6, 8.5, 2.7, 1.5); wing(6, 3.4, 1.3, 3, 4.6, -15.8);
  const fin = new THREE.Shape([[0, 0], [5, 0], [0.6, 6], [-1.2, 6]].map(([a, b]) => new THREE.Vector2(a, b))); P.push(strip(new THREE.ExtrudeGeometry(fin, { depth: 0.3, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.15, 5, -17.4))); const tr = [-1, 1].map((s) => strip(new THREE.CylinderGeometry(1, 0.7, 3.6, 16).rotateX(Math.PI / 2).translate(s * 5.6, 1.9, 2.6)));
  return { parts: { paint: mergeGeometries(P), trim: mergeGeometries(tr), glass: box(2.2, 0.5, 0.8, 0, 4.4, 17.3), light_front: box(0.4, 0.3, 0.3, 0, 1.75, 6), light_rear: box(0.3, 0.3, 0.3, 0, 11, -18) }, wheels: [], size: [34, 11, 38], spin: [] };
}
function bicycle() {
  const tube = (a, b, r = 0.018) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length(); return strip(new THREE.CylinderGeometry(r, r, l, 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)); };
  const f = [tube([0, 0.3, -0.05], [0, 0.82, -0.22]), tube([0, 0.3, -0.05], [0, 0.72, 0.36], 0.022), tube([0, 0.78, -0.2], [0, 0.82, 0.34]), tube([0, 0.72, 0.36], [0, 0.95, 0.3], 0.022)]; for (const s of [-1, 1]) f.push(tube([s * 0.05, 0.34, -0.52], [s * 0.03, 0.3, -0.05], 0.011), tube([s * 0.05, 0.34, -0.52], [s * 0.02, 0.76, -0.2], 0.01), tube([s * 0.05, 0.34, 0.53], [s * 0.05, 0.72, 0.38], 0.014));
  const t = [tube([-0.29, 1.0, 0.24], [0.29, 1.0, 0.24], 0.014), tube([0, 0.93, 0.31], [0, 1.0, 0.26], 0.016), box(0.13, 0.05, 0.26, 0, 0.93, -0.25), tube([0, 0.82, -0.22], [0, 0.92, -0.25], 0.013), tube([-0.12, 0.3, -0.05], [0.12, 0.3, -0.05], 0.03), box(0.09, 0.02, 0.1, 0.15, 0.17, 0.03), box(0.09, 0.02, 0.1, -0.15, 0.43, -0.13)];
  const tire = strip(new THREE.TorusGeometry(0.33, 0.018, 8, 32).rotateY(Math.PI / 2)), rim = [strip(new THREE.TorusGeometry(0.31, 0.01, 6, 32).rotateY(Math.PI / 2)), strip(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 8).rotateZ(Math.PI / 2))]; for (let k = 0; k < 9; k++) rim.push(strip(new THREE.CylinderGeometry(0.0025, 0.0025, 0.62, 3).rotateX((k / 9) * Math.PI)));
  return { parts: { paint: mergeGeometries(f), trim: mergeGeometries(t), light_front: box(0.05, 0.05, 0.04, 0, 0.93, 0.37), light_rear: box(0.04, 0.04, 0.03, 0, 0.84, -0.3) }, wheel: { tire, rim: mergeGeometries(rim) }, wheels: [{ x: 0, y: 0.34, z: 0.53 }, { x: 0, y: 0.34, z: -0.52 }], size: [0.6, 1.05, 1.75], wb: 1.05, spin: [] };
}

/** Seated driver, seen through the glass: x to the left, origin on the seat. */
function driver() { const c = (g, col) => { g = strip(g); const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set(col, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }; return mergeGeometries([c(new THREE.CapsuleGeometry(0.17, 0.26, 4, 10).scale(1.15, 1, 0.75).translate(0, 0.27, 0), [0.06, 0.09, 0.14]), c(new THREE.SphereGeometry(0.105, 12, 10).scale(0.9, 1.15, 1).translate(0, 0.68, 0.03), [0.42, 0.25, 0.17]), c(new THREE.SphereGeometry(0.112, 12, 8, 0, 6.3, 0, 1.5).scale(0.95, 1.1, 1.02).translate(0, 0.7, 0.01), [0.03, 0.02, 0.015]), ...[-1, 1].map((s) => c(new THREE.CylinderGeometry(0.045, 0.04, 0.42, 6).rotateX(1.25).translate(s * 0.17, 0.33, 0.24), [0.06, 0.09, 0.14]))]); }
const DRIVER = driver(), DRIVER_MAT = lit(std({ vertexColors: true, roughness: 0.85 }), 'driver'), SEAT = { sedan: [0.37, 0.42, 0.12], suv: [0.38, 0.68, 0.3], pickup: [0.42, 0.78, 0.35], hatchback: [0.36, 0.45, 0.2], bus: [0.72, 0.95, 4.55] };

export const TRAFFIC = ['sedan', 'suv', 'pickup', 'hatchback', 'van', 'bus'];
const LANDMARK = /light/; // seen from anywhere, so never swapped for a plain building
function fixedModel(scene, m) { // one mesh per material, nothing moves
  scene.updateMatrixWorld(true); const by = {}; scene.traverse((o) => { if (!o.isMesh) return; const n = String(o.material.name || 'trim').replace(/\.\d+$/, ''); (by[n] ||= { src: o.material, geos: [] }).geos.push(strip(o.geometry.clone().applyMatrix4(o.matrixWorld))); });
  return { size: m.size, landmark: LANDMARK.test(m.name), kind: m.kind, parts: Object.entries(by).map(([n, p]) => ({ name: n, geo: mergeGeometries(p.geos), mat: m.kind === 'street' && n === 'glass' ? MAT.pane : modelMaterial(p.src, n, m.kind === 'building' && !LANDMARK.test(m.name)) })) };
}
export async function loadModels(base) {
  const M = {}; for (const k of TRAFFIC) M[k] = loft(SHAPES[k]); M.plane = plane(); M.airliner = airliner(); M.bicycle = bicycle(); M.fixed = {}; M.people = {};
  const alias = { light_plane: 'plane', delivery_van: 'van', city_bus: 'bus', hatch: 'hatchback' };
  const USED = new Set([...Object.keys(FITS), ...Object.keys(DELIVERED)]); // the rest of the manifest is not downloaded
  try {
    const list = (await (await fetch(new URL('models/manifest.json', base))).json()).models, L = new GLTFLoader();
    await Promise.all(list.map(async (m) => {
      if (m.kind === 'person') { try { const [near, far] = await Promise.all([m.file, m.lod || m.file].map(async (f) => personGeometry((await L.loadAsync(new URL(`models/${f}`, base).href)).scene))); M.people[m.name] = { near, far }; } catch (e) { console.warn('model', m.name, e); } return; }
      const k = alias[m.name] || m.name; if (!(k in M)) { if (/building|street/.test(m.kind) && (USED.has(m.name) || LANDMARK.test(m.name))) try { M.fixed[m.name] = fixedModel((await L.loadAsync(new URL(`models/${m.file}`, base).href)).scene, m); } catch (e) { console.warn('model', m.name, e); } return; } try { const g = fromGLB((await L.loadAsync(new URL(`models/${m.file}`, base).href)).scene); if (!g.parts.paint) return; if (m.lod) { const l = fromGLB((await L.loadAsync(new URL(`models/${m.lod}`, base).href)).scene); g.lod = l; } if (SEAT[k]) g.seat = SEAT[k]; M[k] = g; } catch (e) { console.warn('model', m.name, e); } }));
  } catch (e) { console.warn('models', e); }
  return M;
}

/** One vehicle the player can sit in, with its own steering wheels. */
// One paint material per colour, shared by every vehicle wearing it: the palette is a
// handful of colours, nothing changes a vehicle's paint after it is built, and a fresh
// clone per car entry / parked plane / air-traffic spawn was never disposed on removal.
const PAINTS = new Map();
function paintMaterial(color) {
  let m = PAINTS.get(color);
  if (!m) { m = MAT.paint.clone(); m.onBeforeCompile = MAT.paint.onBeforeCompile; m.customProgramCacheKey = MAT.paint.customProgramCacheKey; m.color.set(color); PAINTS.set(color, m); }
  return m;
}
export function vehicleObject(model, color) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); g.userData = { wheels: [], spin: [], body };
  for (const [k, geo] of Object.entries(model.parts)) { if (!geo) continue; let m = model.mats?.[k] || MAT[k]; if (k === 'paint') m = paintMaterial(color); const o = new THREE.Mesh(geo, m); o.castShadow = k !== 'window'; o.receiveShadow = true; body.add(o); }
  if (model.seat && model.parts.window) { const o = new THREE.Mesh(DRIVER, DRIVER_MAT); o.position.set(...model.seat); body.add(o); }
  model.wheels.forEach((w, i) => { const s = new THREE.Group(), r = new THREE.Group(); s.position.set(w.x, w.y, w.z); s.add(r); for (const k of ['tire', 'rim']) if (model.wheel[k]) { const o = new THREE.Mesh(model.wheel[k], MAT[k]); if (w.x < 0) o.rotation.y = Math.PI; o.castShadow = true; r.add(o); } g.add(s); g.userData.wheels.push({ steer: s, roll: r, front: model.wheels.length === 2 ? i === 0 : i < 2 }); });
  for (const s of model.spin || []) { const o = new THREE.Mesh(s.geo, MAT.trim); o.position.copy(s.c); body.add(o); g.userData.spin.push(o); } return g;
}

/** Draws every parked and moving vehicle with a handful of draw calls. */
export class Fleet {
  constructor(scene, models, max = 260) {
    this.sets = {}; this.M = new THREE.Matrix4(); this.W = new THREE.Matrix4(); this.c = new THREE.Color();
    const mk = (geo, mat, n, shadow) => { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; scene.add(m); return m; };
    for (const k of TRAFFIC) { const v = models[k], hi = Object.entries(v.parts).filter(([, g]) => g).map(([r, g]) => [r, mk(g, v.mats?.[r] || MAT[r], max, r === 'paint' || r === 'trim')]), lo = v.lod && Object.entries(v.lod.parts).filter(([, g]) => g).map(([r, g]) => [r, mk(g, r === 'window' ? MAT.glass : v.lod.mats?.[r] || MAT[r], max, r === 'paint')]); this.sets[k] = { v, hi, lo, wheels: ['tire', 'rim'].filter((r) => v.wheel?.[r]).map((r) => mk(v.wheel[r], MAT[r], max * 4, false)), n: 0, nl: 0, nw: 0, nd: 0, driver: v.seat && mk(DRIVER, DRIVER_MAT, 40, false) }; }
    this.max = max; for (const s of Object.values(this.sets)) for (const [r, m] of [...s.hi, ...(s.lo || [])]) if (/paint|light/.test(r)) m.setColorAt(0, ON); // so the right shader is made while loading
  }
  begin(cam) { this.cam = cam; for (const s of Object.values(this.sets)) s.n = s.nl = s.nw = s.nd = 0; }
  add(type, matrix, color, roll = 0, steer = 0, driven = false) {
    const s = this.sets[type], e = matrix.elements, d = Math.hypot(e[12] - this.cam.x, e[13] - this.cam.y, e[14] - this.cam.z), low = s.lo && d > 32, i = low ? s.nl : s.n; if (i >= this.max) return; if (low) s.nl++; else s.n++;
    for (const [r, m] of low ? s.lo : s.hi) { m.setMatrixAt(i, matrix); if (r === 'paint') m.setColorAt(i, this.c.set(color)); else if (r === 'light_front' || r === 'light_rear') m.setColorAt(i, driven ? ON : OFF); }
    if (driven && !low && s.driver && s.nd < 40) s.driver.setMatrixAt(s.nd++, this.W.makeTranslation(...s.v.seat).premultiply(matrix));
    if (d < 160 && !(low && s.v.lod.wheels.length === 0)) s.v.wheels.forEach((w, k) => { this.W.makeRotationY(k < 2 ? steer : 0); if (w.x < 0) this.W.multiply(R180); this.W.multiply(RX.makeRotationX(w.x < 0 ? -roll : roll)); this.W.setPosition(w.x, w.y, w.z); this.W.premultiply(matrix); for (const m of s.wheels) m.setMatrixAt(s.nw, this.W); s.nw++; });
  }
  end() { for (const s of Object.values(this.sets)) { for (const [n, l] of [[s.n, s.hi], [s.nl, s.lo || []]]) for (const [, m] of l) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } if (s.driver) { s.driver.count = s.nd; s.driver.visible = s.nd > 0; s.driver.instanceMatrix.needsUpdate = true; } for (const m of s.wheels) { m.count = s.nw; m.visible = s.nw > 0; m.instanceMatrix.needsUpdate = true; } } }
}
const ON = new THREE.Color(1, 1, 1), OFF = new THREE.Color(0, 0, 0); // lamps of driven and parked cars
const R180 = new THREE.Matrix4().makeRotationY(Math.PI), RX = new THREE.Matrix4();
