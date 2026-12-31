import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Audio } from '../src/audio.js';

// Minimal Web Audio stubs: params record automation, nodes record wiring.
class Param {
  constructor() { this.value = 0; this.calls = []; }
  setTargetAtTime(v, t, k) { this.calls.push(['target', v, t, k]); }
  setValueAtTime(v, t) { this.calls.push(['value', v, t]); }
  exponentialRampToValueAtTime(v, t) { this.calls.push(['exp', v, t]); }
  linearRampToValueAtTime(v, t) { this.calls.push(['lin', v, t]); }
  get last() { return this.calls.at(-1); }
}
class Node {
  constructor(kind) {
    this.kind = kind; this.gain = new Param(); this.frequency = new Param();
    this.Q = new Param(); this.playbackRate = new Param();
    this.type = ''; this.buffer = null; this.loop = false;
    this.connected = []; this.started = []; this.stopped = [];
  }
  connect(to) { this.connected.push(to); return to; }
  start(...a) { this.started.push(a); }
  stop(...a) { this.stopped.push(a); }
}
function harness({ webkit = false } = {}) {
  const made = { gains: [], filters: [], sources: [], oscillators: [], buffers: [] };
  class Ctx {
    constructor() {
      this.currentTime = 10; this.sampleRate = 100; this.destination = new Node('destination');
      this.resumes = 0; made.ctx = this;
    }
    resume() { this.resumes++; }
    createGain() { const n = new Node('gain'); made.gains.push(n); return n; }
    createBiquadFilter() { const n = new Node('filter'); made.filters.push(n); return n; }
    createBufferSource() { const n = new Node('source'); made.sources.push(n); return n; }
    createOscillator() { const n = new Node('oscillator'); made.oscillators.push(n); return n; }
    createBuffer(ch, len, rate) {
      const data = new Float32Array(len);
      const b = { ch, len, rate, getChannelData: (i) => { assert.equal(i, 0); return data; } };
      made.buffers.push(b); return b;
    }
  }
  globalThis.window = webkit ? { webkitAudioContext: Ctx } : { AudioContext: Ctx };
  return { audio: new Audio(), made };
}
const wx = { windKmh: 26, rain: 0.5, wet: 0.5 };
const near = { water: 0.5, traffic: 0.25 };

test('defaults on; toggle before start just flips the flag', () => {
  const { audio } = harness();
  assert.equal(audio.on, true);
  assert.equal(audio.toggle(), false);
  assert.equal(audio.toggle(), true);
});

test('start builds master, 3s noise buffer, five loops and the engine', () => {
  const { audio, made } = harness();
  audio.start();
  assert.equal(audio.master.gain.value, 0.55);
  assert.deepEqual(audio.master.connected, [made.ctx.destination]);
  assert.equal(made.buffers.length, 1);
  assert.deepEqual([made.buffers[0].ch, made.buffers[0].len, made.buffers[0].rate], [1, 300, 100]);
  const data = made.buffers[0].getChannelData(0);
  assert.ok(data.some((v) => v !== 0), 'noise buffer is filled');
  const loops = [audio.wind, audio.rain, audio.sea, audio.road, audio.city];
  assert.deepEqual(loops.map((l) => [l.fl.type, l.fl.frequency.value, l.fl.Q.value]),
    [['lowpass', 380, 0.4], ['highpass', 1800, 0.2], ['lowpass', 620, 0.3],
     ['bandpass', 420, 0.5], ['lowpass', 170, 0.5]]);
  for (const l of loops) {
    assert.equal(l.s.buffer, audio.noise);
    assert.equal(l.s.loop, true);
    assert.equal(l.g.gain.value, 0);
    assert.deepEqual(l.s.connected, [l.fl]);
    assert.deepEqual(l.fl.connected, [l.g]);
    assert.deepEqual(l.g.connected, [audio.master]);
    assert.equal(l.s.started.length, 1);
    assert.ok(l.s.playbackRate.value >= 0.8 && l.s.playbackRate.value <= 1.2);
  }
  assert.deepEqual(audio.eng.o.map((o) => o.type), ['sawtooth', 'square', 'triangle']);
  assert.equal(audio.eng.f.type, 'lowpass');
  assert.equal(audio.eng.f.frequency.value, 500);
  assert.equal(audio.eng.g.gain.value, 0);
  assert.deepEqual(audio.eng.f.connected, [audio.eng.g]);
  assert.deepEqual(audio.eng.g.connected, [audio.master]);
  for (const o of audio.eng.o) assert.equal(o.started.length, 1);
  // per-oscillator mix gains sit between each oscillator and the filter
  const mixes = audio.eng.o.map((o) => o.connected[0]);
  assert.deepEqual(mixes.map((g) => g.gain.value), [0.3, 0.12, 0.5]);
  for (const g of mixes) assert.deepEqual(g.connected, [audio.eng.f]);
});

test('start respects a prior toggle off, and a second start only resumes', () => {
  const { audio, made } = harness();
  audio.toggle();
  audio.start();
  assert.equal(audio.master.gain.value, 0);
  const ctx = audio.ctx, gains = made.gains.length;
  audio.start();
  assert.equal(audio.ctx, ctx);
  assert.equal(made.ctx.resumes, 1);
  assert.equal(made.gains.length, gains, 'no second graph built');
});

test('falls back to webkitAudioContext', () => {
  const { audio, made } = harness({ webkit: true });
  audio.start();
  assert.equal(audio.ctx, made.ctx);
});

test('toggle after start ramps the master gain', () => {
  const { audio } = harness();
  audio.start();
  assert.equal(audio.toggle(), false);
  assert.deepEqual(audio.master.gain.last, ['target', 0, 10, 0.1]);
  assert.equal(audio.toggle(), true);
  assert.deepEqual(audio.master.gain.last, ['target', 0.55, 10, 0.1]);
});

test('update, burst and tone are no-ops before start', () => {
  const { audio, made } = harness();
  audio.update({ mode: 'car', v: 10 }, wx, near);
  audio.burst(100, 0.1, 0.5);
  audio.tone([440], 0.1, 0.5);
  audio.step(false); audio.horn(); audio.bump(5); audio.chime(); audio.blip();
  assert.equal(made.sources.length + made.oscillators.length, 0);
});

test('update on foot: weather and proximity gains, no road or engine', () => {
  const { audio } = harness();
  audio.start();
  audio.update({ mode: 'foot', v: 3 }, wx, near);
  const near0 = (a, b) => Math.abs(a - b) < 1e-9;
  assert.ok(near0(audio.wind.g.gain.last[1], 0.02 + 26 / 260));
  assert.deepEqual(audio.wind.fl.frequency.last, ['target', 260 + 3 * 12 + 26 * 6, 10, 0.25]);
  assert.ok(near0(audio.rain.g.gain.last[1], 0.1));
  assert.ok(near0(audio.sea.g.gain.last[1], 0.5 * (0.16 + 0.12 * Math.sin(7))));
  assert.ok(near0(audio.city.g.gain.last[1], 0.04));
  assert.equal(audio.road.g.gain.last[1], 0);
  assert.deepEqual(audio.eng.g.gain.last, ['target', 0, 10, 0.12]);
  assert.equal(audio.eng.o[0].frequency.calls.length, 0, 'engine pitch untouched on foot');
});

test('update in a car: speed wind, wet road noise, geared engine pitch', () => {
  const { audio } = harness();
  audio.start();
  audio.update({ mode: 'car', v: -17 }, wx, near); // reversing: speed is absolute
  const near0 = (a, b) => Math.abs(a - b) < 1e-9;
  assert.ok(near0(audio.wind.g.gain.last[1], 0.02 + 0.1 + 17 / 170));
  assert.ok(near0(audio.road.g.gain.last[1], (17 / 190) * 1.5));
  // gear 2 (17 / 8.5), rev fraction 0.28 + 0 + 0.14
  const f = 34 + 0.42 * 95;
  assert.deepEqual(audio.eng.o[0].frequency.last, ['target', f, 10, 0.08]);
  assert.deepEqual(audio.eng.o[1].frequency.last, ['target', f * 0.5, 10, 0.08]);
  assert.deepEqual(audio.eng.o[2].frequency.last, ['target', f * 1.503, 10, 0.08]);
  assert.deepEqual(audio.eng.f.frequency.last, ['target', 180 + f * 4, 10, 0.25]);
  assert.ok(near0(audio.eng.g.gain.last[1], 0.05 + 0.42 * 0.055));
});

test('update caps wind, road and gear at high speed', () => {
  const { audio } = harness();
  audio.start();
  audio.update({ mode: 'car', v: 200 }, { windKmh: 300, rain: 0, wet: 1 }, near);
  assert.ok(Math.abs(audio.wind.g.gain.last[1] - (0.02 + 0.2 + 0.28)) < 1e-9);
  assert.ok(Math.abs(audio.road.g.gain.last[1] - 0.14 * 2) < 1e-9);
  // gear capped at 5, rev fraction past the top of the gear still counts
  const r = 0.28 + ((200 - 5 * 8.5) / 8.5) * 0.5 + 0.14;
  assert.ok(Math.abs(audio.eng.o[0].frequency.last[1] - (34 + r * 95)) < 1e-9);
});

test('update on a bike and in a plane', () => {
  const { audio } = harness();
  audio.start();
  audio.update({ mode: 'bike', v: 20 }, wx, near);
  assert.ok(Math.abs(audio.road.g.gain.last[1] - 0.05) < 1e-9, 'bike road noise capped');
  assert.equal(audio.eng.g.gain.last[1], 0);
  audio.update({ mode: 'plane', v: 60, throttle: 0.5 }, wx, near);
  assert.equal(audio.road.g.gain.last[1], 0);
  assert.deepEqual(audio.eng.o[0].frequency.last, ['target', 42 + 31, 10, 0.08]);
  assert.ok(Math.abs(audio.eng.g.gain.last[1] - (0.06 + 0.5 * 0.13)) < 1e-9);
});

test('burst plays a filtered noise slice with a decaying envelope', () => {
  const { audio, made } = harness();
  audio.start();
  const before = made.sources.length;
  audio.burst(850, 0.08, 0.13);
  assert.equal(made.sources.length, before + 1);
  const s = made.sources.at(-1), f = made.filters.at(-1), g = made.gains.at(-1);
  assert.equal(s.buffer, audio.noise);
  assert.equal(f.type, 'bandpass');
  assert.equal(f.frequency.value, 850);
  assert.deepEqual(g.gain.calls, [['value', 0.13, 10], ['exp', 0.0008, 10.08]]);
  assert.deepEqual(s.connected, [f]);
  assert.deepEqual(f.connected, [g]);
  assert.deepEqual(g.connected, [audio.master]);
  const [when, offset, dur] = s.started[0];
  assert.equal(when, 0);
  assert.ok(offset >= 0 && offset < 2);
  assert.equal(dur, 0.08);
});

test('tone staggers sine notes but strikes square notes together', () => {
  const { audio, made } = harness();
  audio.start();
  audio.tone([523, 659, 784], 0.35, 0.09);
  const oscs = made.oscillators.slice(-3), gains = made.gains.slice(-3);
  assert.deepEqual(oscs.map((o) => o.frequency.value), [523, 659, 784]);
  assert.deepEqual(oscs.map((o) => o.type), ['sine', 'sine', 'sine']);
  oscs.forEach((o, i) => {
    const t = 10 + i * 0.09;
    assert.deepEqual(o.started, [[t]]);
    assert.deepEqual(o.stopped, [[t + 0.7]]);
    assert.deepEqual(gains[i].gain.calls,
      [['value', 0, t], ['lin', 0.09, t + 0.015], ['target', 0, t + 0.35 * 0.6, 0.35 * 0.18]]);
    assert.deepEqual(gains[i].connected, [audio.master]);
  });
  audio.tone([392, 494], 0.4, 0.09, 'square');
  const sq = made.oscillators.slice(-2);
  assert.deepEqual(sq.map((o) => o.started), [[[10]], [[10]]]);
});

test('step, bump, horn, chime and blip map to burst/tone settings', () => {
  const { audio, made } = harness();
  audio.start();
  const bursts = () => made.filters.slice(6).map((f) => [f.type, f.frequency.value]);
  audio.step(false); audio.step(true); audio.bump(5); audio.bump(100);
  assert.deepEqual(bursts(), [['bandpass', 850], ['bandpass', 320],
    ['lowpass', 150], ['lowpass', 150]]);
  const vols = made.gains.slice(-4).map((g) => g.gain.calls[0][1]);
  assert.deepEqual(vols, [0.13, 0.16, 0.3, 0.8], 'bump volume capped at 0.8');
  audio.horn(); audio.horn(18);
  const hornGains = made.gains.slice(-4).map((g) => g.gain.calls[1][1]);
  assert.deepEqual(hornGains, [0.09, 0.09, 0.045, 0.045], 'horn halves at 18 m');
  assert.deepEqual(made.oscillators.slice(-4).map((o) => o.frequency.value),
    [392, 494, 392, 494]);
  audio.chime(); audio.blip();
  assert.deepEqual(made.oscillators.slice(-4).map((o) => o.frequency.value),
    [523, 659, 784, 620]);
});
