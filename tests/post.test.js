import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ScenePass } from '../src/render/post.js';

const make = (samples = 4, fine = false) => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1000);
  return { scene, camera, pass: new ScenePass(scene, camera, samples, fine) };
};

// A renderer stand-in that records the calls ScenePass makes.
function fakeRenderer(reversed = false) {
  const calls = [];
  return {
    calls, autoClear: true, capabilities: { reversedDepthBuffer: reversed },
    setRenderTarget(t) { calls.push(['target', t, this.autoClear]); },
    render(scene, camera) { calls.push(['render', scene, camera, this.autoClear]); },
  };
}

test('constructor wires scene, camera and render targets', () => {
  const { scene, camera, pass } = make(4);
  assert.equal(pass.scene, scene);
  assert.equal(pass.camera, camera);
  assert.equal(pass.needsSwap, true);
  assert.equal(pass.rt.texture.type, THREE.HalfFloatType);
  assert.equal(pass.rt.samples, 4);
  assert.ok(pass.rt.depthTexture instanceof THREE.DepthTexture);
  assert.equal(pass.rt.depthTexture.type, THREE.FloatType);
  assert.equal(pass.ao.texture.format, THREE.RGFormat);
  assert.equal(pass.ao.texture.type, THREE.HalfFloatType);
  assert.equal(pass.ao.depthBuffer, false);
});

test('sample count is passed through, including none', () => {
  assert.equal(make(0).pass.rt.samples, 0);
  assert.equal(make(8).pass.rt.samples, 8);
});

test('fine picks 18 AO taps, coarse picks 10', () => {
  assert.match(make(4, true).pass.find.material.fragmentShader, /const int N=18;/);
  assert.match(make(4, false).pass.find.material.fragmentShader, /const int N=10;/);
});

test('both shaders share the depth uniforms by reference', () => {
  const { pass } = make();
  for (const name of ['tDepth', 'uInv', 'uRev', 'uPx']) {
    assert.equal(pass.find.material.uniforms[name], pass.shared[name]);
    assert.equal(pass.mix.material.uniforms[name], pass.shared[name]);
  }
  assert.equal(pass.shared.tDepth.value, pass.rt.depthTexture);
  assert.equal(pass.shared.uRev.value, 0);
  assert.equal(pass.mix.material.uniforms.tScene.value, pass.rt.texture);
  assert.equal(pass.mix.material.uniforms.tAO.value, pass.ao.texture);
});

test('shaders handle both depth conventions and skip the sky', () => {
  const { pass } = make();
  for (const quad of [pass.find, pass.mix]) {
    const fs = quad.material.fragmentShader;
    assert.match(fs, /uRev>\.5\?d<=1e-7:d>=\.9999999/); // sky test, reversed or not
    assert.match(fs, /uRev>\.5\?d:d\*2\.-1\./); // NDC z rebuild
    assert.equal(quad.material.depthTest, false);
    assert.equal(quad.material.depthWrite, false);
  }
  // AO fades out with distance and gives up past 180 m
  assert.match(pass.find.material.fragmentShader, /if\(z>180\.\)/);
  assert.match(pass.find.material.fragmentShader, /smoothstep\(90\.,180\.,z\)/);
});

test('setSize sizes the AO target at half resolution, rounding up', () => {
  const { pass } = make();
  pass.setSize(1920, 1080);
  assert.equal(pass.rt.width, 1920); assert.equal(pass.rt.height, 1080);
  assert.equal(pass.ao.width, 960); assert.equal(pass.ao.height, 540);
  assert.deepEqual(pass.shared.uPx.value.toArray(), [1 / 1920, 1 / 1080]);
  assert.deepEqual(pass.mix.material.uniforms.uHalf.value.toArray(), [1 / 960, 1 / 540]);
  pass.setSize(801, 601); // odd sizes still cover the frame
  assert.equal(pass.ao.width, 401); assert.equal(pass.ao.height, 301);
  assert.deepEqual(pass.mix.material.uniforms.uHalf.value.toArray(), [1 / 401, 1 / 301]);
});

test('render draws scene, then AO, then the mix into the write buffer', () => {
  const { scene, camera, pass } = make();
  const renderer = fakeRenderer();
  const writeBuffer = { name: 'write' };
  pass.render(renderer, writeBuffer);
  const targets = renderer.calls.filter(c => c[0] === 'target').map(c => c[1]);
  assert.deepEqual(targets, [pass.rt, pass.ao, writeBuffer]);
  const renders = renderer.calls.filter(c => c[0] === 'render');
  assert.equal(renders.length, 3);
  assert.equal(renders[0][1], scene); // the real scene first
  assert.equal(renders[0][2], camera);
  assert.equal(renders[0][3], true); // autoClear on for the scene
  assert.equal(renders[1][3], false); // off for the fullscreen quads
  assert.equal(renders[2][3], false);
  assert.equal(renderer.autoClear, true); // restored afterwards
});

test('render restores a false autoClear too', () => {
  const { pass } = make();
  const renderer = fakeRenderer();
  renderer.autoClear = false;
  pass.render(renderer, {});
  assert.equal(renderer.autoClear, false);
});

test('renderToScreen sends the mix to the canvas', () => {
  const { pass } = make();
  pass.renderToScreen = true;
  const renderer = fakeRenderer();
  pass.render(renderer, { name: 'write' });
  const targets = renderer.calls.filter(c => c[0] === 'target').map(c => c[1]);
  assert.deepEqual(targets, [pass.rt, pass.ao, null]);
});

test('render feeds the camera and depth convention into the uniforms', () => {
  const { camera, pass } = make();
  camera.updateProjectionMatrix();
  pass.render(fakeRenderer(true), {});
  assert.equal(pass.shared.uRev.value, 1); // reversed depth buffer
  assert.deepEqual(pass.shared.uInv.value.elements, camera.projectionMatrixInverse.elements);
  assert.equal(pass.find.material.uniforms.uProj.value, camera.projectionMatrix.elements[5]);
  assert.equal(pass.find.material.uniforms.uAspect.value, camera.aspect);
  pass.render(fakeRenderer(false), {});
  assert.equal(pass.shared.uRev.value, 0); // and back for a normal buffer
});

test('dispose releases both targets and both quads', () => {
  const { pass } = make();
  const gone = [];
  for (const [name, obj] of [['rt', pass.rt], ['ao', pass.ao], ['find', pass.find], ['mix', pass.mix]]) {
    const real = obj.dispose.bind(obj);
    obj.dispose = () => { gone.push(name); real(); };
  }
  pass.dispose();
  assert.deepEqual(gone.sort(), ['ao', 'find', 'mix', 'rt']);
});
