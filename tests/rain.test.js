import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Precipitation } from '../src/render/rain.js';
import { U } from '../src/render/shared.js';

const make = (n) => {
  const scene = new THREE.Scene();
  return { scene, p: new Precipitation(scene, n) };
};

test('constructor adds a hidden, unculled mesh to the scene', () => {
  const { scene, p } = make();
  assert.equal(p.n, 7000);
  assert.equal(scene.children.length, 1);
  assert.equal(scene.children[0], p.mesh);
  assert.equal(p.mesh.visible, false);
  assert.equal(p.mesh.frustumCulled, false);
  assert.equal(p.mesh.renderOrder, 10);
});

test('geometry is one quad instanced n times with random seeds', () => {
  const { p } = make(50);
  const g = p.mesh.geometry;
  assert.ok(g instanceof THREE.InstancedBufferGeometry);
  assert.deepEqual([...g.getAttribute('position').array],
    [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]);
  assert.deepEqual([...g.getIndex().array], [0, 1, 2, 0, 2, 3]);
  const aR = g.getAttribute('aR');
  assert.ok(aR instanceof THREE.InstancedBufferAttribute);
  assert.equal(aR.itemSize, 4);
  assert.equal(aR.count, 50);
  for (const v of aR.array) assert.ok(v >= 0 && v < 1, `seed ${v} in [0,1)`);
});

test('uniforms share time/wind/camera with the world and start as rain', () => {
  const { p } = make(10);
  assert.equal(p.u.uTime, U.uTime);
  assert.equal(p.u.uWind, U.uWind);
  assert.equal(p.u.uCam, U.uCam);
  assert.equal(p.u.uSnowing.value, 0);
  assert.ok(p.u.uCol.value instanceof THREE.Color);
  assert.equal(p.mesh.material.uniforms, p.u);
});

test('material blends without writing depth, drawn both sides', () => {
  const { p } = make(10);
  const m = p.mesh.material;
  assert.equal(m.transparent, true);
  assert.equal(m.depthWrite, false);
  assert.equal(m.side, THREE.DoubleSide);
  // the shader carries both modes: snow box 24 m, rain box 30 m
  assert.match(m.vertexShader, /uSnowing>\.5\?24\.:30\./);
  assert.match(m.vertexShader, /attribute vec4 aR/);
  assert.match(m.fragmentShader, /uniform vec3 uCol/);
});

test('dry weather hides the mesh but still sizes the draw', () => {
  const { p } = make(100);
  p.set({ rain: 0, snow: 0 }, new THREE.Color(0.5, 0.5, 0.5));
  assert.equal(p.mesh.visible, false);
  assert.equal(p.u.uSnowing.value, 0);
  assert.equal(p.mesh.geometry.instanceCount, 30); // floor(100 * 0.3)
});

test('full rain shows every instance in rain mode', () => {
  const { p } = make(100);
  p.set({ rain: 1, snow: 0 }, new THREE.Color(0, 0, 0));
  assert.equal(p.mesh.visible, true);
  assert.equal(p.u.uSnowing.value, 0);
  assert.equal(p.mesh.geometry.instanceCount, 100);
});

test('snow switches mode and scales the count with intensity', () => {
  const { p } = make(100);
  p.set({ rain: 0, snow: 0.5 }, new THREE.Color(0, 0, 0));
  assert.equal(p.mesh.visible, true);
  assert.equal(p.u.uSnowing.value, 1);
  assert.equal(p.mesh.geometry.instanceCount, 64); // 100 * (0.3 + 0.35) is 64.999… in float
});

test('mixed weather takes the stronger fall, snow flag by any snow', () => {
  const { p } = make(100);
  p.set({ rain: 0.8, snow: 0.2 }, new THREE.Color(0, 0, 0));
  assert.equal(p.mesh.visible, true);
  assert.equal(p.u.uSnowing.value, 1);
  assert.equal(p.mesh.geometry.instanceCount, 85); // 100 * (0.3 + 0.56) is 85.999… in float
});

test('a trace of rain floors the instance count', () => {
  const { p } = make(100);
  p.set({ rain: 0.01, snow: 0 }, new THREE.Color(0, 0, 0));
  assert.equal(p.mesh.visible, true);
  assert.equal(p.mesh.geometry.instanceCount, 30); // floor(30.7)
});

test('colour is fog lifted toward white, less at night', () => {
  const { p } = make(10);
  const fog = new THREE.Color(0.2, 0.4, 0.6);
  const was = U.uNight.value;
  try {
    U.uNight.value = 0;
    p.set({ rain: 1, snow: 0 }, fog);
    const day = fog.clone().lerp(new THREE.Color(1, 1, 1), 0.36);
    assert.ok(p.u.uCol.value.equals(day), 'day lift 0.3 + 0.06');
    U.uNight.value = 1;
    p.set({ rain: 1, snow: 0 }, fog);
    const night = fog.clone().lerp(new THREE.Color(1, 1, 1), 0.06);
    assert.ok(p.u.uCol.value.equals(night), 'night lift 0.06');
    // the caller's fog colour is not mutated
    assert.ok(fog.equals(new THREE.Color(0.2, 0.4, 0.6)));
  } finally {
    U.uNight.value = was;
  }
});
