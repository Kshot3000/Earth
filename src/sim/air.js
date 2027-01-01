// Aircraft in the sky, and any airport's parked planes.
import * as THREE from 'three';
import { vehicleObject } from './models.js';

const NAV = {}; // one sprite material per nav-light colour, shared by every plane
const navMaterial = (c) => (NAV[c] ||= new THREE.SpriteMaterial({ color: c, map: glow(), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));

export class AirTraffic {
  constructor(scene, models, world) { this.scene = scene; this.models = models; this.world = world; this.list = []; this.parked = []; }
  spawn(pos) { const big = Math.random() < 0.55, o = vehicleObject(big ? this.models.airliner : this.models.plane, big ? 0xeef0f2 : [0xf2f2ee, 0xd8dde4, 0xe9dfca][(Math.random() * 3) | 0]), a = Math.random() * 6.28, h = a + Math.PI + (Math.random() - 0.5) * 0.9, R = big ? 5200 : 2300; this.scene.add(o); this.list.push({ o, big, h, v: big ? 118 : 52, x: pos.x + Math.sin(a) * R, z: pos.z + Math.cos(a) * R, y: this.world.height(pos.x, pos.z) + (big ? 700 + Math.random() * 1500 : 210 + Math.random() * 260), bank: 0, turn: big ? 0 : (Math.random() - 0.5) * 0.02 }); const s = this.lights(o, big); o.userData.nav = s; }
  lights(o, big) { const s = []; for (const [x, y, z, c] of big ? [[17, 3.6, -7, 0x30ff60], [-17, 3.6, -7, 0xff3020], [0, 1.6, 6, 0xffffff]] : [[5.5, 2.4, 0.3, 0x30ff60], [-5.5, 2.4, 0.3, 0xff3020], [0, 3.2, -4, 0xffffff]]) { const m = new THREE.Sprite(navMaterial(c)); m.position.set(x, y, z); m.scale.setScalar(big ? 7 : 3); o.add(m); s.push(m); } return s; }
  addTile(t) { t.planes = []; for (const r of t.runways || []) { const dx = r[2] - r[0], dz = r[3] - r[1], l = Math.hypot(dx, dz) || 1; for (let k = 0; k < 2 && l > 300; k++) { const u = 0.35 + k * 0.05, x = t.x + r[0] + dx * u - (dz / l) * 62, z = t.z + r[1] + dz * u + (dx / l) * 62, o = vehicleObject(this.models.plane, k ? 0xe9dfca : 0xf2f2ee); o.position.set(x, this.world.height(x, z), z); o.rotation.y = Math.atan2(dz / l, -dx / l); this.scene.add(o); t.planes.push(o); this.parked.push(o); } } }
  dropTile(t) { for (const o of t.planes || []) { this.scene.remove(o); this.parked = this.parked.filter((p) => p !== o); } }
  update(dt, pos, night, time) {
    if (this.list.length < 4 && Math.random() < dt * 0.25) this.spawn(pos);
    this.list = this.list.filter((p) => { p.h += p.turn * dt; p.x += Math.sin(p.h) * p.v * dt; p.z += Math.cos(p.h) * p.v * dt; p.o.position.set(p.x, p.y, p.z); p.o.rotation.set(0, p.h, -p.turn * 14, 'YXZ'); for (const s of p.o.userData.spin) s.rotation.z += dt * 50; p.o.userData.nav.forEach((s, i) => { s.material.opacity = (0.25 + night * 0.75) * (i === 2 ? (time % 1.3 < 0.08 ? 1 : 0.06) : 1); }); if (Math.hypot(p.x - pos.x, p.z - pos.z) < (p.big ? 7500 : 3600)) return true; this.scene.remove(p.o); return false; });
  }
}
let tex; export function glow() { if (tex) return tex; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.2, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (tex = new THREE.CanvasTexture(c)); }
