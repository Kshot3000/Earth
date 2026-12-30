// Terrain heights from the public Terrain Tiles dataset (Terrarium PNG encoding).
const BASE = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
export const N = 128; // cells along a tile edge
const cache = new Map();

function demTile(z, x, y) {
  const k = `${z}/${x}/${y}`;
  if (!cache.has(k)) {
    if (cache.size > 40) cache.delete(cache.keys().next().value);
    const p = (async () => {
      const n = 2 ** z; if (y < 0 || y >= n) return null;
      for (let tries = 0; tries < 2; tries++) try {
        const r = await fetch(`${BASE}/${z}/${((x % n) + n) % n}/${y}.png`, { signal: AbortSignal.timeout(10000) }); if (!r.ok) continue;
        const bmp = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        const c = new OffscreenCanvas(256, 256), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
        const d = g.getImageData(0, 0, 256, 256).data, out = new Float32Array(65536);
        for (let i = 0; i < 65536; i++) out[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
        return out;
      } catch { /* try once more, then fall back to flat ground */ }
      // Remember the failure for a minute so repeat builds do not re-fetch a dead tile.
      setTimeout(() => { if (cache.get(k) === p) cache.delete(k); }, 60000); return null;
    })();
    cache.set(k, p);
  }
  return cache.get(k);
}

/** Heights for tile z/x/y on an (N+3) grid that includes one extra sample on every side. */
export async function heights(z, x, y) {
  // One DEM pixel per grid cell: the tile one zoom out has 128 pixels across this tile.
  const W = N + 3, out = new Float32Array(W * W), need = new Map();
  const at = (i, j) => { const gx = x * N + i, gy = y * N + j; return [Math.floor(gx / 256), Math.floor(gy / 256), ((gx % 256) + 256) % 256, ((gy % 256) + 256) % 256]; };
  for (const i of [-1, 0, N + 1]) for (const j of [-1, 0, N + 1]) { const [a, b] = at(i, j); need.set(`${a}/${b}`, demTile(z - 1, a, b)); }
  const got = new Map(); for (const [k, p] of need) got.set(k, await p);
  for (let j = -1; j <= N + 1; j++) for (let i = -1; i <= N + 1; i++) { const [a, b, px, py] = at(i, j), t = got.get(`${a}/${b}`); out[(j + 1) * W + i + 1] = t ? t[py * 256 + px] : 0; }
  return out;
}

/** Height lookup that matches the drawn triangles exactly. */
export function sampler(grid, size) {
  const W = N + 3, k = N / size;
  return (x, z) => {
    const fx = Math.max(-1, Math.min(N + 0.9999, x * k)), fz = Math.max(-1, Math.min(N + 0.9999, z * k));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = (j + 1) * W + i + 1;
    const a = grid[o], b = grid[o + 1], c = grid[o + W], d = grid[o + W + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  };
}
