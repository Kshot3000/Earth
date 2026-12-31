// Turns either a baked city tile or a live vector tile into plain metre-based features.
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { Q } from '../geo.js';

export function decodeRing(d, k) {
  const n = d.length - (d.length % 2); // a trailing half-pair is corrupt data, not a NaN point
  const out = new Array(n); let x = 0, y = 0;
  for (let i = 0; i < n; i += 2) { x += d[i]; y += d[i + 1]; out[i] = x * k; out[i + 1] = y * k; }
  return out;
}

/** Stored tile -> features in tile-local metres. `S` is the tile size in metres. */
export function fromBaked(t, S) {
  const k = S / Q;
  return {
    buildings: (t.b || []).map(([kind, h, min, d]) => ({ kind, h: h / 10, min: min / 10, ring: decodeRing(d, k) })),
    roads: (t.r || []).map(([cls, n, oneway, speed, level, d]) => ({ cls, name: n < 0 ? '' : t.n?.[n] ?? '', oneway, speed, level, pts: decodeRing(d, k), raw: ends(d) })),
    areas: (t.a || []).map(([kind, ...rings]) => ({ kind, rings: rings.map((r) => decodeRing(r, k)) })),
    trees: (t.t || []).map((v) => v * k),
    objects: (t.o || []).map(([kind, x, y]) => ({ kind, x: x * k, z: y * k })),
    places: (t.p || []).map(([name, cat, x, y]) => ({ name, cat, x: x * k, z: y * k })),
  };
}
function ends(d) { let x = 0, y = 0; for (let i = 0; i + 1 < d.length; i += 2) { x += d[i]; y += d[i + 1]; } return [d[0], d[1], x, y]; }

const LANDCOVER = { wood: 'wood', forest: 'wood', grass: 'grass', farmland: 'farm', sand: 'sand', ice: 'ice', wetland: 'wetland', rock: 'rock' };
const LANDUSE = { residential: 'residential', commercial: 'commercial', retail: 'commercial', industrial: 'industrial', pitch: 'pitch', playground: 'playground', track: 'track', cemetery: 'park', school: 'park', university: 'park', college: 'park', stadium: 'park', quarry: 'dirt', garages: 'commercial' };
const ROAD = { motorway: 'motorway', trunk: 'trunk', primary: 'primary', secondary: 'secondary', tertiary: 'tertiary', minor: 'residential', service: 'service', track: 'track', path: 'footway', rail: 'rail', transit: 'rail' };
const ORDER = ['ice', 'residential', 'commercial', 'industrial', 'farm', 'meadow', 'park', 'grass', 'wood', 'wetland', 'dirt', 'sand', 'track', 'pitch', 'playground', 'plaza', 'water', 'rock', 'runway', 'parking', 'pier'];

/** OpenMapTiles vector tile (what OpenFreeMap serves) -> the same stored tile format. */
export function fromVectorTile(buffer) {
  const vt = new VectorTile(new PbfReader(buffer));
  const t = { v: 1, b: [], r: [], a: [], t: [], o: [], p: [], n: [] };
  const each = (name, fn) => { const l = vt.layers[name]; if (l) for (let i = 0; i < l.length; i++) { const f = l.feature(i); fn(f, f.properties, Q / l.extent); } };
  const areas = [];
  const addArea = (kind, f, s) => { if (f.type === 3) for (const poly of polygons(f.loadGeometry())) areas.push([kind, ...poly.map((r) => delta(r, s, true))]); };
  const zones = [];
  each('landcover', (f, p, s) => { const k = p.subclass === 'park' ? 'park' : p.subclass === 'meadow' || p.subclass === 'grassland' || p.subclass === 'scrub' ? 'meadow' : p.subclass === 'beach' ? 'sand' : LANDCOVER[p.class]; if (k) addArea(k, f, s); });
  each('landuse', (f, p, s) => { const k = LANDUSE[p.class]; if (!k) return; addArea(k, f, s); if (k === 'commercial' || k === 'industrial') zones.push([k, f.loadGeometry(), s]); });
  each('park', (f, p, s) => addArea('park', f, s));
  let ocean = false;
  each('water', (f, p, s) => { if (p.class === 'ocean') ocean = true; if (p.brunnel !== 'tunnel') addArea(p.class === 'ocean' ? 'ocean' : 'water', f, s); });
  each('aeroway', (f, p, s) => { if (f.type === 3) addArea('runway', f, s); else if (f.type === 2) for (const l of f.loadGeometry()) t.r.push([p.class === 'runway' ? 'runway' : 'taxiway', -1, 0, 0, 0, delta(l, s)]); });
  const rank = (k) => ORDER.indexOf(k === 'ocean' ? 'water' : k);
  t.a = areas.sort((a, b) => rank(a[0]) - rank(b[0]));

  each('building', (f, p, s) => {
    if (f.type !== 3) return;
    for (const [outer] of polygons(f.loadGeometry())) {
      let cx = 0, cy = 0; for (const q of outer) { cx += q.x; cy += q.y; }
      cx = (cx / outer.length) * s; cy = (cy / outer.length) * s;
      if (cx < 0 || cy < 0 || cx >= Q || cy >= Q) continue; // the neighbour owns it
      const area = Math.abs(shoelace(outer)) * s * s * 0.0115; // near enough m2 for a guess at mid latitudes
      let h = p.render_height || 0; if (h === 5) h = 0; // 5 m is the "unknown" value
      const zone = zones.find(([, g, zs]) => g.some((r) => inRing(cx / zs, cy / zs, r)));
      const kind = h > 14 ? (area > 500 ? 'civic' : 'apartment') : area < 45 ? 'garage' : zone ? (zone[0] === 'industrial' ? 'industrial' : 'retail') : area < 300 ? 'house' : area > 3500 ? 'industrial' : 'apartment';
      t.b.push([kind, Math.round(h * 10), Math.round((p.render_min_height || 0) * 10), delta(outer, s, true)]);
    }
  });

  const names = new Map(), labels = [];
  each('transportation_name', (f, p, s) => { const n = p['name:latin'] || p.name || p.ref; if (n && f.type === 2) for (const l of f.loadGeometry()) labels.push([n, l.map((q) => [q.x * s, q.y * s])]); });
  const lines = [];
  each('transportation', (f, p, s) => {
    let cls = ROAD[p.class]; if (!cls || p.brunnel === 'tunnel' || f.type !== 2) return;
    if (p.ramp && cls !== 'residential') cls += '_link';
    if (p.class === 'service' && p.service) cls = p.service === 'parking_aisle' || p.service === 'driveway' || p.service === 'alley' ? p.service : 'service';
    if (p.subclass === 'tram') cls = 'tram';
    for (const l of f.loadGeometry()) for (const c of clipLine(l.map((q) => [q.x * s, q.y * s]))) lines.push({ cls, oneway: p.oneway || 0, level: p.brunnel === 'bridge' ? Math.max(1, p.layer || 1) : 0, pts: c });
  });
  for (const l of splitAtJunctions(lines)) {
    const m = l.pts[l.pts.length >> 1], name = nearestLabel(labels, m, l.pts[0]);
    let ni = -1; if (name) { if (!names.has(name)) names.set(name, names.size); ni = names.get(name); }
    t.r.push([l.cls, ni, l.oneway, 0, l.level, deltaPairs(l.pts)]);
  }
  t.n = [...names.keys()];
  each('poi', (f, p, s) => { const q = f.loadGeometry()[0]?.[0]; const n = p['name:latin'] || p.name; if (n && q && q.x >= 0 && q.y >= 0 && q.x * s < Q && q.y * s < Q) t.p.push([n, String(p.subclass || p.class).replace(/_/g, ' '), Math.round(q.x * s), Math.round(q.y * s)]); });
  t.ocean = ocean;
  return t;
}

function delta(ring, s, closed) {
  const out = []; let px = 0, py = 0, n = ring.length;
  if (closed && n > 1 && ring[0].x === ring[n - 1].x && ring[0].y === ring[n - 1].y) n--;
  for (let i = 0; i < n; i++) { const x = Math.round(ring[i].x * s), y = Math.round(ring[i].y * s); out.push(x - px, y - py); px = x; py = y; }
  return out;
}
function deltaPairs(pts) { const out = []; let px = 0, py = 0; for (const [a, b] of pts) { const x = Math.round(a), y = Math.round(b); out.push(x - px, y - py); px = x; py = y; } return out; }
function shoelace(r) { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j].x - r[i].x) * (r[j].y + r[i].y); return a / 2; }
function inRing(x, y, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i].y > y !== r[j].y > y && x < ((r[j].x - r[i].x) * (y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) c = !c; return c; }
function polygons(rings) { // group outer rings with their holes by winding
  const out = []; let sign = 0;
  for (const r of rings) { const a = shoelace(r); if (!a) continue; if (!sign) sign = Math.sign(a); if (Math.sign(a) === sign) out.push([r]); else out[out.length - 1]?.push(r); }
  return out;
}

/** Cut a polyline to the tile square, returning the pieces inside. */
export function clipLine(pts, max = Q) {
  const out = []; let cur = null;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], dx = x1 - x0, dy = y1 - y0;
    let a = 0, b = 1, ok = true;
    for (const [p, q] of [[-dx, x0], [dx, max - x0], [-dy, y0], [dy, max - y0]]) {
      if (p === 0) { if (q < 0) ok = false; } else { const r = q / p; if (p < 0) a = Math.max(a, r); else b = Math.min(b, r); }
    }
    if (!ok || a > b) { cur = null; continue; }
    if (!cur || a > 0) { cur = [[x0 + dx * a, y0 + dy * a]]; out.push(cur); }
    cur.push([x0 + dx * b, y0 + dy * b]);
    if (b < 1) cur = null;
  }
  return out.filter((l) => l.length > 1 && Math.hypot(l[0][0] - l[l.length - 1][0], l[0][1] - l[l.length - 1][1]) + l.length > 3);
}

/** Live tiles merge streets and drop junction points, so find them again and split there. */
export function splitAtJunctions(lines) {
  const drive = (l) => !/foot|rail|tram/.test(l.cls);
  const key = (p) => Math.round(p[0] / 2) * 40000 + Math.round(p[1] / 2);
  const cell = 256, grid = new Map();
  lines.forEach((l, li) => { if (!drive(l)) return; for (let i = 1; i < l.pts.length; i++) {
    const [ax, ay] = l.pts[i - 1], [bx, by] = l.pts[i];
    for (let gx = Math.floor((Math.min(ax, bx) - 8) / cell); gx <= Math.floor((Math.max(ax, bx) + 8) / cell); gx++)
      for (let gy = Math.floor((Math.min(ay, by) - 8) / cell); gy <= Math.floor((Math.max(ay, by) + 8) / cell); gy++) { const k = gx * 1000 + gy; (grid.get(k) || grid.set(k, []).get(k)).push([li, i]); }
  } });
  const inserts = new Map();
  lines.forEach((l, li) => { if (!drive(l)) return; for (const end of [0, l.pts.length - 1]) {
    const p = l.pts[end]; let best = null, bd = 10;
    for (const [lj, i] of grid.get(Math.floor(p[0] / cell) * 1000 + Math.floor(p[1] / cell)) || []) {
      if (lj === li || lines[lj].level !== l.level) continue;
      const [ax, ay] = lines[lj].pts[i - 1], [bx, by] = lines[lj].pts[i], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
      const u = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / L)), qx = ax + dx * u, qy = ay + dy * u, d = Math.hypot(p[0] - qx, p[1] - qy);
      if (d < bd) { bd = d; best = [lj, i, u, qx, qy]; }
    }
    if (best) { const [lj, i, u, qx, qy] = best; const q = [Math.round(qx), Math.round(qy)]; l.pts[end] = q; (inserts.get(lj) || inserts.set(lj, []).get(lj)).push([i, u, q]); }
  } });
  for (const [li, list] of inserts) { list.sort((a, b) => b[0] - a[0] || b[1] - a[1]); for (const [i, , q] of list) lines[li].pts.splice(i, 0, q); }
  const count = new Map();
  for (const l of lines) if (drive(l)) for (const p of l.pts) count.set(key(p), (count.get(key(p)) || 0) + 1);
  const out = [];
  for (const l of lines) {
    if (!drive(l)) { out.push(l); continue; }
    let cur = [l.pts[0]];
    for (let i = 1; i < l.pts.length; i++) {
      const p = l.pts[i], q = cur[cur.length - 1];
      if (key(p) === key(q)) continue;
      cur.push(p);
      if (count.get(key(p)) > 1 && i < l.pts.length - 1) { out.push({ ...l, pts: cur }); cur = [p]; }
    }
    if (cur.length > 1) out.push({ ...l, pts: cur });
  }
  return out;
}
function nearestLabel(labels, m, first) {
  let best = '', bd = 60;
  const x = (m[0] + first[0]) / 2, y = (m[1] + first[1]) / 2;
  for (const [n, pts] of labels) for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], dx = pts[i][0] - ax, dy = pts[i][1] - ay, L = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)), d = Math.hypot(x - ax - dx * u, y - ay - dy * u);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}
