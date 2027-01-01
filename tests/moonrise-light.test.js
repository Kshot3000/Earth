import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// The moon term in Sky.set() used to be gated on moon.el > 0, so at
// moonrise the directional light jumped from 0 to full moonlight
// (0.16 at full moon, shadows included) in one weather update, and
// dropped back to 0 in one update at moonset. Moonlight now fades
// in with the moon's elevation, full by about 6 degrees up.
register('./moonrise-light-stubs.mjs', import.meta.url);

const { Sky } = await import('../src/render/sky.js');

class Vec {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  lerp(v, t) { this.x += (v.x - this.x) * t; this.y += (v.y - this.y) * t; this.z += (v.z - this.z) * t; return this; }
  lengthSq() { return this.x ** 2 + this.y ** 2 + this.z ** 2; }
  normalize() { const l = Math.sqrt(this.lengthSq()) || 1; this.x /= l; this.y /= l; this.z /= l; return this; }
}
class Col {
  fromArray(a) { [this.r, this.g, this.b] = a; return this; }
  setRGB(r, g, b) { this.r = r; this.g = g; this.b = b; return this; }
  addScalar(s) { this.r += s; this.g += s; this.b += s; return this; }
  multiplyScalar(s) { this.r *= s; this.g *= s; this.b *= s; return this; }
}

function skyAt(moonEl, { sunDeg = -10, cloud = 0, moonPhase = 0.5 } = {}) {
  const s = Object.create(Sky.prototype);
  const val = (v) => ({ value: v });
  s.u = {
    uZen: val(new Col()), uHor: val(new Col()), uSunC: val(new Col()),
    uSun: val(new Vec()), uMoon: val(new Vec()), uPhase: val(0), uCloud: val(0),
    uDark: val(0), uCloudC: val(new Col()), uShade: val(new Col()),
    uGlow: val(0), uDisc: val(1), uFlat: val(0),
  };
  s.scene = { fog: { color: new Col(), density: 0 } };
  s.pmrem = { fromScene: () => ({ texture: {}, dispose() {} }) };
  s.envScene = {};
  s.sun = { color: new Col(), intensity: 0 };
  s.dir = new Vec(0, 1, 0);
  s.set(
    { az: 1.2, el: (sunDeg * Math.PI) / 180 },
    { az: 4.0, el: moonEl, phase: moonPhase },
    { cloud, visibility: 20000, storm: 0 },
  );
  return s;
}

test('no step in moonlight where the moon crosses the horizon', () => {
  const before = skyAt(-0.001), after = skyAt(0.001);
  assert.equal(before.sun.intensity, 0);
  assert.ok(after.sun.intensity < 0.01,
    `intensity ${before.sun.intensity} -> ${after.sun.intensity}`);
});

test('moonlight fades in with elevation and is full once the moon is up', () => {
  assert.equal(skyAt(0).sun.intensity, 0);
  const half = skyAt(0.05).sun.intensity;
  assert.ok(Math.abs(half - 0.08) < 1e-9, `halfway intensity ${half}`);
  assert.equal(skyAt(0.1).sun.intensity, 0.16);
  assert.equal(skyAt(0.8).sun.intensity, 0.16);
});

test('a high moon and a clear day are unchanged', () => {
  const night = skyAt(0.8);
  assert.deepEqual([night.sun.color.r, night.sun.color.g, night.sun.color.b], [0.55, 0.66, 1]);
  const day = skyAt(0.8, { sunDeg: 20 });
  const si = 3.3 + (2 / 27) * 0.8; // palette strength at 20 degrees
  assert.ok(Math.abs(day.sun.intensity - 1.3 * si) < 1e-9, `day intensity ${day.sun.intensity}`);
});
