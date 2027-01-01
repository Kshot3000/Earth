import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// A long-coat wearer (man_2/woman_2) who jogs or flees is drawn with the
// plain man/woman body, because the coat cannot run — but the pose stride
// was still capped at the coat's 0.6, so the plain body took short steps
// while moving at jog/flee speed. The cap now applies only when the coat
// body itself is drawn. three/utils/shared are stubbed by
// coat-stride-stubs.mjs; every kind gets a dummy geometry so no built-in
// body is made.
register('./coat-stride-stubs.mjs', import.meta.url);
const { Crowd } = await import('../src/sim/people.js');

const KINDS = ['man', 'woman', 'man_2', 'woman_2', 'man_3', 'man_4'];
const crowd = () => {
  const people = {};
  for (const k of KINDS) people[k] = { near: { setAttribute() {} }, far: { setAttribute() {} } };
  const c = new Crowd({ add() {} }, people);
  c.begin({ x: 0, y: 0, z: 0 });
  return c;
};
const look = (kind) => ({ kind, skin: '#000', hair: '#000', top: '#000', leg: '#000', h: 1 });
const poseStride = (c, kind) => c.sets[kind].near.a.iPose.array[1];
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test('a jogging coat wearer is drawn plain with the full stride', () => {
  const c = crowd();
  c.add(0, 0, 0, 0, look('woman_2'), 0, 1.8);
  assert.equal(c.sets.woman.near.n, 1);
  near(poseStride(c, 'woman'), 1.8);
});

test('a fleeing coat wearer is drawn plain with the full stride', () => {
  const c = crowd();
  c.add(0, 0, 0, 0, look('man_2'), 0, 2);
  assert.equal(c.sets.man.near.n, 1);
  near(poseStride(c, 'man'), 2);
});

test('a walking coat wearer keeps the coat body and its short steps', () => {
  const c = crowd();
  c.add(0, 0, 0, 0, look('woman_2'), 0, 1);
  assert.equal(c.sets.woman_2.near.n, 1);
  near(poseStride(c, 'woman_2'), 0.6);
});
