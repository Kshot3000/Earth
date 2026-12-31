import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { groundMaterial, buildingMaterial, waterMaterial, bankMaterial, lit, lamp, modelMaterial, MODEL_REACH, setModelReach } from '../src/render/materials.js';
import { U, blackTexture } from '../src/render/shared.js';

// Run a material's onBeforeCompile against a stub shader carrying every
// include patch() rewrites, and hand back the result.
function compile(mat) {
  const s = {
    uniforms: {},
    vertexShader: '#include <common>\n#include <project_vertex>',
    fragmentShader: ['common', 'color_fragment', 'roughnessmap_fragment', 'metalnessmap_fragment',
      'normal_fragment_maps', 'emissivemap_fragment', 'opaque_fragment']
      .map((n) => `#include <${n}>`).join('\n'),
  };
  mat.onBeforeCompile(s);
  return s;
}

test('ground material carries its tile uniforms and starts with no aerial photo', () => {
  const tile = new THREE.DataTexture(new Uint8Array([1, 2, 3, 4]), 1, 1);
  const m = groundMaterial(tile, 512);
  assert.equal(m.roughness, 1);
  assert.equal(m.metalness, 0);
  assert.equal(m.customProgramCacheKey(), 'ground');
  assert.equal(m.userData.img.value, blackTexture);
  assert.equal(m.userData.has.value, 0);
  const s = compile(m);
  assert.equal(s.uniforms.uTile.value, tile);
  assert.equal(s.uniforms.uSize.value, 512);
  assert.equal(s.uniforms.uImg, m.userData.img); // same object, so the loader can swap the photo in
  assert.equal(s.uniforms.uHasImg, m.userData.has);
  assert.equal(s.uniforms.uDetail, U.uDetail); // shared uniforms ride along
  assert.match(s.fragmentShader, /texture2D\(uTile,vL\/uSize\)/);
  assert.match(s.fragmentShader, /if\(g\.a<\.24\)discard;/);
  assert.doesNotMatch(s.fragmentShader, /vW\.x>uDetail\.x/); // near ground never discards itself
});

test('far ground discards inside the detail box and skips the mid/near blend', () => {
  const m = groundMaterial(blackTexture, 4096, true);
  assert.equal(m.customProgramCacheKey(), 'ground-far');
  const s = compile(m);
  assert.match(s.fragmentShader, /if\(vW\.x>uDetail\.x&&vW\.z>uDetail\.y&&vW\.x<uDetail\.z&&vW\.z<uDetail\.w\)discard;/);
  assert.doesNotMatch(s.fragmentShader, /texture2D\(uMid,qm\)/); // COMMON still declares the uniform
  assert.match(s.fragmentShader, /uHasImg\*smoothstep\(0\.,1\.,dist\)/); // photo takes over at once
});

test('building material is double-sided, carries the tile rect and the facade shader', () => {
  const m = buildingMaterial(256, 1000, -2000);
  assert.equal(m.roughness, 0.85);
  assert.equal(m.side, THREE.DoubleSide);
  assert.equal(m.customProgramCacheKey(), 'facade');
  assert.equal(m.userData.has.value, 0);
  const s = compile(m);
  assert.deepEqual(s.uniforms.uTileR.value.toArray(), [1000, -2000, 256, 0]);
  assert.match(s.vertexShader, /attribute vec2 aF; attribute vec4 aI; attribute vec3 aC;/);
  assert.doesNotMatch(s.vertexShader, /aAt/); // no swap attribute without swap
  assert.match(s.fragmentShader, /void facade\(/);
  assert.match(s.fragmentShader, /facade\(fc,cRough,cMetal,cEmis,cBump\)/);
});

test('swap buildings collapse inside MODEL_REACH, and the reach is compiled in', () => {
  assert.equal(MODEL_REACH, 170);
  const m = buildingMaterial(256, 0, 0, true);
  assert.equal(m.customProgramCacheKey(), 'facade-swap-170');
  const s = compile(m);
  assert.match(s.vertexShader, /attribute vec2 aAt;/);
  assert.match(s.vertexShader, /<170\.0\)transformed\*=0\.;/);
  setModelReach(90);
  try {
    const nearer = buildingMaterial(256, 0, 0, true);
    assert.equal(nearer.customProgramCacheKey(), 'facade-swap-90');
    assert.match(compile(nearer).vertexShader, /<90\.0\)transformed\*=0\.;/);
  } finally { setModelReach(170); }
});

test('water and bank materials keep their base colour and roughness', () => {
  const w = waterMaterial();
  assert.equal(w.color.getHex(), 0x0c1c22);
  assert.equal(w.roughness, 0.09);
  assert.equal(w.customProgramCacheKey(), 'water');
  assert.match(compile(w).fragmentShader, /crest=smoothstep/);
  const b = bankMaterial();
  assert.equal(b.color.getHex(), 0x6e6a62);
  assert.equal(b.roughness, 0.95);
  assert.equal(b.side, THREE.DoubleSide);
  assert.equal(b.customProgramCacheKey(), 'bank');
  assert.notEqual(bankMaterial(), b); // a fresh material per call
});

test('lit calms highlights, lamp scales emissive by instance colour', () => {
  const base = new THREE.MeshStandardMaterial({ color: 0x334455 });
  assert.equal(lit(base), base); // patched in place
  assert.equal(base.customProgramCacheKey(), 'lit');
  assert.match(compile(base).fragmentShader, /hi_=max\(outgoingLight\.r/);
  const bulb = new THREE.MeshStandardMaterial({ emissive: 0xffcc88 });
  lamp(bulb, 'car-lamp');
  assert.equal(bulb.customProgramCacheKey(), 'car-lamp');
  const s = compile(bulb);
  assert.match(s.fragmentShader, /totalEmissiveRadiance\*=vColor\.r;/);
  assert.doesNotMatch(s.fragmentShader, /hi_=/); // lamps are not calmed
});

test('model material copies the source look and defaults missing roughness/metalness', () => {
  const src = { color: new THREE.Color(0x8a3324), roughness: 0.6, metalness: 0.1 };
  const m = modelMaterial(src, 'paint_red');
  assert.equal(m.color.getHex(), 0x8a3324);
  assert.equal(m.roughness, 0.6);
  assert.equal(m.metalness, 0.1);
  assert.equal(m.side, THREE.DoubleSide);
  const bare = modelMaterial({ color: new THREE.Color(0x222222) }, 'trim');
  assert.equal(bare.roughness, 0.8);
  assert.equal(bare.metalness, 0);
});

test('model material picks its shader by name: glass, lamp, photo layer, course rows', () => {
  const src = { color: new THREE.Color(0xffffff) };
  const glass = modelMaterial(src, 'glass');
  assert.equal(glass.customProgramCacheKey(), 'model-glass-0');
  assert.match(compile(glass).fragmentShader, /diffuseColor=vec4\(\.02,\.025,\.03,1\.\)/);
  const lampM = modelMaterial(src, 'light_front');
  assert.equal(lampM.customProgramCacheKey(), 'model-lamp-0');
  assert.match(compile(lampM).fragmentShader, /cEmis\+=vec3\(1\.,\.8,\.5\)\*uNight\*7\.;/);
  for (const [name, key, layer] of [['brick_red', 'model-BRICK-0', 'BRICK'],
    ['shingle', 'model-SHINGLE-0', 'SHINGLE'], ['concrete', 'model-CONCRETE-0', 'CONCRETE']]) {
    const m = modelMaterial(src, name);
    assert.equal(m.customProgramCacheKey(), key, name);
    assert.match(compile(m).fragmentShader, new RegExp(`photoC\\(q,${layer}\\)`), name);
  }
  // siding has course rows but no photo layer, so the row height keys the program
  const siding = modelMaterial(src, 'siding');
  assert.equal(siding.customProgramCacheKey(), 'model-0.16-0');
  const fs = compile(siding).fragmentShader;
  assert.match(fs, /float r=vW\.y\/0\.16/);
  assert.doesNotMatch(fs, /photoC\(q,/);
  // brick gets both the photo layer and its course rows
  assert.match(compile(modelMaterial(src, 'brick_red')).fragmentShader, /float r=vW\.y\/0\.075/);
});

test('model material with reach collapses instances beyond MODEL_REACH', () => {
  const src = { color: new THREE.Color(0xffffff) };
  const m = modelMaterial(src, 'paint_red', true);
  assert.equal(m.customProgramCacheKey(), 'model-0-170');
  assert.match(compile(m).vertexShader, /instanceMatrix\[3\]\.xz,uCam\.xz\)>170\.0\)transformed\*=0\.;/);
  const near = modelMaterial(src, 'paint_red');
  assert.doesNotMatch(compile(near).vertexShader, /transformed\*=0\./);
});
