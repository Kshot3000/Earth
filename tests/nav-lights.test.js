import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// Aircraft forward is +z and +x is the left (the driver note in
// models.js), so the green starboard light belongs on the -x wingtip
// and the red port light on +x. They were swapped, which tells anyone
// watching at night the plane is flying the opposite way; the
// airliner's white strobe also sat under the forward fuselage
// (z = +6, nose at +19) instead of at the tail.
register('./nav-lights-stubs.mjs', import.meta.url);

globalThis.document = {
  createElement: () => ({
    width: 0, height: 0,
    getContext: () => ({
      createRadialGradient: () => ({ addColorStop() {} }),
      fillRect() {},
    }),
  }),
};

let AirTraffic;
before(async () => { ({ AirTraffic } = await import('../src/sim/air.js')); });

const lights = (big) => new AirTraffic(null, {}, null).lights({ add() {} }, big);
const byColour = (s, c) => s.find((m) => m.material.color === c);

for (const [name, big, span] of [['airliner', true, 17], ['light plane', false, 5.5]]) {
  test(`${name}: green on the right (-x) wingtip, red on the left (+x)`, () => {
    const s = lights(big);
    assert.equal(byColour(s, 0x30ff60).position.x, -span);
    assert.equal(byColour(s, 0xff3020).position.x, span);
  });

  test(`${name}: white strobe at the tail, behind the wingtips`, () => {
    const s = lights(big), white = byColour(s, 0xffffff);
    assert.equal(white.position.x, 0);
    assert.ok(white.position.z < byColour(s, 0x30ff60).position.z,
      `strobe z=${white.position.z} should be aft of the wing`);
  });
}
