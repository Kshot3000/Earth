import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { U, COMMON, blackTexture, patch } from '../src/render/shared.js';

test('shared uniforms start at their neutral defaults', () => {
  for (const k of ['uTexOn', 'uTime', 'uLightY', 'uWet', 'uSnow', 'uWinter', 'uNight', 'uLate']) assert.equal(U[k].value, 0, k);
  assert.deepEqual(U.uWind.value.toArray(), [1, 0]);
  assert.deepEqual(U.uCam.value.toArray(), [0, 0, 0]);
  for (const k of ['uNearR', 'uMidR', 'uLightR']) assert.deepEqual(U[k].value.toArray(), [0, 0, 1], k);
  // detail box starts inverted (empty) so nothing is inside it
  assert.ok(U.uDetail.value.x > U.uDetail.value.z && U.uDetail.value.y > U.uDetail.value.w);
});

test('placeholder textures are 1x1 and black stays black', () => {
  assert.equal(blackTexture, U.uNear.value);
  assert.deepEqual([...blackTexture.image.data], [0, 0, 0, 0]);
  assert.equal(U.uTexA.value.image.depth, 1);
  assert.deepEqual([...U.uTexA.value.image.data], [128, 128, 128, 255]);
});

test('noise texture is 256x256 tiling, each channel spanning the full byte range', () => {
  const t = U.uNoise.value;
  assert.equal(t.image.width, 256); assert.equal(t.image.height, 256);
  assert.equal(t.wrapS, THREE.RepeatWrapping); assert.equal(t.wrapT, THREE.RepeatWrapping);
  assert.equal(t.generateMipmaps, true);
  const d = t.image.data;
  for (let ch = 0; ch < 4; ch++) {
    let lo = 255, hi = 0, sum = 0;
    for (let i = ch; i < d.length; i += 4) { lo = Math.min(lo, d[i]); hi = Math.max(hi, d[i]); sum += d[i]; }
    assert.equal(lo, 0, `channel ${ch} min`); assert.equal(hi, 255, `channel ${ch} max`);
    const mean = sum / (d.length / 4);
    assert.ok(mean > 90 && mean < 165, `channel ${ch} mean ${mean}`);
  }
});

test('noise channels differ from each other', () => {
  const d = U.uNoise.value.image.data;
  for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
    let same = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + a] === d[i + b]) same++;
    assert.ok(same < d.length / 8, `channels ${a}/${b} too alike`);
  }
});

test('COMMON declares every shared uniform and surface kind', () => {
  for (const name of ['uTime', 'uWet', 'uSnow', 'uWinter', 'uNight', 'uLate', 'uLightY', 'uNoise', 'uNear', 'uMid', 'uLight', 'uNearR', 'uMidR', 'uLightR', 'uCam', 'uWind', 'uTexA', 'uTexB', 'uTexOn'])
    assert.match(COMMON, new RegExp(`\\b${name}\\b`), name);
  for (const [kind, n] of [['ASPHALT', 0], ['CONCRETE', 1], ['GRASS', 2], ['BRICK', 3], ['SHINGLE', 4], ['PLASTER', 5], ['SAND', 7]])
    assert.ok(COMMON.includes(`#define ${kind} ${n}.`), kind);
  for (const fn of ['photoC', 'photoN', 'h21', 'toLin', 'lampLight']) assert.match(COMMON, new RegExp(`\\b${fn}\\(`), fn);
});

function fakeShader() {
  return {
    uniforms: {},
    vertexShader: '#include <common>\nvoid main(){\n#include <project_vertex>\n}',
    fragmentShader: ['#include <common>', '#include <color_fragment>', '#include <roughnessmap_fragment>', '#include <metalnessmap_fragment>', '#include <normal_fragment_maps>', '#include <emissivemap_fragment>', '#include <opaque_fragment>'].join('\n'),
  };
}

test('patch wires shared uniforms, world position and cache key', () => {
  const mat = {};
  assert.equal(patch(mat, 'my-key'), mat);
  assert.equal(mat.customProgramCacheKey(), 'my-key');
  const s = fakeShader(); mat.onBeforeCompile(s);
  assert.equal(s.uniforms.uNoise, U.uNoise); // same object, so one update reaches every material
  assert.match(s.vertexShader, /varying vec3 vW;/);
  assert.match(s.vertexShader, /vW=\(modelMatrix\*wp_\)\.xyz;/);
  assert.match(s.fragmentShader, /varying vec3 vW;/);
  assert.match(s.fragmentShader, /roughnessFactor=cRough;/);
  assert.match(s.fragmentShader, /metalnessFactor=cMetal;/);
  assert.match(s.fragmentShader, /totalEmissiveRadiance\+=cEmis\+diffuseColor\.rgb\*lampLight\(vW\);/);
});

test('patch splices custom code at the right anchors', () => {
  const mat = {};
  patch(mat, 'k', { vertHead: 'VH', vert: 'VT', fragHead: 'FH', color: 'CL', rough: 'RG', normal: 'NM', emissive: 'EM', uniforms: { uExtra: { value: 3 } } });
  const s = fakeShader(); mat.onBeforeCompile(s);
  assert.equal(s.uniforms.uExtra.value, 3);
  assert.ok(s.vertexShader.indexOf('VH') > s.vertexShader.indexOf('varying vec3 vW;'));
  assert.ok(s.vertexShader.indexOf('VT') < s.vertexShader.indexOf('#include <project_vertex>'));
  assert.ok(s.fragmentShader.indexOf('FH') < s.fragmentShader.indexOf('#include <color_fragment>'));
  assert.ok(s.fragmentShader.indexOf('CL') > s.fragmentShader.indexOf('vec3 cBump'));
  assert.ok(s.fragmentShader.indexOf('RG') > s.fragmentShader.indexOf('roughnessFactor=cRough;'));
  assert.ok(s.fragmentShader.indexOf('EM') > s.fragmentShader.indexOf('lampLight(vW)'));
});

test('calm patch soft-clips highlights before output, plain patch does not', () => {
  const calm = {}, plain = {};
  patch(calm, 'c', { calm: true }); patch(plain, 'p');
  const sc = fakeShader(), sp = fakeShader();
  calm.onBeforeCompile(sc); plain.onBeforeCompile(sp);
  assert.match(sc.fragmentShader, /outgoingLight\*=/);
  assert.ok(sc.fragmentShader.indexOf('outgoingLight*=') < sc.fragmentShader.indexOf('#include <opaque_fragment>'));
  assert.doesNotMatch(sp.fragmentShader, /outgoingLight\*=/);
});
