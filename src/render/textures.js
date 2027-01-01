// Photo detail layers shared by the ground, buildings, models and tree bark. See tools/textures/pack.py.
import * as THREE from 'three';
import { U } from './shared.js';

export const LAYERS = ['asphalt', 'concrete', 'grass', 'brick', 'shingle', 'plaster', 'bark', 'sand'];

/** Loads every layer into two array textures. Returns the bark picture, which the trees draw into their own atlas. */
export async function loadTextures(base, px, aniso) {
  const load = async (f) => createImageBitmap(await (await fetch(new URL(`tex/${f}.webp`, base), { signal: AbortSignal.timeout(15000) })).blob());
  const [col, nor] = await Promise.all(['c', 'n'].map((k) => Promise.all(LAYERS.map((l) => load(`${l}_${k}`)))));
  const cv = document.createElement('canvas'); cv.width = cv.height = px; const g = cv.getContext('2d', { willReadFrequently: true });
  for (const [list, u] of [[col, U.uTexA], [nor, U.uTexB]]) {
    const data = new Uint8Array(px * px * 4 * list.length); list.forEach((im, i) => { g.drawImage(im, 0, 0, px, px); data.set(g.getImageData(0, 0, px, px).data, i * px * px * 4); });
    const t = new THREE.DataArrayTexture(data, px, px, list.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; u.value = t;
  }
  U.uTexOn.value = 1; const bark = col[LAYERS.indexOf('bark')]; for (const im of [...col, ...nor]) if (im !== bark) im.close(); return bark;
}
