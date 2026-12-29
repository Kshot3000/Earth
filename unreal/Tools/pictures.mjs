// Makes the pictures that the materials use, as PNG: the photo layers of the browser game and its noise.
//   node unreal/Tools/pictures.mjs   (FFMPEG=<path> if ffmpeg is not on the PATH)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { writePng } from '../../tools/unreal/png.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), out = path.join(root, 'build/unreal/tex'); fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(path.join(root, 'public/tex')).filter((f) => f.endsWith('.webp')))
  execFileSync(process.env.FFMPEG || 'ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(root, 'public/tex', f), '-pix_fmt', 'rgb24', path.join(out, f.replace('.webp', '.png'))]);
// four tiling noises, coarse to fine: the same as noiseTexture() in src/render/shared.js
const n = 256, d = new Uint8Array(n * n * 4), rand = ((a) => () => ((a = (a * 16807) % 2147483647) / 2147483647))(7);
for (let ch = 0; ch < 4; ch++) {
  const acc = new Float32Array(n * n); let amp = 1;
  for (let g = [4, 8, 32, 128][ch]; g <= n && amp > 0.1; g *= 2) {
    const lat = new Float32Array(g * g).map(rand);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const fx = (x / n) * g, fy = (y / n) * g, i = fx | 0, j = fy | 0; let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      const a = lat[j * g + i], b = lat[j * g + ((i + 1) % g)], c = lat[((j + 1) % g) * g + i], e = lat[((j + 1) % g) * g + ((i + 1) % g)];
      acc[y * n + x] += amp * (a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v);
    }
    amp *= 0.55;
  }
  let lo = 9, hi = -9; for (const v of acc) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  for (let i = 0; i < n * n; i++) d[i * 4 + ch] = ((acc[i] - lo) / (hi - lo)) * 255;
}
fs.writeFileSync(path.join(out, 'noise.png'), writePng(n, n, d, 4)); console.log('pictures done');
