// Street network, moving cars and pedestrians. Nobody here gets hurt: people step out of the way.
import * as THREE from 'three';
import { TRAFFIC, COLORS } from './models.js';
import { look } from './people.js';

const lerp = (a, b, t) => a + (b - a) * t, turnTo = (a, b, m) => { let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return a + Math.max(-m, Math.min(m, d)); };
export const signalState = (id, axis, t) => { const c = (t + id * 7.3 + (axis ? 22 : 0)) % 44; return c < 17.5 ? 0 : c < 21 ? 1 : 2; }; // 0 green 1 amber 2 red

export class Network {
  constructor() { this.nodes = new Map(); this.edges = new Set(); }
  add(t) { t.net = t.edges.map((e) => { const p = new Float64Array(e.pts.length); for (let i = 0; i < p.length; i += 2) { p[i] = e.pts[i] + t.x; p[i + 1] = e.pts[i + 1] + t.z; } const o = { ...e, p, tile: t }; this.edges.add(o); for (const [k, end] of [[e.a, 0], [e.b, 1]]) (this.nodes.get(k) || this.nodes.set(k, []).get(k)).push({ e: o, end }); return o; }); }
  remove(t) { for (const o of t.net || []) { o.gone = true; this.edges.delete(o); for (const k of [o.a, o.b]) { const l = this.nodes.get(k)?.filter((q) => q.e !== o); if (l?.length) this.nodes.set(k, l); else this.nodes.delete(k); } } }
}
const carRoad = (e) => /^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living)/.test(e.cls);
/** Is any part of this edge within r of pos? A long road can pass the player while its first point is far away. */
const nearEdge = (e, pos, r) => { const p = e.p; for (let i = 2; i < p.length; i += 2) { const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], l = dx * dx + dz * dz, u = l ? Math.max(0, Math.min(1, ((pos.x - p[i - 2]) * dx + (pos.z - p[i - 1]) * dz) / l)) : 0; if (Math.hypot(pos.x - p[i - 2] - dx * u, pos.z - p[i - 1] - dz * u) < r) return true; } return p.length < 4 && Math.hypot(p[0] - pos.x, p[1] - pos.z) < r; };
export function laneOffsets(e) { const w = e.w; if (/_link/.test(e.cls)) return [0]; if (e.cls === 'motorway') return [-1.6, 1.8]; if (e.one) return [-w / 4, w / 4]; if (w > 12) return [w / 8 + 0.1, (w * 3) / 8 - 0.1]; return [Math.min(1.75, w / 4)]; }
/** Offset polyline for travel along an edge, trimmed clear of the junctions. */
export function lanePath(e, dir, off) {
  const n = e.p.length, src = []; for (let i = 0; i < n; i += 2) { const k = dir > 0 ? i : n - 2 - i; src.push(e.p[k], e.p[k + 1]); }
  let L = 0; for (let i = 2; i < n; i += 2) L += Math.hypot(src[i] - src[i - 2], src[i + 1] - src[i - 1]); let t0 = (dir > 0 ? e.back[0] : e.back[1]) + 1, t1 = (dir > 0 ? e.back[1] : e.back[0]) + (e.ctl[dir > 0 ? 1 : 0] ? 5 : 1); if (t0 + t1 > L * 0.8) { const k = (L * 0.8) / (t0 + t1); t0 *= k; t1 *= k; }
  const out = []; let s = 0; const push = (i, u) => { const dx = src[i] - src[i - 2], dz = src[i + 1] - src[i - 1], l = Math.hypot(dx, dz) || 1; out.push(src[i - 2] + dx * u - (dz / l) * off, src[i - 1] + dz * u + (dx / l) * off); };
  for (let i = 2; i < n; i += 2) { const l = Math.hypot(src[i] - src[i - 2], src[i + 1] - src[i - 1]) || 1e-6; if (!out.length && s + l > t0) push(i, (t0 - s) / l); if (s + l >= L - t1) { push(i, Math.max(0, (L - t1 - s) / l)); break; } if (out.length) push(i, 1); s += l; } return out;
}
const sum = (p) => { const s = [0]; for (let i = 2; i < p.length; i += 2) s.push(s[s.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])); return s; };
function along(c, s) { const a = c.acc; let i = c.seg || 1; if (a[i - 1] > s) i = 1; while (i < a.length - 1 && a[i] < s) i++; c.seg = i; const u = Math.min(1, (s - a[i - 1]) / (a[i] - a[i - 1] || 1)), p = c.path, k = i * 2; return [lerp(p[k - 2], p[k], u), lerp(p[k - 1], p[k + 1], u), p[k] - p[k - 2], p[k + 1] - p[k - 1]]; }

export class Traffic {
  constructor(net, world, models) { this.net = net; this.world = world; this.models = models; this.cars = []; this.t = 0; this.M = new THREE.Matrix4(); this.max = 46; }
  spawn(pos, min, max) {
    const list = this.pool; if (!list?.length) return; const e = list[(Math.random() * list.length) | 0]; if (e.gone || e.len < 14) return; const dir = e.one ? e.one : Math.random() < 0.5 ? 1 : -1, off = laneOffsets(e), path = lanePath(e, dir, off[(Math.random() * off.length) | 0]); if (path.length < 4) return;
    const acc = sum(path), s = Math.random() * acc[acc.length - 1] * 0.8, c = { e, dir, path, acc, s, v: 6, wait: 0, roll: 0, type: pickType(), color: COLORS[(Math.random() * COLORS.length) | 0], seg: 1, h: 0, steer: 0, pitch: 0 }, p = along(c, s), d = Math.hypot(p[0] - pos.x, p[1] - pos.z); if (d < min || d > max || this.cars.some((o) => Math.hypot(o.x - p[0], o.z - p[1]) < 14)) return; c.x = p[0]; c.z = p[1]; c.h = Math.atan2(p[2], p[3]); c.y = this.world.floor(c.x, c.z); this.cars.push(c);
  }
  next(c) {
    const key = c.dir > 0 ? c.e.b : c.e.a, opts = (this.net.nodes.get(key) || []).filter((o) => o.e !== c.e && carRoad(o.e) && !(o.e.one > 0 && o.end === 1) && !(o.e.one < 0 && o.end === 0) && o.e.len > 4); if (!opts.length) return false;
    const n = c.path.length, hx = c.path[n - 2] - c.path[n - 4], hz = c.path[n - 1] - c.path[n - 3], hl = Math.hypot(hx, hz) || 1; const o = opts.map((q) => { const p = q.e.p, m = p.length, d = q.end ? [p[m - 4] - p[m - 2], p[m - 3] - p[m - 1]] : [p[2] - p[0], p[3] - p[1]], l = Math.hypot(...d) || 1; return { ...q, dot: (d[0] * hx + d[1] * hz) / l / hl }; }).filter((q) => q.dot > -0.8).map((q) => ({ ...q, w: Math.random() * (q.dot > 0.8 ? 2.2 : 1) * (q.e.w > 9 ? 1.4 : 1) })).sort((a, b) => b.w - a.w)[0]; if (!o) return false;
    const dir = o.end ? -1 : 1, offs = laneOffsets(o.e), lane = lanePath(o.e, dir, offs[Math.min(offs.length - 1, (Math.random() * offs.length) | 0)]); if (lane.length < 4) return false; const x0 = c.path[n - 2], z0 = c.path[n - 1], x1 = lane[0], z1 = lane[1], gx = lane[2] - x1, gz = lane[3] - z1, gl = Math.hypot(gx, gz) || 1, D = Math.hypot(x1 - x0, z1 - z0) * 0.45, path = [x0, z0];
    for (let k = 1; k < 8; k++) { const u = k / 8, v = 1 - u, a = v * v * v, b = 3 * v * v * u, g = 3 * v * u * u, d = u * u * u; path.push(a * x0 + b * (x0 + (hx / hl) * D) + g * (x1 - (gx / gl) * D) + d * x1, a * z0 + b * (z0 + (hz / hl) * D) + g * (z1 - (gz / gl) * D) + d * z1); } path.push(...lane);
    Object.assign(c, { e: o.e, dir, path, acc: sum(path), s: 0, seg: 1, wait: 0, cleared: false, turn: o.dot < 0.8 ? D * 2.4 : 0 }); return true;
  }
  update(dt, pos, others, density, grip) {
    this.t += dt; if (!(this.scan > 0)) { this.scan = 1.5; this.pool = [...this.net.edges].filter((e) => carRoad(e) && nearEdge(e, pos, 420)).flatMap((e) => (e.w > 9 ? [e, e, e] : [e])); } this.scan -= dt;
    const want = Math.min(this.max, (this.pool?.length || 0) / 3) * density; for (let k = 0; k < 3 && this.cars.length < want; k++) this.spawn(pos, this.warm ? 130 : 25, 380); if (this.t > 4) this.warm = true;
    this.cars = this.cars.filter((c) => !c.dead && !c.e.gone && Math.hypot(c.x - pos.x, c.z - pos.z) < 440);
    for (const c of this.cars) {
      const L = c.acc[c.acc.length - 1], left = L - c.s, fx = Math.sin(c.h), fz = Math.cos(c.h); let vmax = (c.e.speed ? c.e.speed / 3.6 : c.e.w > 9 ? 13.5 : 10.5) * (0.8 + 0.2 * grip); if (c.s < c.turn) vmax = Math.min(vmax, 5.5); let gap = 60, vl = vmax;
      for (const o of this.cars) if (o !== c) { const dx = o.x - c.x, dz = o.z - c.z, a = dx * fx + dz * fz; if (a < 0.5 || a > 45) continue; const side = Math.abs(dx * fz - dz * fx), same = Math.cos(o.h - c.h); if (side < (same > 0.5 ? 1.5 : 1.9) && (same > -0.4 || a < 7 && side < 1.2)) { const g = a - 5; if (g < gap) { gap = g; vl = o.v * Math.max(0, same); } } }
      for (const o of others) { const dx = o.x - c.x, dz = o.z - c.z, a = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx); if (a > 0 && a < 26 && side < (o.r || 0.6) + 1.25 && Math.abs((o.y ?? c.y) - c.y) < 4) { const g = a - 2.6 - (o.r || 0.5); if (g < gap) { gap = g; vl = 0; if (o.player && c.v < 1 && (c.honk = (c.honk || 0) + dt) > 4) { c.honk = -6; this.onHonk?.(c); } } } }
      const end = c.dir > 0 ? 1 : 0, ctl = c.e.ctl[end]; if (ctl === 1) { const p = c.path, n = p.length, st = signalState(c.e.ids[end], Math.abs(p[n - 2] - p[n - 4]) > Math.abs(p[n - 1] - p[n - 3]) ? 1 : 0, this.t); if (st === 2 || (st === 1 && left > c.v * 1.4)) { if (left - 0.4 < gap && left > 0.05) { gap = left - 0.4; vl = 0; } } } else if (ctl === 2 && !c.cleared) { if (left - 0.3 < gap) { gap = left - 0.3; vl = 0; } if (left < 3 && c.v < 0.4) { c.wait += dt; if (c.wait > 1.1 && !this.cars.some((o) => o !== c && o.v > 2 && Math.hypot(o.x - c.x - fx * 9, o.z - c.z - fz * 9) < 8)) c.cleared = true; } }
      const s0 = 1.8 + c.v * 1.15 + (c.v * (c.v - vl)) / 6, a = 2.3 * (1 - (c.v / vmax) ** 4 - (Math.max(0, s0) / Math.max(0.3, gap)) ** 2); c.v = Math.max(0, c.v + Math.max(-7 * grip, a) * dt); if (gap < 0.5) c.v = 0; c.s += c.v * dt; c.roll += (c.v * dt) / 0.34;
      if (c.s >= L && !this.next(c)) { c.s = L; c.v = 0; c.dead = Math.hypot(c.x - pos.x, c.z - pos.z) > 60 || (c.wait += dt) > 6; }
      const p = along(c, c.s), h = Math.atan2(p[2], p[3]); const nh = turnTo(c.h, h, dt * (1.2 + c.v * 0.4)); c.steer = lerp(c.steer, Math.max(-0.5, Math.min(0.5, (((h - c.h + 9.42) % 6.283) - 3.14159) * 1.6)), dt * 6); c.h = nh; c.x = p[0] + (c.px || 0); c.z = p[1] + (c.pz || 0); if (c.px) { c.px *= 0.97; c.pz *= 0.97; if (Math.abs(c.px) + Math.abs(c.pz) < 0.02) c.px = c.pz = 0; }
      const y0 = this.world.floor(c.x - fx * 1.4, c.z - fz * 1.4, c.y), y1 = this.world.floor(c.x + fx * 1.4, c.z + fz * 1.4, c.y); c.y = lerp(c.y, (y0 + y1) / 2, Math.min(1, dt * 12)); c.pitch = Math.atan2(y0 - y1, 2.8);
    }
  }
  draw(fleet) { const e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1); for (const c of this.cars) { this.M.compose(v.set(c.x, c.y + 0.03, c.z), q.setFromEuler(e.set(c.pitch, c.h, 0)), one); fleet.add(c.type, this.M, c.color, c.roll, c.steer, true); } }
}
function pickType() { const r = Math.random(); return r < 0.3 ? 'sedan' : r < 0.62 ? 'suv' : r < 0.8 ? 'pickup' : r < 0.92 ? 'hatchback' : r < 0.985 ? 'van' : 'bus'; }
export const parkedType = (r) => (r < 0.32 ? 'sedan' : r < 0.66 ? 'suv' : r < 0.82 ? 'pickup' : r < 0.95 ? 'hatchback' : 'van');

export class Pedestrians {
  constructor(net, world) { this.net = net; this.world = world; this.list = []; this.max = 44; }
  target(p) { const e = p.e, n = e.p.length, off = p.side * (e.w / 2 + 2.65); let s = p.s; for (let i = 2; i < n; i += 2) { const dx = e.p[i] - e.p[i - 2], dz = e.p[i + 1] - e.p[i - 1], l = Math.hypot(dx, dz) || 1e-6; if (s <= l || i === n - 2) { const u = Math.min(1, s / l); return [e.p[i - 2] + dx * u - (dz / l) * off, e.p[i - 1] + dz * u + (dx / l) * off]; } s -= l; } return [e.p[0], e.p[1]]; }
  spawn(pos, min) { const e = this.pool?.[(Math.random() * this.pool.length) | 0]; if (!e || e.gone) return; const p = { e, dir: Math.random() < 0.5 ? 1 : -1, side: Math.random() < 0.5 ? 1 : -1, s: Math.random() * e.len, v: 1.15 + Math.random() * 0.5, look: look(Math.random), phase: Math.random() * 6, h: 0, stride: 1, wave: 0, id: Math.random(), jog: Math.random() < 0.07 }; if (p.jog) p.v = 2.9; const [x, z] = this.target(p), d = Math.hypot(x - pos.x, z - pos.z); if (d < min || d > 150 || this.world.blocked(x, z, 0)) return; p.x = x; p.z = z; p.y = this.world.floor(x, z); this.list.push(p); }
  update(dt, pos, density, threats) {
    if (!(this.scan > 0)) { this.scan = 1.3; this.pool = [...this.net.edges].filter((e) => e.walk && e.len > 10 && nearEdge(e, pos, 210)); } this.scan -= dt; this.age = (this.age || 0) + dt;
    for (let k = 0; k < 2 && this.list.length < this.max * density; k++) this.spawn(pos, this.age > 4 ? 55 : 6); this.list = this.list.filter((p) => !p.e.gone && !p.gone && Math.hypot(p.x - pos.x, p.z - pos.z) < 190);
    for (const p of this.list) {
      let vx = 0, vz = 0, stride = 0; p.wave = Math.max(0, p.wave - dt); p.scare = Math.max(0, (p.scare || 0) - dt);
      for (const t of threats) { const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz); if (t.v > 4 && d < 3 + t.v * 0.55) { const a = dx * t.fx + dz * t.fz, side = dx * t.fz - dz * t.fx; if (a > -1 && Math.abs(side) < 2.4) { const k = side >= 0 ? 1 : -1; p.dx = t.fz * k; p.dz = -t.fx * k; if (!p.scare && t.player) this.onScare?.(p); p.scare = 0.9; } } }
      if (p.scare) { vx = p.dx * 5; vz = p.dz * 5; stride = 2; } else if (p.talk) { p.h = turnTo(p.h, Math.atan2(pos.x - p.x, pos.z - p.z), dt * 6); }
      else { const [tx, tz] = this.target(p); let dx = tx - p.x, dz = tz - p.z; const d = Math.hypot(dx, dz); if (d < 2.2) { p.s += p.dir * p.v * dt * 1.4; if (p.s < 0 || p.s > p.e.len) { const k = p.dir > 0 ? p.e.b : p.e.a, o = (this.net.nodes.get(k) || []).filter((q) => q.e.walk && q.e !== p.e), q = o[(Math.random() * o.length) | 0]; if (q) { p.e = q.e; p.dir = q.end ? -1 : 1; p.s = q.end ? q.e.len : 0; if (Math.random() < 0.5) p.side = -p.side; } else p.dir = -p.dir; } } vx = (dx / (d || 1)) * p.v; vz = (dz / (d || 1)) * p.v; stride = p.jog ? 1.8 : 1; }
      if (vx || vz) { const c = p.scare ? this.world.collide(p.x + vx * dt, p.z + vz * dt, 0.3, p.y) : { x: p.x + vx * dt, z: p.z + vz * dt }; p.x = c.x; p.z = c.z; p.h = turnTo(p.h, Math.atan2(vx, vz), dt * 7); } p.stride = lerp(p.stride, stride, Math.min(1, dt * 7)); p.phase += dt * (stride > 1.4 ? 10.5 : 4.4 * p.v); p.y = lerp(p.y, this.world.floor(p.x, p.z, p.y), Math.min(1, dt * 14));
    }
  }
  draw(crowd) { for (const p of this.list) crowd.add(p.x, p.y, p.z, p.h, p.look, p.phase, p.stride, p.wave > 0 ? 1 : 0); }
}
