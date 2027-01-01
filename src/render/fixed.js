// Delivered models that stand still: houses, shops and lighthouses on their real footprints.
import * as THREE from 'three';
import { MODEL_REACH } from './materials.js';

/** The same shape with left and right swapped, for L-shaped houses with the wing on the other side. */
function mirrored(geo) {
  const g = geo.clone(); for (const k of ['position', 'normal']) { const a = g.attributes[k]; for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); }
  const n = g.index ? g.index.count : g.attributes.position.count, at = (i) => (g.index ? g.index.getX(i) : i), idx = []; for (let i = 0; i < n; i += 3) idx.push(at(i), at(i + 2), at(i + 1)); g.setIndex(idx); return g;
}

export class Fixed {
  constructor(scene, fixed) {
    this.sets = {}; this.at = { x: 1e9, z: 1e9 }; this.dirty = true; this.M = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3();
    for (const [k, m] of Object.entries(fixed)) { if (m.kind !== 'building') continue; const max = m.landmark ? 4 : 160, add = (key, turn) => { this.sets[key] = { max, landmark: m.landmark, list: m.parts.map(({ name, geo, mat }) => { const o = new THREE.InstancedMesh(turn(geo), mat, max); o.count = 0; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; scene.add(o); if (PAINTS[name] && !m.landmark) { o.userData.tint = PAINTS[name]; o.setColorAt(0, TINTS[0]); } return o; }) }; }; add(k, (g) => g); if (/_l_/.test(k)) add(k + '~', mirrored); }
  }
  update(p, tiles) {
    if (!this.dirty && Math.hypot(p.x - this.at.x, p.z - this.at.z) < 15) return; this.dirty = false; this.at = { x: p.x, z: p.z }; const n = {}, cand = [];
    // nearest first, so a full set keeps the buildings beside the player
    for (const t of tiles) { if (!t.ready) continue; for (const m of t.models) { const key = m.mirror ? m.name + '~' : m.name, s = this.sets[key]; if (!s) continue; const x = m.x + t.x, z = m.z + t.z, d = Math.hypot(x - p.x, z - p.z); if (!s.landmark && d > MODEL_REACH + 32) continue; cand.push([d, key, m, x, z]); } }
    cand.sort((a, b) => a[0] - b[0]);
    for (const [, key, m, x, z] of cand) { const s = this.sets[key], i = n[key] || 0; if (i >= s.max) continue; n[key] = i + 1; this.M.compose(this.v.set(x, m.y, z), this.q.setFromAxisAngle(UP, m.h), this.s.set(...m.s)); for (const o of s.list) { o.setMatrixAt(i, this.M); if (o.userData.tint) o.setColorAt(i, o.userData.tint[(m.seed >>> 8) % o.userData.tint.length]); } }
    for (const [k, s] of Object.entries(this.sets)) for (const o of s.list) { o.count = n[k] || 0; o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
  }
}
// brick runs: red, dark red, brown, tan, Milwaukee cream
const TINTS = [[1, 1, 1], [0.7, 0.62, 0.7], [0.85, 1.45, 1.6], [1.35, 2.6, 2.9], [1.75, 4.1, 4.6]].map((c) => new THREE.Color(...c));
// painted boards, multiplied with the model's light grey: white, cream, tan, sage, slate blue, grey, brown, barn red
const BOARDS = [[1.15, 1.15, 1.18], [1.15, 1.08, 0.9], [0.8, 0.68, 0.52], [0.55, 0.65, 0.52], [0.42, 0.53, 0.66], [0.6, 0.62, 0.65], [0.4, 0.3, 0.24], [0.5, 0.17, 0.13]].map((c) => new THREE.Color(...c));
const PAINTS = { brick: TINTS, siding: BOARDS };
const UP = new THREE.Vector3(0, 1, 0);
