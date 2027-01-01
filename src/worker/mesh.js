// Growing vertex buffers for solid geometry.
export class Mesh {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.info = []; this.col = []; this.idx = []; }
  get n() { return this.pos.length / 3; }
  v(x, y, z, nx, ny, nz, u, v, info, c) { this.pos.push(x, y, z); this.nor.push(nx * 127, ny * 127, nz * 127); this.uv.push(u, v); this.info.push(info[0], info[1], info[2], info[3]); this.col.push(c[0], c[1], c[2]); return this.pos.length / 3 - 1; }
  tri(a, b, c) { this.idx.push(a, b, c); }
  /** Four corners in order round the face; uv runs in metres from the first corner. */
  face(p, info, c, uv) {
    const ux = p[1][0] - p[0][0], uy = p[1][1] - p[0][1], uz = p[1][2] - p[0][2], k = p.length - 1, vx = p[k][0] - p[0][0], vy = p[k][1] - p[0][1], vz = p[k][2] - p[0][2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const W = Math.hypot(ux, uy, uz), H = Math.hypot(vx, vy, vz), t = uv || [[0, 0], [W, 0], [W, H], [0, H]], o = this.n;
    p.forEach((q, i) => this.v(q[0], q[1], q[2], nx, ny, nz, t[i][0], t[i][1], info, c));
    for (let i = 2; i < p.length; i++) this.tri(o, o + i - 1, o + i);
  }
  /** Box standing on y, turned so its local x axis points along (dx, dz). */
  box(cx, y, cz, w, h, d, dx, dz, info, c, bottom = false) {
    const X = (a, b) => cx + dx * a - dz * b, Z = (a, b) => cz + dz * a + dx * b, a = w / 2, b = d / 2, t = y + h;
    const P = (i, yy, j) => [X(i * a, j * b), yy, Z(i * a, j * b)];
    this.face([P(-1, y, 1), P(1, y, 1), P(1, t, 1), P(-1, t, 1)], info, c); this.face([P(1, y, -1), P(-1, y, -1), P(-1, t, -1), P(1, t, -1)], info, c);
    this.face([P(1, y, 1), P(1, y, -1), P(1, t, -1), P(1, t, 1)], info, c); this.face([P(-1, y, -1), P(-1, y, 1), P(-1, t, 1), P(-1, t, -1)], info, c);
    this.face([P(-1, t, 1), P(1, t, 1), P(1, t, -1), P(-1, t, -1)], info, c); if (bottom) this.face([P(-1, y, -1), P(1, y, -1), P(1, y, 1), P(-1, y, 1)], info, c);
  }
  tube(cx, y, cz, r0, r1, h, info, c, m = 12) {
    // a tapered wall leans, so its normal tilts: up for a cone narrowing
    // to the top (a roof), down for one flaring out (an underside)
    const ny = h ? (r0 - r1) / h : 0, nl = Math.hypot(1, ny);
    const o = this.n; for (let k = 0; k <= m; k++) { const a = (k / m) * 6.28319, s = Math.sin(a), q = Math.cos(a); this.v(cx + q * r0, y, cz + s * r0, q / nl, ny / nl, s / nl, (k / m) * 6.283 * r0, 0, info, c); this.v(cx + q * r1, y + h, cz + s * r1, q / nl, ny / nl, s / nl, (k / m) * 6.283 * r0, h, info, c); if (k) { const b = o + k * 2; this.tri(b - 2, b - 1, b); this.tri(b, b - 1, b + 1); } }
  }
  done() { return { pos: new Float32Array(this.pos), nor: new Int8Array(this.nor), uv: new Float32Array(this.uv), info: new Float32Array(this.info), col: new Uint8Array(this.col), idx: new Uint32Array(this.idx) }; }
}
