// Conversations and errands. The score is Goodwill: earned by helping, lost by careless driving.
import { CODES } from '../weather.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const NAMES = ['Maya', 'Theo', 'Rosa', 'Darnell', 'Ingrid', 'Sam', 'Priya', 'Walt', 'Lena', 'Marcus', 'Joan', 'Andre', 'Grace', 'Omar', 'Nina', 'Pete', 'Carmen', 'Eli', 'Ruth', 'Hank'];
export const compass = (dx, dz) => ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round(((Math.atan2(dx, -dz) / Math.PI) * 4 + 8) % 8) % 8];
export const distanceText = (m, metric) => (metric ? (m < 950 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`) : m < 300 ? `${Math.round((m * 3.281) / 50) * 50} ft` : `${(m / 1609).toFixed(1)} mi`);
const GOOD = /restaurant|cafe|coffee|bakery|museum|park|library|theat|gallery|hotel|school|church|bar|pub|diner|shop|store|salon|market|station|beach|hospital|clinic|ice cream|pizza|brewery|florist|grocery|attraction|university|college/i;

export class Quests {
  constructor(g) { this.g = g; this.job = null; let s = {}; try { s = JSON.parse(localStorage.getItem('earth-save') || '{}') || {}; } catch { /* a corrupt save should not stop the game starting */ } this.goodwill = s.goodwill || 0; this.stamps = new Set(Array.isArray(s.stamps) ? s.stamps : []); this.litter = []; }
  save() { try { localStorage.setItem('earth-save', JSON.stringify({ goodwill: this.goodwill, stamps: [...this.stamps].slice(-3000) })); } catch { /* private window */ } }
  add(n, why) { this.goodwill = Math.max(0, this.goodwill + n); this.g.ui.goodwill(this.goodwill, n, why); this.save(); }
  places(min, max) { const { x, z } = this.g.player, out = []; for (const t of this.g.world.tiles.values()) for (const p of t.places || []) { const d = Math.hypot(p.x + t.x - x, p.z + t.z - z); if (d >= min && d <= max && GOOD.test(p.cat)) out.push({ name: p.name, cat: p.cat, x: p.x + t.x, z: p.z + t.z, d }); } return out; }
  /** The kerb nearest to a place, so a car can reach it. */
  kerb(p) { const s = this.g.world.nearestStreet(p.x, p.z, 150, (e) => !/motorway/.test(e.cls)); return s ? { x: s.x, z: s.z } : p; }

  talk(p) {
    const g = this.g, wx = g.weather, name = (p.name ||= pick(NAMES)), near = this.places(40, 900).sort((a, b) => a.d - b.d); p.talk = true; p.wave = 1.6; const st = g.world.nearestStreet(p.x, p.z), hour = g.localHour(), where = st?.e.name || 'here', T = wx.temp;
    const mood = wx.snow ? 'Watch your step, it is slick with this snow.' : wx.rain ? 'I should have brought an umbrella.' : T != null && T < -5 ? 'Cold enough for you?' : T != null && T > 27 ? 'Hot one today.' : wx.windKmh > 32 ? 'That wind is something else.' : wx.cloud < 0.25 ? 'Clear skies, finally.' : 'Not a bad day to be out.'; const greet = hour < 5 ? 'Up late too?' : hour < 12 ? 'Morning!' : hour < 17 ? 'Hi there!' : 'Evening!';
    const end = () => { p.talk = false; g.ui.closeTalk(); }, say = (text, opts) => g.ui.talk(name, text, [...opts, ['See you around', end]]);
    const menu = (text) => { const o = []; const far = this.places(450, 2600); if (!this.job && far.length) { p.wants ||= Math.random() < 0.5 ? 'ride' : 'parcel'; if (p.wants === 'ride') o.push(['Need a lift somewhere?', () => this.offerRide(p, name, pick(far), say, end)]); else o.push(['Can I help with anything?', () => this.offerParcel(p, name, pick(far), say, end)]); }
      if (near.length) o.push(['What is good around here?', () => { const n = pick(near.slice(0, 8)); menu(`${n.name} is ${distanceText(n.d, g.metric)} ${compass(n.x - g.player.x, n.z - g.player.z)} of here. ${/restaurant|cafe|diner|pizza|bar|pub|bakery|coffee/.test(n.cat) ? 'Go hungry.' : 'Worth a stop.'}`); g.setWaypoint({ ...n, name: n.name }); }]);
      o.push(['How is the weather?', () => menu(`${(CODES[wx.code] || 'Fair')}${T != null ? `, ${g.temp(T)}` : ''}, wind from the ${compass(-wx.wind[0], -wx.wind[1])}. ${mood}`)]); say(text, o); };
    menu(`${greet} ${mood} You are on ${where}.`);
  }
  offerRide(p, name, to, say, end) { say(`Really? I am trying to get to ${to.name}. It is ${distanceText(to.d, this.g.metric)} away.`, [['Hop in', () => { end(); const k = this.kerb(to); if (this.g.player.mode === 'car') { p.gone = true; this.begin({ kind: 'ride', name, look: p.look, to: { ...k, name: to.name }, picked: true, pay: 15 }); } else { this.begin({ kind: 'ride', name, look: p.look, ped: p, to: { ...k, name: to.name }, picked: false, pay: 15 }); p.waits = p.talk = true; this.g.ui.note(`Bring a car to ${name}. Any parked car will do: Earth cars are shared.`); } }]]); }
  offerParcel(p, name, to, say, end) { say(`Could you drop this at ${to.name}? They are expecting it, and I am stuck here for a while.`, [['Happy to', () => { end(); this.begin({ kind: 'parcel', name, to: { ...this.kerb(to), name: to.name }, picked: true, pay: 10 }); }]]); }
  begin(j) { this.job = j; j.start = performance.now(); this.g.ui.job(this.text()); this.g.audio.blip(); }
  text() { const j = this.job; if (!j) return null; return j.kind === 'ride' ? (j.picked ? `Drive ${j.name} to ${j.to.name}` : `Pick up ${j.name}`) : `Take the parcel to ${j.to.name}`; }
  target() { const j = this.job; if (!j) return this.g.waypoint; return j.picked ? j.to : j.ped; }
  cancel() { if (!this.job) return; if (this.job.ped) this.job.ped.talk = false; this.job = null; this.g.ui.job(null); }
  update(dt) {
    const g = this.g, p = g.player, j = this.job;
    if (j) { if (j.ped?.gone) return this.cancel(); const t = this.target(), d = Math.hypot(t.x - p.x, t.z - p.z), slow = Math.abs(p.v) < 1.5; if (!j.picked) { if (p.mode === 'car' && d < 8 && slow) { j.picked = true; j.ped.gone = true; j.ped = null; g.ui.job(this.text()); g.ui.note(`${j.name} is in. Next stop, ${j.to.name}.`); g.audio.blip(); } } else if (d < 13 && slow && (j.kind !== 'ride' || p.mode === 'car')) { const care = j.bumps ? 0 : 5; this.job = null; g.ui.job(null); g.audio.chime(); this.add(j.pay + care, j.kind === 'ride' ? (care ? `${j.name} says that was a lovely, smooth ride` : `${j.name} made it, a little shaken`) : `Parcel delivered to ${j.to.name}`); } }
    else if (g.waypoint && Math.hypot(g.waypoint.x - p.x, g.waypoint.z - p.z) < 14) { g.ui.note(`You reached ${g.waypoint.name}.`); g.setWaypoint(null); }
    this.t = (this.t || 0) + dt; if (this.t < 0.6) return; this.t = 0; if (p.mode !== 'plane') for (const q of this.places(0, 26)) { const k = `${q.name}@${g.world.frame.toLonLat(q.x, q.z).map((v) => v.toFixed(3)).join()}`; if (!this.stamps.has(k)) { this.stamps.add(k); g.ui.stamp(q.name, q.cat, this.stamps.size); this.add(1); break; } }
  }
  /** Litter turns up on beaches and in parks. Picking it up is the quickest way to do some good. */
  scatter(t, height) { t.litter = []; for (const r of t.beaches || []) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); c = Math.max(c, r[i]); b = Math.min(b, r[i + 1]); d = Math.max(d, r[i + 1]); } for (let k = 0; k < 26; k++) { const x = a + Math.random() * (c - a), z = b + Math.random() * (d - b); let q = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) q = !q; if (q) t.litter.push({ x: x + t.x, z: z + t.z, y: height(x + t.x, z + t.z), a: Math.random() * 6 }); } } this.litter.push(...t.litter); }
  drop(t) { this.litter = this.litter.filter((l) => !t.litter?.includes(l)); }
  near(r = 1.7) { const p = this.g.player; return this.litter.find((l) => Math.hypot(l.x - p.x, l.z - p.z) < r); }
  pick(l) { this.litter = this.litter.filter((q) => q !== l); this.g.audio.blip(); this.add(1, 'Litter picked up'); }
  bump(v) { if (this.job) this.job.bumps = (this.job.bumps || 0) + 1; }
}
