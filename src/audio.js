// All sound is synthesised, so there is nothing to download.
export class Audio {
  constructor() { this.on = true; this.last = 0; this.paused = false; }
  start() {
    if (this.ctx) { if (!this.paused) this.ctx.resume(); return; } const c = (this.ctx = new (window.AudioContext || window.webkitAudioContext)()), m = (this.master = c.createGain()); m.gain.value = this.on ? 0.55 : 0; m.connect(c.destination);
    const b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0), fade = c.sampleRate >> 2, raw = new Float32Array(d.length + fade); let br = 0; for (let i = 0; i < raw.length; i++) { br = br * 0.97 + (Math.random() * 2 - 1) * 0.03; raw[i] = br * 6 + (Math.random() * 2 - 1) * 0.12; } for (let i = 0; i < fade; i++) raw[i] = raw[i] * (i / fade) + raw[d.length + i] * (1 - i / fade); d.set(raw.subarray(0, d.length)); this.noise = b; /* crossfaded wrap, so the 3 s loop does not click */
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(m); s.start(Math.random()); s.playbackRate.value = 0.8 + Math.random() * 0.4; return { fl, g, s }; };
    this.wind = loop('lowpass', 380, 0.4); this.rain = loop('highpass', 1800, 0.2); this.sea = loop('lowpass', 620, 0.3); this.road = loop('bandpass', 420, 0.5); this.city = loop('lowpass', 170, 0.5);
    const e = (this.eng = { o: [c.createOscillator(), c.createOscillator(), c.createOscillator()], g: c.createGain(), f: c.createBiquadFilter() }); e.f.type = 'lowpass'; e.f.frequency.value = 500; e.g.gain.value = 0; e.o.forEach((o, i) => { o.type = ['sawtooth', 'square', 'triangle'][i]; const g = c.createGain(); g.gain.value = [0.3, 0.12, 0.5][i]; o.connect(g).connect(e.f); o.start(); }); e.f.connect(e.g).connect(m); if (this.paused) c.suspend();
  }
  pause(on) { this.paused = on; if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume(); }
  toggle() { this.on = !this.on; if (this.master) this.master.gain.setTargetAtTime(this.on ? 0.55 : 0, this.ctx.currentTime, 0.1); return this.on; }
  update(p, wx, near) {
    if (!this.ctx) return; const t = this.ctx.currentTime, set = (n, v, k = 0.25) => n.setTargetAtTime(v, t, k), sp = Math.abs(p.v); set(this.wind.g.gain, 0.02 + Math.min(0.2, wx.windKmh / 260) + (p.mode === 'foot' ? 0 : Math.min(0.28, sp / 170))); set(this.wind.fl.frequency, 260 + sp * 12 + wx.windKmh * 6); set(this.rain.g.gain, wx.rain * 0.2); set(this.sea.g.gain, near.water * (0.16 + 0.12 * Math.sin(t * 0.7))); set(this.city.g.gain, near.traffic * 0.16); set(this.road.g.gain, p.mode === 'car' ? Math.min(0.14, sp / 190) * (1 + wx.wet) : p.mode === 'bike' ? Math.min(0.05, sp / 200) : 0);
    let f = 0, g = 0; if (p.mode === 'car') { const gear = Math.min(5, Math.floor(sp / 8.5)), r = 0.28 + ((sp - gear * 8.5) / 8.5) * 0.5 + (gear ? 0.14 : 0); f = 34 + r * 95; g = 0.05 + r * 0.055; } else if (p.mode === 'plane') { f = 42 + p.throttle * 62; g = 0.06 + p.throttle * 0.13; } if (f) { this.eng.o[0].frequency.setTargetAtTime(f, t, 0.08); this.eng.o[1].frequency.setTargetAtTime(f * 0.5, t, 0.08); this.eng.o[2].frequency.setTargetAtTime(f * 1.503, t, 0.08); set(this.eng.f.frequency, 180 + f * 4); } set(this.eng.g.gain, g, 0.12);
  }
  burst(freq, dur, vol, type = 'bandpass') { if (!this.ctx) return; const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0008, c.currentTime + dur); s.connect(f).connect(g).connect(this.master); s.start(0, Math.random() * 2, dur); }
  tone(fs, dur, vol, type = 'sine') { if (!this.ctx) return; const c = this.ctx; fs.forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; const t = c.currentTime + (type === 'sine' ? i * 0.09 : 0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.015); g.gain.setTargetAtTime(0, t + dur * 0.6, dur * 0.18); o.connect(g).connect(this.master); o.start(t); o.stop(t + dur * 2); }); }
  step(soft) { this.burst(soft ? 320 : 850, 0.08, soft ? 0.16 : 0.13); }
  horn(d = 0) { this.tone([392, 494], 0.4, 0.09 / (1 + d / 18), 'square'); }
  bump(v) { this.burst(150, 0.35, Math.min(0.8, v * 0.06), 'lowpass'); }
  chime() { this.tone([523, 659, 784], 0.35, 0.09); }
  blip() { this.tone([620], 0.09, 0.05); }
}
