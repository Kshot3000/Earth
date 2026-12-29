// Boulders along the stone shores and breakwaters: the map only knows where the stone lies.
import { hash2, rng } from '../../src/geo.js';
import { inside, ringArea } from '../../src/worker/buildings.js';

const ROWS = [-0.5, 0.9, 2.3], GAP = 1.7, NAMES = ['boulder', 'boulder_2', 'boulder_3'];   // metres in from the edge, metres between two

/** `rocks` and `waters` are rings in tile metres, waters with their level. `height` gives the ground. */
export function boulders(rocks, waters, height, S, seed) {
  const out = [], wet = (x, z) => waters.find((w) => inside(x, z, w.rings[0]) && !w.rings.slice(1).some((r) => inside(x, z, r)));
  rocks.forEach((ring, k) => {
    const R = rng(hash2(seed, k)), side = ringArea(ring) < 0 ? -1 : 1;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const dx = ring[i] - ring[j], dz = ring[i + 1] - ring[j + 1], l = Math.hypot(dx, dz); if (l < 0.5) continue;
      const nx = (-dz / l) * side, nz = (dx / l) * side;   // into the stone
      for (const row of ROWS) for (let s = R() * GAP; s < l; s += GAP * (0.8 + R() * 0.4)) {
        const q = s / l, ex = ring[j] + dx * q, ez = ring[j + 1] + dz * q, water = wet(ex - nx * 2, ez - nz * 2); if (!water) continue;
        const d = row + (R() - 0.5) * 0.7, x = ex + nx * d, z = ez + nz * d; if (x < 0 || z < 0 || x >= S || z >= S) continue;
        out.push({ kind: NAMES[Math.floor(R() * 3)], x, y: Math.max(height(ex + nx * 1.5, ez + nz * 1.5), water.level - 0.1) - (row < 0 ? 0.7 : 0.25), z, a: R() * 6.283, scale: +(0.8 + R() * 0.7).toFixed(2) });
      }
    }
  });
  return out;
}
