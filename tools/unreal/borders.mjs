// Streets near the border of a tile. The map cuts them there, and a tile alone does not know that the street next door
// reaches over with its edge and sidewalk, or that a junction lies just behind the border.
import { Paint, buildNodes, drawRoads } from '../../src/worker/ground.js';

const Q = 16384, WIDE = 16;   // steps across a tile in the map data; metres from a border that a street next door can reach
const urban = (map) => map.buildings.length > 150;

/** `maps(dx, dy)` gives the map data of the tile that many steps east and south, or null. All roads come back in this tile's metres. */
export function roadsAround(maps, S) {
  const out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const m = maps(dx, dy); if (!m) continue; const town = urban(m);
    for (const r of m.roads) {
      const pts = Array.from(r.pts, (v, i) => v + (i % 2 ? dy : dx) * S); let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); z0 = Math.min(z0, pts[i + 1]); z1 = Math.max(z1, pts[i + 1]); }
      const reach = 60; if (x1 < -reach || z1 < -reach || x0 > S + reach || z0 > S + reach) continue;
      out.push({ ...r, pts, raw: r.raw.map((v, i) => v + (i % 2 ? dy : dx) * Q), seed: [r.pts[0], r.pts[1]], town, own: !dx && !dy, inner: x0 > reach && z0 > reach && x1 < S - reach && z1 < S - reach });
    }
  }
  buildNodes(out); return out;
}

/** The streets of all these tiles painted together, for the band along the border. */
export function borderPaint(roads) {
  const list = roads.filter((r) => !r.inner), paint = new Paint(); paint.marks = new Paint();   // the lines on the asphalt are meshes, not part of the picture
  drawRoads(paint, list, buildNodes(list), (r) => r.town); return { ...paint.done(), band: WIDE };
}

/** The painted lines of the neighbours' streets where they reach into this tile, added to the tile's own. */
export function borderMarks(roads, marks, S) {
  const list = roads.filter((r) => !r.inner), paint = new Paint(); paint.marks = new Paint();
  drawRoads(paint, list.filter((r) => !r.own), buildNodes(list), (r) => r.town); const { pos, col, idx } = paint.marks.done(), n = marks.pos.length / 2, keep = [];
  for (let t = 0; t < idx.length; t += 3) { const v = [idx[t], idx[t + 1], idx[t + 2]], x = v.map((i) => pos[i * 2]), z = v.map((i) => pos[i * 2 + 1]); if (Math.max(...x) > 0 && Math.max(...z) > 0 && Math.min(...x) < S && Math.min(...z) < S) keep.push(...v.map((i) => i + n)); }
  const join = (a, b) => { const c = new a.constructor(a.length + b.length); c.set(a); c.set(b, a.length); return c; };
  return { pos: join(marks.pos, pos), col: join(marks.col, col), idx: join(marks.idx, keep) };
}

/** Is this spot on a street of a neighbour tile? For trees and lamps, which only know their own streets. */
export function onNeighbour(roads, S) {
  const near = roads.filter((r) => !r.own && r.cls !== 'rail');
  return (x, z) => {
    if (Math.min(x, z, S - x, S - z) > WIDE) return false;
    for (const r of near) for (let i = 2; i < r.pts.length; i += 2) {
      const ax = r.pts[i - 2], az = r.pts[i - 1], dx = r.pts[i] - ax, dz = r.pts[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(ax + dx * t - x, az + dz * t - z) < r.width / 2 + 0.3) return true;
    }
    return false;
  };
}
