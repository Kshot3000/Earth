// The land and the lake beyond the last tiles, out to 60 km, so that the world does not end at the edge of the map.
// It starts at the real heights along the edge and evens out. Metres, x east, y up, z south, relative to the start point.
export const REACH = 60000;
const RINGS = [150, 500, 1200, 2500, 4500, 8000, 14000, 24000, 40000, REACH], EVEN = 6000, PER_TILE = 32;   // EVEN: how far out the ground has become flat

const near = (v, a, b) => Math.min(b, Math.max(a, v));
const steps = (a, b, S) => { const n = Math.round((b - a) / S) * PER_TILE; return [...RINGS.map((r) => a - r).reverse(), ...Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n), ...RINGS.map((r) => b + r)]; };

/** `cells` are the tiles of the map as [x, y] steps of `S` from `[x0, z0]`, in any shape. `height(x, z)` is the ground on their edge, or null where no tile is. */
export function beyond([x0, z0], cells, height, waterLevel, S) {
  const has = new Set(cells.map(([i, j]) => `${i},${j}`)), nx = Math.max(...cells.map((c) => c[0])) + 1, ny = Math.max(...cells.map((c) => c[1])) + 1, x1 = x0 + nx * S, z1 = z0 + ny * S;
  const xs = steps(x0, x1, S), zs = steps(z0, z1, S), W = xs.length, edge = new Map(), first = RINGS.length;
  const rim = (x, z) => { const k = `${x},${z}`; if (!edge.has(k)) edge.set(k, height(x, z)); return edge.get(k); };
  const cell = (i) => Math.floor((i - first) / PER_TILE), outside = (i, j) => !has.has(`${cell(i)},${cell(j)}`);   // the square that starts at this corner
  const border = cells.filter(([i, j]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !has.has(`${i + a},${j + b}`))), onRim = [];
  // A corner of the grid by its number, so that both sides of a border use exactly the same place.
  const X = (i) => xs[first + i], Z = (j) => zs[first + j];
  for (const [i, j] of border) for (let k = 0; k <= PER_TILE; k++) for (const [a, b, u, v] of [[-1, 0, 0, k], [1, 0, PER_TILE, k], [0, -1, k, 0], [0, 1, k, PER_TILE]]) if (!has.has(`${i + a},${j + b}`)) onRim.push(rim(X(i * PER_TILE + u), Z(j * PER_TILE + v)));
  const dry = onRim.filter((h) => h != null && h > waterLevel + 0.2), land = dry.length ? dry.reduce((a, b) => a + b, 0) / dry.length : waterLevel + 5;
  const grid = (at, wanted) => {
    const pos = [], idx = [], seen = new Map(), put = (i, j) => { const k = j * W + i; if (!seen.has(k)) { seen.set(k, pos.length / 3); pos.push(xs[i], at(xs[i], zs[j]), zs[j]); } return seen.get(k); };
    for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i + 1 < W; i++) if (outside(i, j) && wanted(i, j)) { const [a, b, c, d] = [put(i, j), put(i, j + 1), put(i + 1, j), put(i + 1, j + 1)]; idx.push(a, b, c, c, b, d); }
    return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
  };
  const known = new Map(), ground = (x, z) => {
    const k = `${x},${z}`; if (known.has(k)) return known.get(k);
    let ex = 0, ez = 0, far = Infinity;   // the nearest place on the map
    for (const [i, j] of border) { const u = near(x, X(i * PER_TILE), X((i + 1) * PER_TILE)), v = near(z, Z(j * PER_TILE), Z((j + 1) * PER_TILE)), d = Math.hypot(x - u, z - v); if (d < far) { far = d; ex = u; ez = v; } }
    const h = rim(ex, ez) ?? land, t = Math.min(1, far / EVEN), flat = h < waterLevel + 0.2 ? waterLevel - 2.5 : land, y = h + (flat - h) * t * t * (3 - 2 * t);
    known.set(k, y); return y;
  };
  // Water only where the ground lies lower than the lake: ponds inland keep to their tiles.
  const low = (i, j) => [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].some(([a, b]) => ground(xs[a], zs[b]) < waterLevel);
  return { land: grid(ground, () => true), water: grid(() => waterLevel, low) };
}
