import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// The directional light used to flip from moon to sun in one update
// when sun strength crossed 0.05 (sun about -3.7 degrees): intensity
// dropped from full-moon 0.16 to 0.065, colour and direction jumped,
// and on an overcast dawn exposure jumped up to ~30% at the same
// moment. Moonlight now hands over to sunlight over sun strength
// 0 to 0.35, so all of them move continuously.
register('./twilight-light-stubs.mjs', import.meta.url);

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

function skyAt(sunDeg, { cloud = 0, moonPhase = 0.5 } = {}) {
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
  const rad = Math.PI / 180;
  s.set(
    { az: 1.2, el: sunDeg * rad },
    { az: 4.0, el: 0.8, phase: moonPhase },
    { cloud, visibility: 20000, storm: 0 },
  );
  return s;
}

test('no step in intensity or colour where moon used to flip to sun', () => {
  const before = skyAt(-3.8), after = skyAt(-3.6);
  assert.ok(Math.abs(after.sun.intensity - before.sun.intensity) < 0.03,
    `intensity ${before.sun.intensity} -> ${after.sun.intensity}`);
  assert.ok(Math.abs(after.sun.color.r - before.sun.color.r) < 0.1,
    `colour r ${before.sun.color.r} -> ${after.sun.color.r}`);
  const d = Math.hypot(after.dir.x - before.dir.x, after.dir.y - before.dir.y, after.dir.z - before.dir.z);
  assert.ok(d < 0.2, `direction moved ${d}`);
});

test('no exposure step on an overcast dawn', () => {
  const before = skyAt(-3.8, { cloud: 1 }), after = skyAt(-3.6, { cloud: 1 });
  assert.ok(after.exposure / before.exposure < 1.05,
    `exposure ${before.exposure} -> ${after.exposure}`);
});

test('full night and full day are unchanged', () => {
  const night = skyAt(-10);
  assert.equal(night.sun.intensity, 0.16);
  assert.deepEqual([night.sun.color.r, night.sun.color.g, night.sun.color.b], [0.55, 0.66, 1]);
  const day = skyAt(20);
  const si = 3.3 + (2 / 27) * 0.8; // palette strength at 20 degrees
  assert.ok(Math.abs(day.sun.intensity - 1.3 * si) < 1e-9, `day intensity ${day.sun.intensity}`);
});
