// One light mesh for a whole tile, for when it is kilometres away: coarse ground, water, plain buildings and trees as simple shapes.
import { N } from '../../src/worker/dem.js';

const STEP = 2, SKIRT = 8, SMALL = 3, PLAIN = 23;   // ground cells to join, metres down at the edge, smallest trim in square metres, the wall kind without windows

/** Ground with half the points. The edge hangs down a little, so that no gap shows beside a detailed tile. */
function ground(t, S, normals) {
  const V = N / STEP + 1, pos = [], uv = [], idx = [], add = (i, j, down) => { const o = (j * STEP * (N + 1) + i * STEP) * 3, p = t.terrain.pos; pos.push(p[o], p[o + 1] - down, p[o + 2]); uv.push(p[o] / S, p[o + 2] / S); return pos.length / 3 - 1; };
  for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) add(i, j, 0);
  for (let j = 0; j + 1 < V; j++) for (let i = 0; i + 1 < V; i++) { const o = j * V + i; idx.push(o, o + V, o + 1, o + 1, o + V, o + V + 1); }
  const top = idx.length, rim = []; for (let i = 0; i < V - 1; i++) rim.push([i, 0]); for (let j = 0; j < V - 1; j++) rim.push([V - 1, j]); for (let i = V - 1; i > 0; i--) rim.push([i, V - 1]); for (let j = V - 1; j > 0; j--) rim.push([0, j]);
  const low = rim.map(([i, j]) => add(i, j, SKIRT)), high = rim.map(([i, j]) => j * V + i);
  for (let k = 0; k < rim.length; k++) { const n = (k + 1) % rim.length; idx.push(high[k], high[n], low[k], low[k], high[n], low[n]); }
  const land = { pos: new Float32Array(pos), uvs: [new Float32Array(uv)], idx: new Uint32Array(idx) };
  return { ...land, nor: normals(land.pos, land.idx.subarray(0, top)) };   // the hanging edge must not shade the ground beside it
}

/** All buildings in one, without gutters, frames and other trim that nobody sees from there. */
function buildings(blocks) {
  const pos = [], nor = [], uv = [], info = [], col = [], idx = [];
  for (const b of blocks) {
    const seen = new Map(), P = (i, k) => b.pos[i * 3 + k];
    for (let t = 0; t < b.idx.length; t += 3) {
      const tri = [b.idx[t], b.idx[t + 1], b.idx[t + 2]];
      if (Math.floor(b.info[tri[0] * 4] + 0.01) === PLAIN) {
        const [u, v] = [1, 2].map((q) => [0, 1, 2].map((k) => P(tri[q], k) - P(tri[0], k)));
        if (Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2 < SMALL) continue;
      }
      for (const i of tri) {
        if (!seen.has(i)) {
          seen.set(i, pos.length / 3);
          for (let k = 0; k < 3; k++) { pos.push(P(i, k)); nor.push(b.nor[i * 3 + k]); col.push(b.col[i * 3 + k]); }
          uv.push(b.uv[i * 2], b.uv[i * 2 + 1]); for (let k = 0; k < 4; k++) info.push(b.info[i * 4 + k]);
        }
        idx.push(seen.get(i));
      }
    }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), info: new Float32Array(info), col: new Uint8Array(col), idx: new Uint32Array(idx) };
}

// The shapes of unreal/Tools/trees.mjs in a few triangles: [bottom, widest, top, half width], metres.
const TREES = [[2.6, 6, 11, 4], [4.3, 9, 14.5, 4.5], [0.6, 1.2, 11, 2.2], [3.6, 5, 13, 2.6]], GREEN = [[74, 92, 44], [80, 98, 48], [44, 62, 42], [56, 72, 44]];

function trees(rows, wanted) {
  const pos = [], nor = [], col = [], idx = [];
  for (let i = 0; i < rows.length; i += 5) {
    const [x, y, z, s] = rows.slice(i, i + 4), kind = Math.min(3, Math.max(0, rows[i + 4])); if (!wanted(kind)) continue;
    const [low, mid, top, wide] = TREES[kind], o = pos.length / 3, turn = (x * 7 + z * 3) % 6.28, shade = 0.85 + (Math.abs(Math.sin(x * 12.9 + z * 78.2)) * 0.3);
    const put = (px, py, pz, n) => { pos.push(x + px * s, y + py * s, z + pz * s); const l = Math.hypot(...n); nor.push(...n.map((v) => v / l)); col.push(...GREEN[kind].map((v) => Math.min(255, v * shade))); };
    put(0, low, 0, [0, -1, 0]); for (let k = 0; k < 4; k++) { const a = turn + k * Math.PI / 2, c = Math.cos(a), d = Math.sin(a); put(c * wide, mid, d * wide, [c, 0.35, d]); } put(0, top, 0, [0, 1, 0]);
    for (let k = 0; k < 4; k++) { const a = o + 1 + k, b = o + 1 + ((k + 1) % 4); idx.push(o, a, b, a, o + 5, b); }
  }
  const n = pos.length / 3, info = new Float32Array(n * 4); for (let i = 0; i < n; i++) info[i * 4] = PLAIN;
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(n * 2), info, col: new Uint8Array(col), idx: new Uint32Array(idx) };
}

/** `t` is the tile as the game shows it, `plain` the same tile built without house models. Leaves are apart, because they fall in autumn. */
export function farMeshes(t, plain, S, { normals, solid }) {
  const far = [{ name: 'terrain', material: 'M_Ground', ...ground(t, S, normals) }];
  if (t.water.idx.length) far.push({ name: 'water', material: 'M_Water', pos: t.water.pos, nor: normals(t.water.pos, t.water.idx), idx: t.water.idx });
  for (const [name, m] of [['buildings', buildings(plain.buildings)], ['conifers', trees(t.trees, (k) => k > 1)]]) if (m.idx.length) far.push(solid(name, 'M_Facade', m));
  const green = trees(t.trees, (k) => k < 2);
  return { far, leaves: green.idx.length ? [solid('leaves', 'M_Facade', green)] : [] };
}
