// Mixes the sounds the way AEarthSound does in the game, so that someone can judge them without running it.
//   node unreal/Tools/sounds.mjs && node unreal/Tools/sound_scenes.mjs     writes build/unreal/sounds/scenes/<name>.wav
// The loudness and pitch rules are copied from unreal/Source/Earth/EarthSound.cpp. Change both together.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../build/unreal/sounds'), out = path.join(dir, 'scenes'); fs.mkdirSync(out, { recursive: true });
const RATE = 44100, cache = {}, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const load = (name) => (cache[name] ??= (() => { const b = fs.readFileSync(path.join(dir, name + '.wav')); return Float32Array.from({ length: (b.length - 44) >> 1 }, (_, i) => b.readInt16LE(44 + i * 2) / 32768); })());

/** `sound(t)` gives { name: [loudness, pitch] } for the loops at second t; `shots` are [second, name, loudness, pitch]. */
function scene(name, seconds, sound, shots = []) {
  const n = seconds * RATE, x = new Float64Array(n), at = {}, loud = {}; let now = {};
  for (let i = 0; i < n; i++) {
    if (i % 441 === 0) now = sound(i / RATE);
    for (const k in now) { const w = load(k), p = (at[k] = ((at[k] ?? 0) + now[k][1]) % w.length), j = Math.floor(p), f = p - j; loud[k] = (loud[k] ?? now[k][0]) + (now[k][0] - (loud[k] ?? now[k][0])) * 0.0005; x[i] += loud[k] * (w[j] * (1 - f) + w[(j + 1) % w.length] * f); }
  }
  for (const [t, k, a, p] of shots) { const w = load(k), o = Math.floor(t * RATE); for (let i = 0; i * p < w.length - 1 && o + i < n; i++) { const q = i * p, j = Math.floor(q); x[o + i] += a * (w[j] * (1 - q + j) + w[j + 1] * (q - j)); } }
  let peak = 0; for (let i = 0; i < n; i++) { x[i] *= Math.min(1, i / 4000, (n - i) / 8000); peak = Math.max(peak, Math.abs(x[i])); } const k = peak > 0.98 ? 0.98 / peak : 1; // a loud mix is turned down whole, never clipped flat
  const b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(clamp(x[i] * k, -1, 1) * 32767), 44 + i * 2);
  fs.writeFileSync(path.join(out, name + '.wav'), b);
}
const WIND = 15 / 55, steps = (from, to, every, loud) => { const l = []; for (let t = from, k = 0; t < to; t += every, k++) l.push([t, `step_${1 + ((k * 7) % 11) % 4}`, loud, 0.92 + ((k * 5) % 9) * 0.02]); return l; };
const TOPS = [8, 15, 23, 33, 60]; let gear = 0, pull = 0, before = 0;
function drive(v, inside, rain, dt = 0.01) {
  pull += (clamp((v - before) / dt / 4, -0.3, 1) - pull) * dt * 5; before = v;
  if (gear < 4 && v > TOPS[gear]) gear++; else if (gear > 0 && v < TOPS[gear - 1] * 0.72) gear--;
  const fire = clamp(27 + (128 * v) / TOPS[gear], 27, 175), voice = 0.3 + 0.3 * Math.max(0, pull) + (0.15 * v) / TOPS[gear], up = smooth(55, 80, fire), muffle = inside ? 0.45 : 1;
  return { wind: [(WIND * muffle + Math.min(1, v / 45) ** 2 * (inside ? 0.5 : 1)) * 0.7, 0.9 + Math.min(0.5, v / 90)], city: [0.5 * muffle, 1], tires: [Math.min(1, v / 28) * 0.7 * (1 + 0.4 * rain), 0.7 + v / 45], engine_low: [voice * (1 - up), fire / 40], engine_high: [voice * up, fire / 100], ...(rain ? { rain: [(0.35 + 0.65 * rain) * 0.6, 0.75] } : {}) };
}
scene('walk_downtown', 16, () => ({ wind: [WIND * 0.7, 0.9], city: [0.5, 1], birds: [0.7, 1] }), [...steps(1, 9, 0.55, 0.5), ...steps(9.3, 15, 0.38, 0.8)]);
scene('beach', 16, () => ({ wind: [(25 / 55) * 0.7, 0.9], waves: [0.76, 1], birds: [0.5, 1], city: [0.2, 1] }), steps(2, 14, 0.55, 0.5));
gear = 0; pull = 0; before = 0; const speed = (t) => (t < 2 ? 0 : t < 14 ? 27 * (1 - Math.exp(-(t - 2) / 5)) : Math.max(0, 27 * (1 - Math.exp(-12 / 5)) - (t - 14) * 5));
scene('car_start_60mph_stop', 22, (t) => drive(speed(t), true, 0), [[0.5, 'door_1', 0.8, 1], [20.5, 'door_1', 0.8, 1]]);
gear = 0; pull = 0; before = 13; scene('car_30mph_in_rain', 12, () => drive(13.4, true, 0.7));
scene('street_in_rain', 12, () => ({ wind: [WIND * 0.7, 0.9], rain: [0.8, 1], city: [0.5, 1] }), steps(1, 11, 0.55, 0.5));
scene('plane', 12, (t) => { const v = 45 + t; return { wind: [(WIND + Math.min(1, v / 45) ** 2) * 1.1, 0.9 + Math.min(0.5, v / 90)], propeller: [0.75, 0.72 + Math.min(0.5, v / 130)] }; });
console.log(fs.readdirSync(out).length + ' scenes in build/unreal/sounds/scenes');
