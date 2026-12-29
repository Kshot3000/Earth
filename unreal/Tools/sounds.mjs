// Makes every sound of the game from scratch, so there is no recording to license: wind, rain, city, tires, engines, steps, birds and waves.
//   node unreal/Tools/sounds.mjs     writes build/unreal/sounds/<name>.wav (44.1 kHz, 16 bit, mono)
// Names that end in a number are played once, all others run in a loop without a seam. A better recording with the same name can replace any of them:
// put it in unreal/Sounds/ and write its source and license in docs/SOUNDS.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../build/unreal/sounds'); fs.mkdirSync(out, { recursive: true });
const RATE = 44100, TAU = Math.PI * 2;
let seed = 7; const rand = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) for (let k = 0; k < len / 2; k++) {
    const c = Math.cos((TAU * k) / len), s = Math.sin((TAU * k) / len);
    for (let i = k; i < n; i += len) { const j = i + len / 2, x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; }
  }
}
/** Noise with the given loudness at each frequency. It repeats after n samples without a seam, because it is a sum of whole waves. */
function noise(n, shape) {
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let k = 1; k < n / 2; k++) { const f = (k * RATE) / n, a = shape(f) * Math.sqrt(-2 * Math.log(rand() + 1e-12)), p = rand() * TAU; re[k] = a * Math.cos(p); im[k] = a * Math.sin(p); }
  fft(re, im); return level(re, 1);
}
const rms = (x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
const level = (x, to) => { const k = to / (rms(x) || 1); return x.map((v) => v * k); };
/** One octave-wide hump round f0 on a logarithmic scale. */
const hump = (f, f0, wide) => Math.exp(-((Math.log2(f / f0) / wide) ** 2));
const tilt = (f, power, low) => (f < low ? f / low : 1) * Math.pow(Math.max(f, low), -power);
/** Adds a sound into a loop, past the end and round to the start. */
const put = (x, at, len, f) => { for (let i = 0; i < len; i++) x[(at + i) % x.length] += f(i / RATE); };

function save(name, x, loud) {
  let peak = 0; const y = level(x, loud); for (const v of y) peak = Math.max(peak, Math.abs(v));
  const k = peak > 0.98 ? 0.98 / peak : 1, b = Buffer.alloc(44 + y.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + y.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(y.length * 2, 40);
  y.forEach((v, i) => b.writeInt16LE(Math.round(v * k * 32767), 44 + i * 2));
  fs.writeFileSync(path.join(out, name + '.wav'), b);
}

const LONG = 1 << 19, MID = 1 << 17;   // 11.9 and 3.0 seconds
const swell = (x, parts) => x.map((v, i) => v * parts.reduce((s, [times, deep, at]) => s * (1 - deep / 2 + (deep / 2) * Math.sin(TAU * ((times * i) / x.length + at))), 1));

// Wind: a low rush that comes and goes, with a thin whistle on the gusts.
{ const low = swell(noise(LONG, (f) => hump(f, 190, 1.5) * tilt(f, 0.5, 60)), [[2, 0.7, 0], [5, 0.45, 0.3], [11, 0.2, 0.6]]), high = swell(noise(LONG, (f) => hump(f, 720, 0.45)), [[2, 1.3, 0.02], [7, 0.9, 0.4]]); save('wind', low.map((v, i) => v + high[i] * 0.22), 0.16); }
// Rain: a hiss made of very many small drops, and some close ones.
{ const x = noise(LONG, (f) => hump(f, 5200, 1.5) * 0.8 + hump(f, 900, 1.6) * 0.25); for (let k = 0; k < 900; k++) { const f = 1400 + rand() * 4200, a = (0.4 + rand() ** 3 * 3.2), p = rand() * TAU, fall = 260 + rand() * 500; put(x, Math.floor(rand() * LONG), 900, (t) => a * Math.exp(-t * fall) * Math.sin(TAU * f * t + p)); } save('rain', x, 0.13); }
// A city far away: tires and engines blurred into a low hum.
{ const x = swell(noise(LONG, (f) => tilt(f, 1.1, 70) + hump(f, 750, 0.7) * 0.0018), [[1, 0.35, 0.1], [3, 0.3, 0.7]]); save('city', x, 0.12); }
// Waves on the beach: each one builds, breaks and runs back.
{ const x = noise(LONG, (f) => tilt(f, 0.75, 140) * (f < 7000 ? 1 : 7000 / f)); save('waves', x.map((v, i) => { const u = ((3 * i) / LONG) % 1, w = ((2 * i) / LONG + 0.35) % 1, s = (q) => (q < 0.35 ? (q / 0.35) ** 2 : Math.exp(-(q - 0.35) * 4.2)) ; return v * (0.12 + s(u) + s(w) * 0.6); }), 0.13); }
// Tires on asphalt. The game makes it louder and higher with speed.
save('tires', noise(MID, (f) => hump(f, 850, 1.1) + hump(f, 210, 0.9) * 0.9 + hump(f, 2600, 1) * 0.2), 0.16);

// An engine: one soft explosion after the other, each a little different, ringing in the exhaust. fire: explosions a second at normal pitch.
function engine(name, fire, rings, rough, hiss) {
  const beats = Math.round((MID / RATE) * fire), x = new Float64Array(MID), bank = [1, 0.86, 0.95, 0.8].map((v) => v * (1 + (rand() - 0.5) * 0.1));
  for (let k = 0; k < beats; k++) { const a = bank[k % 4] * (1 + (rand() - 0.5) * rough), at = Math.round((k * MID) / beats + (rand() - 0.5) * rough * 20); put(x, (at + MID) % MID, Math.round(RATE * 0.12), (t) => a * rings.reduce((s, [f, loud, fall]) => s + loud * Math.exp(-t * fall) * Math.sin(TAU * f * t), 0) * Math.min(1, t * 2500)); }
  const air = noise(MID, (f) => hump(f, 420, 1.6) + hump(f, 2400, 1.1) * 0.35), k = hiss * rms(x); save(name, x.map((v, i) => v + air[i] * k), 0.2);
}
engine('engine_low', 40, [[62, 1, 26], [124, 0.7, 34], [248, 0.32, 60], [510, 0.12, 110]], 0.2, 0.16);
engine('engine_high', 100, [[118, 1, 60], [236, 0.75, 75], [415, 0.42, 110], [890, 0.17, 190]], 0.12, 0.2);
engine('propeller', 84, [[88, 1, 45], [176, 0.8, 60], [350, 0.4, 100], [700, 0.18, 170]], 0.08, 0.45);

// Steps: the heel, then the sole rolling over grit.
for (let n = 1; n <= 4; n++) {
  const len = 9000, grit = noise(16384, (f) => hump(f, 2300 + n * 260, 1.1) + hump(f, 700, 0.8) * 0.5), x = new Float64Array(len), deep = 88 + rand() * 24, roll = 0.055 + rand() * 0.03;
  for (let i = 0; i < len; i++) { const t = i / RATE; x[i] = Math.sin(TAU * deep * t) * Math.exp(-t * 55) * 0.9 + grit[i] * (Math.exp(-t * 95) * 0.5 + 0.22 * Math.exp(-(((t - roll) / 0.022) ** 2))); x[i] *= Math.min(1, i / 60) * Math.min(1, (len - i) / 800); }
  save('step_' + n, x, 0.09);
}
// A car door.
{ const len = 16000, body = noise(16384, (f) => hump(f, 160, 1.3) + hump(f, 1900, 0.8) * 0.12), x = new Float64Array(len); for (let i = 0; i < len; i++) { const t = i / RATE; x[i] = (Math.sin(TAU * 74 * t) * 1.4 + body[i]) * Math.exp(-t * 24) + (t > 0.035 ? body[(i * 3) % 16384] * 0.4 * Math.exp(-(t - 0.035) * 70) : 0); x[i] *= Math.min(1, i / 40) * Math.min(1, (len - i) / 2000); } save('door_1', x, 0.13); }
// Birds: short whistled phrases of three kinds, near and far, with long silences between.
{
  const x = new Float64Array(LONG);
  for (let k = 0; k < 13; k++) {
    let at = Math.floor(rand() * LONG); const kind = k % 3, near = 0.25 + rand() * 0.75, base = [4300, 3100, 5400][kind] * (0.93 + rand() * 0.14), notes = [6, 3, 9][kind];
    for (let q = 0; q < notes; q++) {
      const long = [0.07, 0.24, 0.045][kind] * (0.85 + rand() * 0.3), up = [900, -500, 1500][kind] * (q % 2 ? 1 : -0.6), f0 = base * (kind === 1 ? [1, 1.19, 0.94][q] : 0.95 + rand() * 0.1); let p = 0;
      put(x, at, Math.round(long * RATE), (t) => { const u = t / long; p += (TAU * (f0 + up * (u - 0.5) + (kind === 2 ? 260 * Math.sin(TAU * 38 * t) : 0))) / RATE; return near * Math.sin(Math.PI * u) ** 1.4 * (Math.sin(p) + 0.12 * Math.sin(2 * p)); });
      at += Math.round((long + [0.05, 0.09, 0.022][kind]) * RATE);
    }
  }
  save('birds', x, 0.045);
}
console.log(fs.readdirSync(out).filter((f) => f.endsWith('.wav')).length + ' sounds in build/unreal/sounds');
