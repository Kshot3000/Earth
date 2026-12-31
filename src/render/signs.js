// Shop signs: every business in a tile shares one texture, so a whole tile costs one draw call.
import * as THREE from 'three';
import { lit } from './materials.js';
import { U } from './shared.js';
import { hash2 } from '../geo.js';
const BACK = ['#f4f1e8', '#1d2b3a', '#7b1f24', '#1f4b3a', '#2a2a2c', '#e9e2cf', '#3a2f28', '#20445f'], W = 512, H = 64, COLS = 4, ROWS = 32;

/** Lettering is slow, so it is done a few signs at a time. `turn` waits for a later frame, `alive` says if the tile is still wanted, `place` adds the mesh. */
export async function addSigns(t, { turn, alive, place }) {
  const list = (t.signs || []).slice(0, COLS * ROWS); if (!list.length) return; const c = document.createElement('canvas'), rows = Math.ceil(list.length / COLS), h = 2 ** Math.ceil(Math.log2(rows * H)); c.width = W * COLS; c.height = h; const g = c.getContext('2d'), p = [], n = [], u = [], ix = []; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [i, s] of list.entries()) {
    if (i % 10 === 0) { await turn(); if (!alive()) return; }
    const x = (i % COLS) * W, y = ((i / COLS) | 0) * H, k = hash2(s.t.length * 31 + s.t.charCodeAt(0), s.t.charCodeAt(s.t.length - 1) + 7), b = BACK[k % BACK.length], light = b === '#f4f1e8' || b === '#e9e2cf'; g.fillStyle = b; g.fillRect(x, y, W, H); let px = 42; const font = () => (g.font = `${k % 3 ? 700 : 600} ${px}px "Overpass Variable", Arial, sans-serif`); font(); const tw = g.measureText(s.t).width; if (tw > W - 36) { px *= (W - 36) / tw; font(); } /* a narrow front crops the texture, so shrink the lettering to the crop instead of cutting the name */ const w = Math.min(s.w, Math.max(2.4, (Math.min(tw, W - 36) + 60) / 82)); if (Math.min(tw, W - 36) > w * 82 - 36) { px *= (w * 82 - 36) / Math.min(tw, W - 36); font(); } g.fillStyle = light ? ['#1d2b3a', '#7b1f24', '#1f4b3a'][k % 3] : '#f6f3ea'; g.fillText(s.t, x + W / 2, y + H / 2 + 3);
    const hh = 0.36, rx = s.nz * w * 0.5, rz = -s.nx * w * 0.5, half = (w / 2) / Math.max(w, 1e-3), span = Math.min(1, (w * 82) / W) * half; const uc = (x + W / 2) / c.width, du = (span * W - 1) / c.width, v1 = 1 - (y + 1) / h, v0 = 1 - (y + H - 1) / h, o = p.length / 3;
    p.push(s.x - rx, s.y - hh, s.z - rz, s.x + rx, s.y - hh, s.z + rz, s.x + rx, s.y + hh, s.z + rz, s.x - rx, s.y + hh, s.z - rz); for (let q = 0; q < 4; q++) n.push(s.nx, 0, s.nz); u.push(uc - du, v0, uc + du, v0, uc + du, v1, uc - du, v1); ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const image = await createImageBitmap(c, { imageOrientation: 'flipY' }); await turn(); if (!alive()) return image.close();
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); geo.setIndex(ix); const tex = new THREE.Texture(image); tex.flipY = false; tex.needsUpdate = true; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const m = new THREE.Mesh(geo, lit(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, side: THREE.DoubleSide }), 'sign', { color: 'cEmis=diffuseColor.rgb*uNight*.75*(1.-.7*uLate);' })); m.userData.own = true; place(m);
}
