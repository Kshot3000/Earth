// Where animals live, worked out from the map: gulls on the beach, geese by the ponds, deer along the woods, cows by the barns.
// Only the homes are fixed here. Which animals are out, and what they do, AEarthAnimals decides from the hour, the month and the weather.
import { hash2, rng } from '../../src/geo.js';
import { inside, ringArea } from '../../src/worker/buildings.js';
import { obstacles, tightBox } from './extras.mjs';

/** Region to animals. Another part of the world gets its own list: every kind here lives round Kenosha and Racine all year or part of it. */
export const MIDWEST = ['gull', 'goose', 'mallard', 'pigeon', 'crow', 'hawk', 'squirrel', 'rabbit', 'deer', 'cow', 'horse', 'cat'];

/** `f` is the map data of a tile after `obstacles` could use it, `t` the built tile. Returns homes: { kind, x, z, r, n, level? }, r in metres. */
export function animals(f, t, S, seed, lakeLevel, live = MIDWEST) {
  const out = [], free = obstacles(f, S), R = rng(hash2(seed, 311)), some = (a, b) => a + Math.floor(R() * (b - a + 1)), wet = (x, z) => t.waters.find((w) => inside(x, z, w.rings[0]) && !w.rings.slice(1).some((r) => inside(x, z, r)));
  /** The largest circle up to `want` metres with no house, street or water in it, or 0. */
  const room = (x, z, want, least) => { for (let r = want; r >= least; r *= 0.75) { let ok = free(x, z, 1); for (let k = 0; ok && k < 20; k++) { const a = k * 0.628, q = k < 10 ? r : r * 0.5; ok = free(x + Math.cos(a) * q, z + Math.sin(a) * q, 0.8); } if (ok) return r; } return 0; };
  const home = (kind, x, z, r, n, level) => { if (live.includes(kind) && x > 0 && z > 0 && x < S && z < S) out.push({ kind, x, z, r: +r.toFixed(1), n, ...(level == null ? {} : { level }) }); };
  const apart = (kind, x, z, d) => !out.some((o) => o.kind === kind && Math.hypot(o.x - x, o.z - z) < d);
  const on = (kinds, x, z) => f.areas.some((a) => kinds.test(a.kind) && inside(x, z, a.rings[0]));
  /** Points every `step` metres along a ring, with the direction to its left and right. */
  const along = (r, step, done) => { let left = R() * step; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const dx = r[i] - r[j], dz = r[i + 1] - r[j + 1], l = Math.hypot(dx, dz); for (; left < l; left += step) done(r[j] + dx * left / l, r[j + 1] + dz * left / l, -dz / l, dx / l); left -= l; } };

  for (const w of t.waters) {
    const lake = w.level === lakeLevel && Math.abs(ringArea(w.rings[0])) > 60000, pond = !lake && Math.abs(ringArea(w.rings[0])) > 700;
    if (!lake && !pond) continue;
    along(w.rings[0], lake ? 45 : 70, (x, z, nx, nz) => {
      for (const s of [1, -1]) {
        const dry = (d) => [x + nx * s * d, z + nz * s * d], [lx, lz] = dry(lake ? 9 : 14); if (lx < 0 || lz < 0 || lx > S || lz > S || wet(lx, lz)) continue;
        if (lake && on(/^(sand|pier)$/, lx, lz) && apart('gull', lx, lz, 90)) home('gull', lx, lz, Math.max(5, room(lx, lz, 14, 5)), some(4, 10));
        if (pond && !on(/^(parking|farm|wood)$/, lx, lz) && apart('goose', lx, lz, 220)) { const r = room(lx, lz, 16, 6); if (r && R() < 0.7) home('goose', lx, lz, r, some(5, 14)); }
        const [mx, mz] = dry(lake ? -14 : -9), clear = [0, 1, 2, 3, 4, 5].every((k) => wet(mx + Math.cos(k * 1.05) * 7, mz + Math.sin(k * 1.05) * 7) === w);
        // Ducks like still water: ponds, and the harbor behind its piers.
        if (clear && !f.areas.some((a) => a.kind === 'pier' && inside(mx, mz, a.rings[0])) && apart('mallard', mx, mz, 160) && (pond || f.areas.some((a) => a.kind === 'pier' && Math.hypot(a.rings[0][0] - mx, a.rings[0][1] - mz) < 120))) home('mallard', mx, mz, 7, some(2, 7), w.level);
        break;
      }
    });
  }
  for (const a of f.areas) {
    const r = a.rings[0], A = Math.abs(ringArea(r)), b = A > 300 ? tightBox(r) : null; if (!b) continue;
    const spot = () => { for (let k = 0; k < 12; k++) { const u = (R() - 0.5) * b.l, v = (R() - 0.5) * b.w, x = b.x + b.c * u - b.s * v, z = b.z + b.s * u + b.c * v; if (inside(x, z, r)) return [x, z]; } return null; };
    if (/^(plaza|commercial)$/.test(a.kind)) for (let k = 0; k < Math.min(6, A / 9000 + 0.5); k++) { const p = spot(), q = p && room(p[0], p[1], 7, 3); if (q && apart('pigeon', p[0], p[1], 130)) home('pigeon', p[0], p[1], q, some(5, 12)); }
    if (/^(farm|meadow|park|golf)$/.test(a.kind)) for (let k = 0; k < Math.min(5, A / 90000 + 0.4); k++) { const p = spot(), q = p && room(p[0], p[1], 18, 6); if (q && apart('crow', p[0], p[1], 350)) home('crow', p[0], p[1], q, some(2, 5)); }
    if (/^(farm|meadow|wood)$/.test(a.kind) && A > 60000 && R() < 0.5) { const p = spot(); if (p && apart('hawk', p[0], p[1], 1100)) home('hawk', p[0], p[1], 90, 1); }
    if (a.kind === 'wood' && A > 12000) along(r, 160, (x, z, nx, nz) => { for (const s of [1, -1]) { const px = x + nx * s * 16, pz = z + nz * s * 16; if (inside(px, pz, r) || !apart('deer', px, pz, 420)) continue; const q = room(px, pz, 26, 11); if (q) { home('deer', px, pz, q, some(1, 5)); break; } } });
  }
  for (const b of f.buildings) {
    if (b.kind === 'barn') {
      const q = tightBox(b.ring); if (!q || q.l * q.w < 200 || R() > 0.5 || !apart('cow', q.x, q.z, 260) || !apart('horse', q.x, q.z, 200)) continue;
      let best = null; for (let k = 0; k < 16; k++) { const a = k * 0.393, d = q.l / 2 + 34, x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d, r = room(x, z, 30, 13); if (r > (best?.r || 0)) best = { x, z, r }; }
      if (best) { if (R() < 0.7) home('cow', best.x, best.z, best.r, Math.min(16, Math.max(5, Math.round(best.r * 0.45)))); else home('horse', best.x, best.z, best.r, some(2, 4)); }
    }
    if (b.kind === 'house' && R() < 0.05) { const a = R() * 6.283, x = b.ring[0] + Math.cos(a) * 7, z = b.ring[1] + Math.sin(a) * 7, cat = R() < 0.3, q = room(x, z, 6, 2.5); if (q) home(cat ? 'cat' : 'rabbit', x, z, q, cat ? 1 : some(1, 3)); }
  }
  // Squirrels belong to a tree: that is where they run.
  for (let i = 0; i + 4 < t.trees.length; i += 5) { if (R() > 0.022 || t.trees[i + 4] > 3) continue; const x = t.trees[i], z = t.trees[i + 2]; if (free(x + 2, z, 0.6) && free(x - 2, z, 0.6) && !on(/^farm$/, x, z) && apart('squirrel', x, z, 45)) home('squirrel', x, z, 5, some(1, 2)); }
  return out;
}
