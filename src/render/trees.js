// Trees grown from simple branching rules, plus flat stand-ins for the distance.
import * as THREE from 'three';
import { rng } from '../geo.js';
import { patch, U } from './shared.js';

function atlas(winter, bark) { // 2x2: bark, leaves, bare twigs, needles
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n * 2; const g = c.getContext('2d'), r = rng(5);
  g.fillStyle = '#6a5d50'; g.fillRect(0, 0, n, n); for (let i = 0; i < 1500; i++) { const v = 60 + r() * 80; g.fillStyle = `rgba(${v + 10},${v},${v - 12},.35)`; g.fillRect(r() * n, r() * n, 3 + r() * 7, 20 + r() * 90); }
  if (bark) { g.globalCompositeOperation = 'hard-light'; g.filter = 'grayscale(0.7)'; g.drawImage(bark, 0, 0, n, n); g.filter = 'none'; g.globalCompositeOperation = 'source-over'; } g.clearRect(0, n, n * 2, n); g.clearRect(n, 0, n, n);
  const fine = (x, y, a, l, w, d) => { let px = x, py = y; for (let s = 0; s < 4; s++) { a += (r() - 0.5) * 0.34; const nx = px + Math.cos(a) * l * 0.25, ny = py + Math.sin(a) * l * 0.25; g.lineWidth = Math.max(1.6, w * (1 - s * 0.16)); g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke(); px = nx; py = ny; if (d > 0 && r() < 0.86) fine(px, py, a + (r() < 0.5 ? -1 : 1) * (0.3 + r() * 0.55), l * (0.45 + r() * 0.35), w * 0.6, d - 1); } };
  const twig = (x, y, a, l, w, d, cb) => { const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke(); cb?.(x1, y1, a, d); if (d > 0) for (let k = 0; k < 3; k++) twig(x + (x1 - x) * (0.4 + k * 0.3), y + (y1 - y) * (0.4 + k * 0.3), a + (k % 2 ? 1 : -1) * (0.35 + r() * 0.45), l * (0.55 + r() * 0.2), w * 0.62, d - 1, cb); };
  const clip = (x, y, fn) => { g.save(); g.beginPath(); g.rect(x, y, n, n); g.clip(); fn(); g.restore(); };
  clip(n, 0, () => { g.strokeStyle = '#4a4030'; const leaf = (x, y, a) => { for (let k = 0; k < 5; k++) { const h = 78 + r() * 34, li = 20 + r() * 20; g.fillStyle = `hsl(${h},${32 + r() * 22}%,${li}%)`; g.save(); g.translate(x + (r() - 0.5) * 46, y + (r() - 0.5) * 46); g.rotate(a + r() * 6); g.beginPath(); g.ellipse(0, 0, 15, 8.5, 0, 0, 7); g.fill(); g.restore(); } }; twig(n * 1.5, n * 0.98, -Math.PI / 2, n * 0.42, 7, 4, leaf); });
  clip(0, n, () => { g.strokeStyle = '#75685b'; for (const q of [-0.35, 0, 0.35]) fine(n * 0.5, n * 1.99, -Math.PI / 2 + q, n * 0.8, 6, 3); });
  clip(n, n, () => { g.strokeStyle = '#4d3c2a'; g.lineWidth = 7; g.beginPath(); g.moveTo(n * 1.5, n * 2); g.lineTo(n * 1.5, n * 1.05); g.stroke(); for (let y = 0; y < 34; y++) for (const s of [-1, 1]) { const L = (1 - y / 38) * n * 0.44, oy = n * (1.97 - y * 0.027); g.strokeStyle = '#4d3c2a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(n * 1.5, oy); g.lineTo(n * 1.5 + s * L, oy - L * 0.42); g.stroke(); for (let q = 0; q < L / 4; q++) { const u = q / (L / 4), x = n * 1.5 + s * L * u, yy = oy - L * 0.42 * u; g.strokeStyle = `hsl(${105 + r() * 35},${22 + r() * 14}%,${13 + r() * 14}%)`; g.lineWidth = 2.2; for (const t of [-1, 1]) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + s * 10, yy + t * 13 - 5); g.stroke(); } } } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; }
  /** Thick limbs are cut into pieces as long as they are round, every second one mirrored, so the bark is not stretched. */
  limb(a, b, r0, r1, m) { const n = r0 > 0.07 ? Math.min(9, Math.max(1, Math.round(a.distanceTo(b) / (r0 * 6.3)))) : 1; for (let k = 0; k < n; k++) this.piece(a.clone().lerp(b, k / n), a.clone().lerp(b, (k + 1) / n), r0 + (r1 - r0) * (k / n), r0 + (r1 - r0) * ((k + 1) / n), m, n > 1, k % 2); }
  piece(a, b, r0, r1, m, whole, flip) { const d = b.clone().sub(a), l = d.length(); d.normalize(); const x = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), z = d.clone().cross(x), o = this.p.length / 3; for (let k = 0; k <= m; k++) { const t = (k / m) * 6.2832, nx = x.clone().multiplyScalar(Math.cos(t)).addScaledVector(z, Math.sin(t)); for (const [q, r, v] of [[a, r0, 0], [b, r1, 1]]) { this.p.push(q.x + nx.x * r, q.y + nx.y * r, q.z + nx.z * r); this.n.push(nx.x, nx.y, nx.z); this.u.push((k / m) * 0.48 + 0.01, 0.51 + 0.48 * (whole ? (flip ? 1 - v : v) : Math.min(1, v * l * 0.3))); } if (k) { const c = o + k * 2; this.i.push(c - 2, c, c - 1, c, c + 1, c - 1); } } }
  card(at, up, side, w, h, cell, centre) { const [u0, v0] = cell, o = this.p.length / 3; for (const [a, b] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { const q = at.clone().addScaledVector(side, a * w).addScaledVector(up, b * h), n = q.clone().sub(centre).normalize(); n.y += 0.35; n.normalize(); this.p.push(q.x, q.y, q.z); this.n.push(n.x, n.y, n.z); this.u.push(u0 + (a + 0.5) * 0.5, v0 + b * 0.5); } this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); return g; }
}
const LEAF = [0.5, 0.5], TWIG = [0, 0], NEEDLE = [0.5, 0];

function broadleaf(seed, height, spread, bare) {
  const r = rng(seed), g = new Geo(), c = new THREE.Vector3(0, height * 0.62, 0);
  const grow = (a, dir, len, rad, d) => {
    const b = a.clone().addScaledVector(dir, len); g.limb(a, b, rad, rad * 0.72, d > 4 ? 8 : d > 3 ? 5 : 3);
    if (d <= 1 && (!bare || r() < 0.5)) for (let k = 0; k < (bare ? 1 : 2); k++) { const up = dir.clone().add(new THREE.Vector3(r() - 0.5, r() * 0.5, r() - 0.5).multiplyScalar(0.9)).normalize(), side = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).cross(up).normalize(), s = height * (bare ? 0.17 : 0.24) * (0.8 + r() * 0.5); g.card(a.clone().addScaledVector(dir, len * (bare ? 0.35 : 0.1 + k * 0.4)), up, side, s, s, bare ? TWIG : LEAF, c); }
    if (d === 0) return; const kids = d > 4 ? 4 : d > 1 ? 3 : 2, turn = r() * 6.28;
    for (let k = 0; k < kids; k++) { const t = turn + (k / kids) * 6.28 + r() * 0.5, tilt = (k ? 0.5 + r() * 0.4 : 0.08 + r() * 0.12) * spread, x = new THREE.Vector3(1, 0, 0).cross(dir).normalize(), z = dir.clone().cross(x); if (!x.lengthSq()) x.set(1, 0, 0); const nd = dir.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(x, Math.sin(tilt) * Math.cos(t)).addScaledVector(z, Math.sin(tilt) * Math.sin(t)); nd.y += 0.16; nd.normalize(); grow(k ? a.clone().addScaledVector(dir, len * (0.55 + r() * 0.45)) : b, nd, len * (k ? 0.6 + r() * 0.2 : 0.82), rad * (k ? 0.52 : 0.68), d - 1); }
  };
  grow(new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(0.02, 1, 0.01).normalize(), height * 0.3, height * 0.021, 5); return g.build();
}
function conifer(seed, height, width, step) {
  const r = rng(seed), g = new Geo(), c = new THREE.Vector3(0, height * 0.35, 0); g.limb(new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(0, height, 0), height * 0.017, 0.02, 6);
  for (let y = height * 0.08; y < height * 0.97; y += height * step) { const u = 1 - y / height, L = width * (0.15 + u * 0.95) * (0.86 + r() * 0.26), m = u > 0.75 ? 9 : 8; for (let k = 0; k < m; k++) { const t = (k / m) * 6.28 + r(), up = new THREE.Vector3(Math.cos(t), 0.12 - u * 0.5 + r() * 0.22, Math.sin(t)).normalize(), side = new THREE.Vector3(-Math.sin(t), (r() - 0.5) * 0.7, Math.cos(t)).normalize(); g.card(new THREE.Vector3(0, y, 0), up, side, L * 1.05, L * (0.85 + r() * 0.3), NEEDLE, c); } } return g.build();
}
function palm() { const g = new Geo(); let a = new THREE.Vector3(0, -0.2, 0); for (let k = 1; k < 7; k++) { const b = new THREE.Vector3(Math.sin(k * 0.12) * 0.9, k * 1.35, 0); g.limb(a, b, 0.2 - k * 0.012, 0.19 - k * 0.012, 7); a = b; } for (let k = 0; k < 16; k++) { const t = k * 2.4, up = new THREE.Vector3(Math.cos(t), 0.5 - (k % 4) * 0.35, Math.sin(t)).normalize(), side = new THREE.Vector3(-Math.sin(t), 0, Math.cos(t)); g.card(a, up, side, 1.7, 3.6, NEEDLE, new THREE.Vector3(0, 5, 0)); } return g.build(); }

export class Trees {
  constructor(renderer, scene, bare, bark, reach = 105) {
    this.scene = scene; this.heights = [10, 14, 11, 13, 9]; const tex = atlas(bare, bark); this.R = reach;
    this.geos = [broadleaf(11, 10, 1.15, bare), broadleaf(23, 14, 0.85, bare), conifer(3, 11, 2.5, 0.036), conifer(9, 13, 2.4, 0.048), palm()];
    const sway = 'float sw_=max(0.,transformed.y-2.)*.0035*length(uWind); vec3 ip_=instanceMatrix[3].xyz; transformed.x+=sin(uTime*1.7+ip_.x+transformed.y*.4)*sw_; transformed.z+=cos(uTime*1.3+ip_.z)*sw_*.7;';
    this.mat = patch(new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.3, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.95 }), 'tree', { vert: sway, color: 'diffuseColor.rgb*=.8+.5*texture2D(uNoise,vW.xz*.011).g; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.79,.85),clamp(uSnow*1.2,0.,1.)*smoothstep(.45,.75,texture2D(uNoise,vW.xz*.7+vW.y*.5).a)*.6);' });
    this.near = this.geos.map((g) => { const m = new THREE.InstancedMesh(g, this.mat, 420); m.count = 0; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; });
    this.far = this.bake(renderer, tex); this.last = new THREE.Vector3(1e9, 0, 0);
  }
  bake(renderer, tex) { // one picture per kind, used on crossed quads
    const n = this.geos.length, W = 256, H = 256, rt = new THREE.WebGLRenderTarget(W * n, H, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 }), s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-0.5, 0.5, 1, 0, -20, 20), m = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.3, side: THREE.DoubleSide }), old = renderer.getRenderTarget(), cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
    // Frame each kind from its real bounds (broadleaf canopies reach 0.81x their height sideways and 1.39x up): a square cell as tall as the tree is wide or high, trunk centred, 2% margin so mips stay in the cell.
    this.farFrame = this.geos.map((g) => { g.computeBoundingBox(); const b = g.boundingBox; return Math.max(b.max.y, 2 * Math.max(-b.min.x, b.max.x)) * 1.02; });
    renderer.setRenderTarget(rt); renderer.setClearColor(0x5a5348, 0); renderer.clear(); const auto = renderer.autoClear; renderer.autoClear = false; const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
    this.geos.forEach((g, i) => { const o = new THREE.Mesh(g, m); o.scale.setScalar(1 / this.farFrame[i]); o.frustumCulled = false; s.add(o); rt.viewport.set(i * W, 0, W, H); renderer.setRenderTarget(rt); renderer.render(s, cam); s.remove(o); });
    rt.viewport.set(0, 0, W * n, H); renderer.setRenderTarget(old); renderer.autoClear = auto; renderer.setClearColor(cc, ca); renderer.toneMapping = tm;
    return patch(new THREE.MeshStandardMaterial({ map: rt.texture, alphaTest: 0.36, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 1 }), 'treefar', { vertHead: 'attribute float aK; uniform float uTreeR;', uniforms: { uTreeR: { value: this.R } }, vert: `vec3 ip_=instanceMatrix[3].xyz+modelMatrix[3].xyz; if(distance(ip_,uCam)<uTreeR-6.)transformed*=0.;\n#ifdef USE_MAP\n vMapUv.x=(vMapUv.x+aK)/${n}.;\n#endif`, color: 'diffuseColor.rgb*=1.25+.5*texture2D(uNoise,vW.xz*.011).g; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.76,.82),clamp(uSnow,0.,1.)*.4);' });
  }
  /** Distant trees of one tile, in 16 blocks. */
  addTile(t, group, S) {
    const q = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), p = [], n = [], u = [], ix = []; for (const rot of [0, Math.PI / 2]) { const g = q.clone().rotateY(rot), o = p.length / 3; p.push(...g.attributes.position.array); for (let k = 0; k < 4; k++) n.push(0, 1, 0); u.push(...g.attributes.uv.array); ix.push(...[...g.index.array].map((v) => v + o)); }
    const cells = Array.from({ length: 16 }, () => []); for (let i = 0; i < t.length; i += 5) cells[Math.min(3, (t[i + 2] / S * 4) | 0) * 4 + Math.min(3, (t[i] / S * 4) | 0)].push(i);
    const M = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    for (const c of cells) { if (!c.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); const k = new Float32Array(c.length), m = new THREE.InstancedMesh(g, this.far, c.length); c.forEach((i, j) => { const h = this.farFrame[t[i + 4]] * t[i + 3]; k[j] = t[i + 4]; M.compose(new THREE.Vector3(t[i], t[i + 1], t[i + 2]), Q0.setFromAxisAngle(Y, i), new THREE.Vector3(h, h, h)); m.setMatrixAt(j, M); }); g.setAttribute('aK', new THREE.InstancedBufferAttribute(k, 1)); m.computeBoundingSphere(); m.receiveShadow = false; group.add(m); }
  }
  update(pos, tiles, force) {
    if (!force && this.last.distanceTo(pos) < 5) return; this.last.copy(pos); const cnt = this.near.map(() => 0), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), s = new THREE.Vector3(), R2 = this.R * this.R, list = [];
    for (const t of tiles) { const a = t.trees; if (!a) continue; const lx = pos.x - t.x, lz = pos.z - t.z; if (lx < -this.R || lz < -this.R || lx > t.S + this.R || lz > t.S + this.R) continue; for (let i = 0; i < a.length; i += 5) { const dx = a[i] - lx, dz = a[i + 2] - lz, dy = a[i + 1] - pos.y, d = dx * dx + dy * dy + dz * dz; if (d < R2) list.push([d, t, i]); } }
    list.sort((a, b) => a[0] - b[0]);
    for (const [, t, i] of list) { const a = t.trees, k = a[i + 4]; if (cnt[k] >= 420) continue; M.compose(P.set(a[i] + t.x, a[i + 1], a[i + 2] + t.z), q.setFromAxisAngle(Y, i * 1.7), s.set(a[i + 3], a[i + 3] * (0.92 + ((i * 0.37) % 1) * 0.16), a[i + 3])); this.near[k].setMatrixAt(cnt[k]++, M); }
    this.near.forEach((m, k) => { m.count = cnt[k]; m.visible = cnt[k] > 0; m.instanceMatrix.needsUpdate = true; });
  }
}

/** Short grass around the player, placed only where the ground drawing says lawn. */
export class Grass {
  constructor(scene, world, count) {
    this.world = world; this.C = 6; this.N = 9; this.per = Math.floor(count / 81); const p = [], u = [], ix = []; for (let b = 0; b < 5; b++) { const a = b * 1.26, x = Math.cos(a) * 0.05, z = Math.sin(a) * 0.05, dx = Math.cos(a * 2.3) * 0.011, dz = Math.sin(a * 2.3) * 0.011, o = p.length / 3; p.push(x - dx, -0.02, z - dz, x + dx, -0.02, z + dz, x * 1.9, 0.6 + (b % 3) * 0.2, z * 1.9); u.push(0, 0, 1, 0, 0.5, 1); ix.push(o, o + 1, o + 2); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(p.length / 3).fill([0, 1, 0]).flat(), 3)); g.setIndex(ix);
    this.data = new Float32Array(81 * this.per * 4); this.attr = new THREE.InstancedBufferAttribute(this.data, 4); this.attr.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', this.attr); g.instanceCount = 81 * this.per;
    const m = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }), 'grass', {
      vertHead: 'attribute vec4 aP; varying float vT; varying vec3 vG; uniform sampler2D uNear; uniform vec3 uNearR; uniform float uSnow;',
      vert: 'vec4 gc=texture2D(uNear,(aP.xz-uNearR.xy)/uNearR.z); float gr=clamp((gc.g-max(gc.r*.96,gc.b))*14.,0.,1.); float hh=(.05+.075*aP.w)*gr*step(gc.a,.56)*step(.4,gc.a)*(1.-smoothstep(17.,26.,distance(aP.xz,uCam.xz)))*(1.-smoothstep(.08,.4,uSnow)); vT=position.y; vG=gc.rgb; transformed=vec3(position.x*1.6,position.y*hh,position.z*1.6)*step(.004,hh); transformed.x+=sin(uTime*2.+aP.x*2.)*position.y*hh*.03*length(uWind); transformed+=aP.xyz;',
      fragHead: 'varying float vT; varying vec3 vG;', color: 'vec3 gc=toLin(vG); float lu=dot(gc,vec3(.3,.6,.1)); gc=mix(gc,vec3(1.32,1.06,.62)*lu*1.05,uWinter*.8); diffuseColor.rgb=gc*(.55+.95*vT)*(.7+.6*texture2D(uNoise,vW.xz*.9).b); diffuseColor.rgb*=1.-.2*uWet;',
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; scene.add(this.mesh); this.keys = new Array(81).fill('');
  }
  update(pos) {
    const C = this.C, ci = Math.floor(pos.x / C), cj = Math.floor(pos.z / C), h = this.N >> 1; let budget = 14, dirty = false;
    for (let j = cj - h; j <= cj + h && budget; j++) for (let i = ci - h; i <= ci + h && budget; i++) { const s = (((j % 9) + 9) % 9) * 9 + (((i % 9) + 9) % 9), k = `${i},${j},${this.world.version}`; if (this.keys[s] === k) continue; this.keys[s] = k; budget--; dirty = true; const r = rng(i * 7919 + j * 104729); for (let n = 0, o = s * this.per * 4; n < this.per; n++, o += 4) { const x = (i + r()) * C, z = (j + r()) * C; this.data[o] = x; this.data[o + 1] = this.world.height(x, z); this.data[o + 2] = z; this.data[o + 3] = r(); } }
    if (dirty) this.attr.needsUpdate = true;
  }
}
