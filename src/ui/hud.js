import { distanceText } from '../sim/quests.js';
const $ = (id) => document.getElementById(id);
export class Hud {
  constructor(game) { this.g = game; this.ctx = $('mini').getContext('2d'); this.last = {}; $('jobX').onclick = () => game.quests.cancel(); }
  text(id, v) { if (this.last[id] !== v) { this.last[id] = v; $(id).textContent = v; } }
  show(id, v) { if ($(id).hidden === v) $(id).hidden = !v; }
  note(t, cls = '', ms = 5200) { const d = document.createElement('div'); d.className = cls; d.append(...[t].flat()); $('notes').append(d); while ($('notes').children.length > 3) $('notes').firstChild.remove(); setTimeout(() => d.remove(), ms); return d; }
  stamp(name, cat, n) { const s = document.createElement('small'); s.textContent = `${cat ? cat[0].toUpperCase() + cat.slice(1) : 'Place'}. ${n} ${n === 1 ? 'place' : 'places'} found`; this.note([name, s], 'stamp'); }
  goodwill(v, n, why) { this.text('goodN', String(v)); if (why) this.note(`${why}. ${n > 0 ? '+' : ''}${n} Goodwill`); }
  job(t) { this.show('job', !!t); if (t) this.text('jobText', t); }
  prompt(t) { this.show('prompt', !!t); if (t) this.text('promptText', t); }
  talk(name, text, opts) { this.g.input.pause(false); document.exitPointerLock?.(); $('talk').hidden = false; $('talkName').textContent = name; $('talkText').textContent = text; const o = $('talkOpts'); o.replaceChildren(...opts.map(([l, fn], i) => { const b = document.createElement('button'); b.textContent = l; b.dataset.n = i + 1; b.onclick = fn; return b; })); this.opts = opts; }
  closeTalk() { $('talk').hidden = true; this.opts = null; }
  digit(n) { this.opts?.[n - 1]?.[1](); }
  marker(t, cam, w, h) { const m = $('marker'); if (!t) { m.hidden = true; return; } const y = (t.y ?? this.g.world.height(t.x, t.z)) + 3.2, v = this.v ||= cam.position.clone(); v.set(t.x, y, t.z).project(cam); const d = Math.hypot(t.x - this.g.player.x, t.z - this.g.player.z); this.text('jobDist', distanceText(d, this.g.metric)); const f = this.f ||= cam.position.clone(); cam.getWorldDirection(f); const behind = (t.x - cam.position.x) * f.x + (y - cam.position.y) * f.y + (t.z - cam.position.z) * f.z <= 0; if (behind || v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) { m.hidden = true; return; } m.hidden = false; m.firstElementChild.textContent = distanceText(d, this.g.metric); m.style.transform = `translate(-50%,-100%) translate(${(v.x * 0.5 + 0.5) * w}px,${(-v.y * 0.5 + 0.5) * h}px)`; }
  map(target) { // heading-up street map
    const g = this.g, c = this.ctx, p = g.player, W = 360, R = p.mode === 'plane' ? 1500 : p.mode === 'foot' ? 210 : 420, s = W / 2 / R; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, W); c.fillStyle = 'rgba(28,38,40,.55)'; c.fillRect(0, 0, W, W); c.translate(W / 2, W / 2 + 40); c.rotate(p.yaw + Math.PI); c.scale(s, s); c.translate(-p.x, -p.z); c.lineCap = 'round'; const reach = R * 1.7;
    for (const t of g.world.tiles.values()) { if (!t.ready || p.x < t.x - reach || p.z < t.z - reach || p.x > t.x + t.S + reach || p.z > t.z + t.S + reach) continue; c.save(); c.translate(t.x, t.z);
      if (!t.mapPaths) { const w = new Path2D(), a = new Path2D(), b = new Path2D(), pw = new Path2D(); for (const q of t.waters) for (const r of q.rings) { w.moveTo(r[0], r[1]); for (let i = 2; i < r.length; i += 2) w.lineTo(r[i], r[i + 1]); w.closePath(); } for (const e of t.edges) { const h = /alley|service/.test(e.cls) ? pw : e.w > 9.5 ? b : a; h.moveTo(e.pts[0], e.pts[1]); for (let i = 2; i < e.pts.length; i += 2) h.lineTo(e.pts[i], e.pts[i + 1]); } t.mapPaths = { w, a, b, pw }; }
      c.fillStyle = '#2f6f8a'; c.fill(t.mapPaths.w, 'evenodd'); const m = Math.max(1, 1.6 / s / 4); c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 3 * m; c.stroke(t.mapPaths.pw); c.strokeStyle = 'rgba(255,255,255,.62)'; c.lineWidth = 7 * m; c.stroke(t.mapPaths.a); c.strokeStyle = '#fff'; c.lineWidth = 11 * m; c.stroke(t.mapPaths.b); c.restore(); }
    if (target) { let dx = target.x - p.x, dz = target.z - p.z; const d = Math.hypot(dx, dz), m = R * 0.86; if (d > m) { dx *= m / d; dz *= m / d; } c.fillStyle = '#ffb24a'; c.beginPath(); c.arc(p.x + dx, p.z + dz, 8 / s, 0, 7); c.fill(); }
    c.setTransform(1, 0, 0, 1, W / 2, W / 2 + 40); c.rotate(p.yaw - p.h); c.fillStyle = '#ffb24a'; c.strokeStyle = '#0f1518'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -17); c.lineTo(11, 12); c.lineTo(0, 6); c.lineTo(-11, 12); c.closePath(); c.fill(); c.stroke();
  }
}
