import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// lights() built three fresh SpriteMaterials for every air-traffic spawn
// (and for the warm-up planes), and none was disposed when the plane left
// the scene. There are only three nav-light colours, and the opacity the
// update loop writes each frame depends only on night and the strobe
// clock, so it is the same for every plane: one material per colour can
// be shared by all of them.
const src = readFileSync(new URL('../src/sim/air.js', import.meta.url), 'utf8')
  .replace(/^import.*$/gm, '')
  .replace('export class AirTraffic', 'class AirTraffic')
  .replace('export function glow', 'function glow');

function build() {
  let made = 0;
  class SpriteMaterial { constructor(opts) { made++; Object.assign(this, opts); } }
  class Sprite {
    constructor(material) { this.material = material; this.position = { set() {} }; this.scale = { setScalar() {} }; }
  }
  class CanvasTexture {}
  const THREE = { Sprite, SpriteMaterial, CanvasTexture, AdditiveBlending: 'add' };
  const document = {
    createElement: () => ({
      getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
    }),
  };
  const AirTraffic = new Function('THREE', 'vehicleObject', 'document',
    `${src}; return AirTraffic;`)(THREE, () => {}, document);
  const air = new AirTraffic({}, {}, {});
  const plane = () => ({ children: [], add(m) { this.children.push(m); } });
  return { air, plane, made: () => made };
}

test('planes share one nav-light material per colour', () => {
  const { air, plane, made } = build();
  const a = air.lights(plane(), true), b = air.lights(plane(), false), c = air.lights(plane(), true);
  for (let i = 0; i < 3; i++) {
    assert.equal(a[i].material, b[i].material);
    assert.equal(b[i].material, c[i].material);
  }
  assert.equal(made(), 3, 'three planes make three materials, not nine');
});

test('the three colours stay distinct, with the same sprite settings', () => {
  const { air, plane } = build();
  const [green, red, white] = air.lights(plane(), true).map((s) => s.material);
  assert.notEqual(green, red);
  assert.notEqual(red, white);
  assert.deepEqual([green.color, red.color, white.color], [0x30ff60, 0xff3020, 0xffffff]);
  for (const m of [green, red, white]) {
    assert.equal(m.blending, 'add');
    assert.equal(m.depthWrite, false);
    assert.equal(m.fog, false);
    assert.ok(m.map, 'glow texture kept');
  }
});
