import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Sky, skyPalette } from '../src/render/sky.js';
import { U } from '../src/render/shared.js';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ~ ${b}`);
const nearArr = (a, b, eps = 1e-9) => { assert.equal(a.length, b.length); a.forEach((v, i) => near(v, b[i], eps)); };

// PMREM needs a real renderer; stub it so set() can run headless.
const make = () => {
  const scene = new THREE.Scene();
  const sky = new Sky({}, scene);
  const disposed = [];
  sky.pmrem = { fromScene: () => ({ texture: { isTexture: true }, dispose: () => disposed.push(1) }) };
  return { scene, sky, disposed };
};
const wx = (cloud = 0, visibility = 10000) => ({ cloud, visibility, storm: 0 });
const moon = { az: 0, el: 0.5, phase: 0.5 };

test('skyPalette returns the keyframe rows exactly at key elevations', () => {
  assert.deepEqual(skyPalette(0), [[0.09, 0.17, 0.36], [0.78, 0.44, 0.26], [1, 0.46, 0.2], 0.7, 0.55]);
  assert.deepEqual(skyPalette(18), [[0.12, 0.29, 0.66], [0.6, 0.7, 0.8], [1, 0.86, 0.7], 3.3, 1]);
  assert.deepEqual(skyPalette(-18), [[0.0022, 0.003, 0.0065], [0.007, 0.0085, 0.013], [0.35, 0.45, 0.7], 0, 0.05]);
});

test('skyPalette clamps outside the table and interpolates inside it', () => {
  assert.deepEqual(skyPalette(-40), skyPalette(-18));
  assert.deepEqual(skyPalette(120), skyPalette(90));
  const [zen, , , si, amb] = skyPalette(3); // halfway from 0 to 6 degrees
  nearArr(zen, [0.11, 0.22, 0.455]);
  near(si, 1.4); near(amb, 0.675);
  let prev = -1;
  for (let deg = -18; deg <= 90; deg += 3) { const s = skyPalette(deg)[3]; assert.ok(s >= prev); prev = s; }
});

test('constructor adds an unculled back-side dome, shadow sun and fog', () => {
  const { scene, sky } = make();
  assert.equal(sky.dome.frustumCulled, false);
  assert.equal(sky.dome.renderOrder, -100);
  assert.equal(sky.dome.material.side, THREE.BackSide);
  assert.equal(sky.dome.material.depthWrite, false);
  assert.equal(sky.dome.material.depthTest, false);
  assert.ok(scene.children.includes(sky.dome));
  assert.ok(scene.children.includes(sky.sun));
  assert.ok(scene.children.includes(sky.sun.target));
  assert.equal(sky.sun.castShadow, true);
  assert.ok(scene.fog instanceof THREE.FogExp2);
  assert.equal(sky.envScene.children.length, 1); // dome clone for PMREM
  assert.equal(sky.u.uTime, U.uTime);
  assert.equal(sky.u.uNoise, U.uNoise);
  assert.equal(sky.u.uWind, U.uWind);
});

test('set by day: sun direction, intensity, fog, exposure, environment', () => {
  const { scene, sky } = make();
  sky.set({ az: 0, el: Math.PI / 4 }, moon, wx()); // 45 degrees up, due north
  near(sky.deg, 45);
  nearArr(sky.dir.toArray(), [0, Math.SQRT1_2, -Math.SQRT1_2], 1e-12);
  near(sky.sun.intensity, 1.3 * 4.1); // palette strength at 45, clear sky
  nearArr(sky.sun.color.toArray(), [1, 0.95, 0.87]);
  near(scene.fog.density, 1.9 / 10000);
  near(sky.exposure, 0.92);
  near(sky.ambient, 1.1);
  assert.equal(scene.environmentIntensity, 1.02);
  assert.ok(scene.environment.isTexture);
  assert.equal(sky.u.uDisc.value, 1); // restored after the env bake
  assert.equal(sky.u.uFlat.value, 0);
  near(U.uNight.value, 0);
  near(sky.u.uGlow.value, 0);
});

test('set at sunset scales the sun colour and lifts night glow', () => {
  const { sky } = make();
  sky.set({ az: Math.PI / 2, el: 0 }, moon, wx(0.3));
  nearArr(sky.u.uSun.value.toArray(), [1, 0, 0], 1e-12); // east, on the horizon
  nearArr(sky.u.uSunC.value.toArray(), [0.85, 0.46 * 0.85, 0.2 * 0.85]); // min(1, si+0.15)
  near(U.uNight.value, 3 / 7);
  near(sky.u.uGlow.value, (3 / 7) * 0.8);
  near(sky.exposure, 0.92 + (10 / 13) * 0.35);
});

test('set by night falls back to moonlight and adapted exposure', () => {
  const { scene, sky } = make();
  sky.set({ az: 0, el: -20 * Math.PI / 180 }, moon, wx());
  near(sky.sun.intensity, 0.16); // full moon above the horizon
  nearArr(sky.sun.color.toArray(), [0.55, 0.66, 1]);
  near(sky.exposure, 1.27 + 0.75);
  assert.equal(scene.environmentIntensity, 1.5);
  near(U.uNight.value, 1);
  // a new moon below the horizon gives no light at all
  sky.set({ az: 0, el: -20 * Math.PI / 180 }, { az: 0, el: -0.2, phase: 0 }, wx());
  assert.equal(sky.sun.intensity, 0);
});

test('overcast greys the palette, dims the sun and raises exposure', () => {
  const { sky } = make();
  sky.set({ az: 0, el: Math.PI / 4 }, moon, wx(1));
  near(sky.u.uDark.value, 0.85);
  near(sky.sun.intensity, 1.3 * 4.1 * (1 - 0.85 * 0.93) * 0.85);
  near(sky.exposure, 0.92 * (1 + 0.85 * 0.35));
  const zen = sky.u.uZen.value;
  assert.ok(Math.abs(zen.r - zen.b) < Math.abs(0.09 - 0.66)); // pulled toward grey
});

test('light direction is floored so shadows never go fully sideways', () => {
  const { sky } = make();
  sky.set({ az: 0, el: Math.PI / 180 }, moon, wx()); // sun 1 degree up, still day
  near(sky.dir.length(), 1, 1e-12);
  assert.ok(sky.dir.y > 0.059 && sky.dir.y < 0.061, `dir.y ${sky.dir.y}`);
});

test('fog density clamps visibility and the old env map is disposed', () => {
  const { scene, sky, disposed } = make();
  sky.set({ az: 0, el: Math.PI / 4 }, moon, wx(0, 10));
  near(scene.fog.density, 1.9 / 120);
  sky.set({ az: 0, el: Math.PI / 4 }, moon, wx(0, 99999));
  near(scene.fog.density, 1.9 / 26000);
  assert.equal(disposed.length, 1); // first bake disposed on the second set
});
