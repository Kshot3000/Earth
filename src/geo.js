// Web Mercator tile maths and the position of the sun and moon.
export const Z = 14; // detail tiles
export const FAR_Z = 12; // distance tiles
export const Q = 16384; // integer steps across a tile in stored tiles
const RAD = Math.PI / 180;
const CIRC = 40075016.686;

export function lonLatToTile(lon, lat, z = Z) {
  const n = 2 ** z;
  return [((lon + 180) / 360) * n, ((1 - Math.asinh(Math.tan(lat * RAD)) / Math.PI) / 2) * n];
}
export function tileToLonLat(x, y, z = Z) {
  const n = 2 ** z;
  return [(x / n) * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) / RAD];
}
export const tileMetres = (lat, z = Z) => (CIRC * Math.cos(lat * RAD)) / 2 ** z;

/** Local flat frame around one point: x east, z south, in metres. */
export class Frame {
  constructor(lon, lat) {
    this.lon = lon; this.lat = lat;
    [this.ox, this.oy] = lonLatToTile(lon, lat);
    this.S = tileMetres(lat);
  }
  // Tile-x difference the short way round, so a frame beside the antimeridian
  // still places points and tiles just across it a few streets away, not a
  // whole world (2 ** Z tiles) in the wrong direction.
  dx(x) { const n = 2 ** Z; return (((x - this.ox + n / 2) % n) + n) % n - n / 2; }
  toWorld(lon, lat) { const [x, y] = lonLatToTile(lon, lat); return [this.dx(x) * this.S, (y - this.oy) * this.S]; }
  toLonLat(x, z) { return tileToLonLat(this.ox + x / this.S, this.oy + z / this.S); }
  tileOrigin(tx, ty) { return [this.dx(tx) * this.S, (ty - this.oy) * this.S]; }
}

/** Sun azimuth (from north, clockwise) and elevation, radians. Good to about 0.1 degrees. */
export function sunPosition(date, lon, lat) {
  const d = date.getTime() / 86400000 - 10957.5; // days since J2000
  const g = (357.529 + 0.98560028 * d) * RAD;
  const L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  return horizontal(Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), Math.asin(Math.sin(e) * Math.sin(L)), d, lon, lat);
}
export function moonPosition(date, lon, lat) {
  const d = date.getTime() / 86400000 - 10957.5;
  const L = (218.316 + 13.176396 * d) * RAD, M = (134.963 + 13.064993 * d) * RAD, F = (93.272 + 13.22935 * d) * RAD;
  const l = L + 6.289 * RAD * Math.sin(M), b = 5.128 * RAD * Math.sin(F), e = 23.439 * RAD;
  const ra = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l));
  const dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
  const phase = (((d - 5.597) / 29.530588) % 1 + 1) % 1; // 0 new, 0.5 full
  return { ...horizontal(ra, dec, d, lon, lat), phase };
}
function horizontal(ra, dec, d, lon, lat) {
  const H = (280.46061837 + 360.98564736629 * d + lon) * RAD - ra, p = lat * RAD;
  const el = Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(p) - Math.sin(p) * Math.cos(H));
  return { az: (az + 2 * Math.PI) % (2 * Math.PI), el };
}

/** Small deterministic random generator, so a place looks the same every visit. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };

// Rough boxes of the big dry regions, used only where no imagery or land cover exists.
const DRY = [[-18, 14, 60, 34], [44, 22, 75, 38], [-118, 30, -103, 41], [115, -32, 143, -19], [-72, -30, -67, -17], [85, 36, 112, 46], [12, -29, 24, -18]];
export const isDry = (lon, lat) => DRY.some(([w, s, e, n]) => lon > w && lon < e && lat > s && lat < n);
