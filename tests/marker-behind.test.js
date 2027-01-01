import { test } from 'node:test';
import assert from 'node:assert/strict';

// The renderer runs with a reversed depth buffer, and where the browser
// supports it three flips the camera projection: a point behind the camera
// then projects to a small negative z with x and y mirrored, instead of the
// z > 1 a normal projection gives. Hud.marker only checked z > 1, so the
// quest marker sat on screen, mirrored, when the target was behind you.
// The camera stub below projects the reversed-depth way: depth is the
// distance along the forward axis (negative behind), x and y divide by it
// (so they flip behind), and z is near / depth (negative behind).

const els = {};
const el = (id) => (els[id] ||= { hidden: false, textContent: '', style: {}, firstElementChild: { textContent: '' }, getContext: () => ({}) });
globalThis.document = { getElementById: el };
const { Hud } = await import('../src/ui/hud.js');

const game = { metric: true, player: { x: 0, z: 0 }, world: { height: () => 0 }, quests: { cancel() {} } };
const hud = new Hud(game);

function cam(forward = [0, 0, -1]) {
  const position = { x: 0, y: 0, z: 0, clone() { return vec(); } };
  const vec = () => ({
    x: 0, y: 0, z: 0,
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; },
    project() {
      const depth = this.x * forward[0] + this.y * forward[1] + this.z * forward[2];
      this.x /= depth; this.y /= depth; this.z = 0.15 / depth;
      return this;
    },
  });
  return { position, getWorldDirection: (v) => v.set(...forward) };
}

test('marker shows for a target in front of the camera', () => {
  hud.marker({ x: 0, y: -3.2, z: -100 }, cam(), 800, 600);
  assert.equal(el('marker').hidden, false);
  assert.equal(el('marker').style.transform, 'translate(-50%,-100%) translate(400px,300px)');
});

test('marker hides for a target directly behind the camera', () => {
  hud.marker({ x: 0, y: -3.2, z: 100 }, cam(), 800, 600);
  assert.equal(el('marker').hidden, true);
  assert.equal(el('jobDist').textContent, '100 m'); // distance still reported
});

test('marker hides for a target behind and to one side, not mirrored', () => {
  hud.marker({ x: -10, y: -3.2, z: 100 }, cam(), 800, 600);
  assert.equal(el('marker').hidden, true);
});

test('marker still hides off-screen in front, and with no target', () => {
  hud.marker({ x: 300, y: -3.2, z: -100 }, cam(), 800, 600);
  assert.equal(el('marker').hidden, true);
  hud.marker(null, cam(), 800, 600);
  assert.equal(el('marker').hidden, true);
});
