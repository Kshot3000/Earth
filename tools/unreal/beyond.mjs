// The land and the lake beyond the last tiles, out to 60 km, so that the world does not end at the edge of the map.
// It starts at the real heights along the edge and evens out. Metres, x east, y up, z south, relative to the start point.
export const REACH = 60000;
const RINGS = [150, 500, 1200, 2500, 4500, 8000, 14000, 24000, 40000, REACH], EVEN = 6000, PER_TILE = 32;   // EVEN: how far out the ground has become flat

const near = (v, a, b) => Math.min(b, Math.max(a, v));
const steps = (a, b, S) => { const n = Math.round((b - a) / S) * PER_TILE; return [...RINGS.map((r) => a - r).reverse(), ...Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n), ...RINGS.map((r) => b + r)]; };

/** `box` is [west, north, east, south] of the map, `height(x, z)` the ground on its edge, or null where no tile is. */
export function beyond([x0, z0, x1, z1], height, waterLevel, S) {
  const xs = steps(x0, x1, S), zs = steps(z0, z1, S), W = xs.length, edge = new Map();
  const rim = (x, z) => { const k = `${x},${z}`; if (!edge.has(k)) edge.set(k, height(x, z)); return edge.get(k); };
  const outside = (i, j) => xs[i] < x0 || xs[i] >= x1 || zs[j] < z0 || zs[j] >= z1;   // the cell that starts at this corner
  const onRim = []; for (const x of xs) for (const z of [z0, z1]) if (x >= x0 && x <= x1) onRim.push(rim(x, z)); for (const z of zs) for (const x of [x0, x1]) if (z > z0 && z < z1) onRim.push(rim(x, z));
  const dry = onRim.filter((h) => h != null && h > waterLevel + 0.2), land = dry.length ? dry.reduce((a, b) => a + b, 0) / dry.length : waterLevel + 5;
  const grid = (at, wanted) => {
    const pos = [], idx = [], seen = new Map(), put = (i, j) => { const k = j * W + i; if (!seen.has(k)) { seen.set(k, pos.length / 3); pos.push(xs[i], at(xs[i], zs[j]), zs[j]); } return seen.get(k); };
    for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i + 1 < W; i++) if (outside(i, j) && wanted(i, j)) { const [a, b, c, d] = [put(i, j), put(i, j + 1), put(i + 1, j), put(i + 1, j + 1)]; idx.push(a, b, c, c, b, d); }
    return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
  };
  const ground = (x, z) => {
    const ex = near(x, x0, x1), ez = near(z, z0, z1), h = rim(ex, ez) ?? land, t = Math.min(1, Math.hypot(x - ex, z - ez) / EVEN), flat = h < waterLevel + 0.2 ? waterLevel - 2.5 : land;
    return h + (flat - h) * t * t * (3 - 2 * t);
  };
  // Water only where the ground lies lower than the lake: ponds inland keep to their tiles.
  const low = (i, j) => [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].some(([a, b]) => ground(xs[a], zs[b]) < waterLevel);
  return { land: grid(ground, () => true), water: grid(() => waterLevel, low) };
}
