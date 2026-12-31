import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// trees.js paints its atlas on a canvas; stub the 2d context headless.
const drawn = [];
const ctx = new Proxy({}, {
  get: (t, k) => (k in t ? t[k] : (...a) => drawn.push([k, ...a])),
  set: (t, k, v) => { t[k] = v; return true; },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
const { Trees, Grass } = await import('../src/render/trees.js');

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ~ ${b}`);

// Renderer stub recording the far-tree bake; no real GL needed.
const makeRenderer = () => {
  const calls = [];
  const renderer = {
    autoClear: true, toneMapping: THREE.ACESFilmicToneMapping, calls,
    getRenderTarget: () => 'old-target',
    getClearColor: (c) => c.setHex(0x112233),
    getClearAlpha: () => 0.5,
    setRenderTarget: (t) => calls.push(['target', t?.isWebGLRenderTarget ? 'bake' : t]),
    setClearColor: (c, a) => calls.push(['clearColour', c, a]),
    clear: () => calls.push(['clear']),
    render: (s) => calls.push(['render', s.children.length, renderer.autoClear, renderer.toneMapping]),
  };
  return renderer;
};
const makeTrees = (bare = false, bark = null, reach) => {
  const renderer = makeRenderer(), scene = new THREE.Scene();
  return { renderer, scene, trees: new Trees(renderer, scene, bare, bark, reach) };
};
const decompose = (mesh, j) => {
  const m = new THREE.Matrix4(); mesh.getMatrixAt(j, m);
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  m.decompose(p, q, s); return { p, q, s };
};

test('constructor: five kinds, near instanced meshes, atlas material', () => {
  const { scene, trees } = makeTrees();
  assert.deepEqual(trees.heights, [10, 14, 11, 13, 9]);
  assert.equal(trees.R, 105);
  assert.equal(makeTrees(false, null, 200).trees.R, 200); // reach is a knob
  assert.equal(trees.near.length, 5);
  for (const m of trees.near) {
    assert.equal(m.count, 0);
    assert.equal(m.instanceMatrix.count, 420); // capacity per kind
    assert.equal(m.castShadow, true);
    assert.equal(m.receiveShadow, true);
    assert.equal(m.frustumCulled, false);
    assert.equal(m.material, trees.mat);
    assert.ok(scene.children.includes(m));
  }
  assert.equal(trees.mat.alphaTest, 0.3);
  assert.equal(trees.mat.side, THREE.DoubleSide);
  assert.equal(trees.mat.roughness, 0.95);
  assert.equal(trees.mat.map.image.width, 1024); // 2x2 atlas of 512 cells
  assert.equal(trees.mat.map.image.height, 1024);
  assert.equal(trees.mat.map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(trees.mat.map.anisotropy, 4);
  assert.equal(trees.mat.customProgramCacheKey(), 'tree');
});

test('a bark photo is composited into the atlas when given', () => {
  drawn.length = 0;
  makeTrees(false, { tag: 'bark-photo' });
  const img = drawn.filter(([k]) => k === 'drawImage');
  assert.equal(img.length, 1);
  assert.equal(img[0][1].tag, 'bark-photo');
  assert.deepEqual(img[0].slice(2), [0, 0, 512, 512]); // bark cell only
});

test('far bake renders each kind once and restores renderer state', () => {
  const { renderer, trees } = makeTrees();
  const renders = renderer.calls.filter(([k]) => k === 'render');
  assert.equal(renders.length, 5);
  for (const [, kids, autoClear, tone] of renders) {
    assert.equal(kids, 1); // one tree in the bake scene at a time
    assert.equal(autoClear, false);
    assert.equal(tone, THREE.NoToneMapping);
  }
  const clears = renderer.calls.filter(([k]) => k === 'clearColour');
  assert.deepEqual(clears[0], ['clearColour', 0x5a5348, 0]);
  assert.equal(clears[1][1].getHex(), 0x112233); // previous colour restored
  assert.equal(clears[1][2], 0.5);
  assert.equal(renderer.calls.at(-2)[0], 'target');
  assert.equal(renderer.calls.at(-2)[1], 'old-target');
  assert.equal(renderer.autoClear, true);
  assert.equal(renderer.toneMapping, THREE.ACESFilmicToneMapping);
  assert.equal(trees.far.alphaTest, 0.36);
  assert.equal(trees.far.map.image.width, 192 * 5); // one 192px strip per kind
  assert.equal(trees.far.map.image.height, 256);
  assert.equal(trees.far.customProgramCacheKey(), 'treefar');
});

test('grown geometry: exact sizes, unit normals, indices and atlas UVs in range', () => {
  const { trees } = makeTrees();
  assert.deepEqual(trees.geos.map((g) => g.attributes.position.count), [5868, 6244, 946, 750, 192]);
  assert.deepEqual(trees.geos.map((g) => g.index.count), [11310, 12156, 1554, 1260, 432]);
  trees.geos.forEach((g, i) => {
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    assert.ok(min.y < 0 && min.y > -0.35, `kind ${i} roots just below ground`); // planted, not floating
    assert.ok(max.y > trees.heights[i] * 0.9, `kind ${i} reaches near its height`);
    const n = g.attributes.normal, uv = g.attributes.uv;
    for (let k = 0; k < n.count; k++) {
      near(Math.hypot(n.getX(k), n.getY(k), n.getZ(k)), 1, 1e-5);
      assert.ok(uv.getX(k) >= 0 && uv.getX(k) <= 1 && uv.getY(k) >= 0 && uv.getY(k) <= 1);
    }
    for (const v of g.index.array) assert.ok(v < n.count);
  });
  // Broadleaf cards sample the leaf cell (top half); conifer/palm the needle cell (bottom).
  const vRange = (g) => [Math.min(...g.attributes.uv.array.filter((_, i) => i % 2)),
    Math.max(...g.attributes.uv.array.filter((_, i) => i % 2))];
  assert.ok(vRange(trees.geos[0])[0] >= 0.5);
  assert.ok(vRange(trees.geos[1])[0] >= 0.5);
  assert.equal(vRange(trees.geos[2])[0], 0);
  assert.equal(vRange(trees.geos[4])[0], 0);
  // Conifer trunk tops out exactly at its height.
  near(trees.geos[2].boundingBox.max.y, 11);
  near(trees.geos[3].boundingBox.max.y, 13);
});

test('growth is seeded: same kinds every run, bare winter thins broadleaf only', () => {
  const a = makeTrees().trees, b = makeTrees().trees, bare = makeTrees(true).trees;
  a.geos.forEach((g, i) => assert.deepEqual(
    [...g.attributes.position.array], [...b.geos[i].attributes.position.array]));
  assert.ok(bare.geos[0].attributes.position.count < a.geos[0].attributes.position.count);
  assert.ok(bare.geos[1].attributes.position.count < a.geos[1].attributes.position.count);
  for (const i of [2, 3, 4]) // conifers and palm keep their needles/fronds
    assert.equal(bare.geos[i].attributes.position.count, a.geos[i].attributes.position.count);
});

test('update places near trees of each kind, scaled and in world coords', () => {
  const { trees } = makeTrees();
  const tile = { x: 100, z: 200, S: 1000, trees: new Float32Array([
    0, 5, 0, 1, 0,       // kind 0 at the player
    10, 5, 10, 2, 2,     // kind 2, scale 2
    500, 5, 500, 1, 1,   // beyond reach
  ]) };
  trees.update(new THREE.Vector3(100, 5, 200), [tile], true);
  assert.deepEqual(trees.near.map((m) => m.count), [1, 0, 1, 0, 0]);
  assert.deepEqual(trees.near.map((m) => m.visible), [true, false, true, false, false]);
  const m0 = decompose(trees.near[0], 0);
  assert.deepEqual(m0.p.toArray(), [100, 5, 200]); // tile offset applied
  near(m0.s.x, 1); near(m0.s.z, 1);
  const m2 = decompose(trees.near[2], 0);
  assert.deepEqual(m2.p.toArray(), [110, 5, 210]);
  near(m2.s.x, 2); near(m2.s.z, 2);
  near(m2.s.y, 2 * (0.92 + ((5 * 0.37) % 1) * 0.16), 1e-5); // per-tree height jitter
});

test('update is sticky within 5 m, force overrides, leaving clears', () => {
  const { trees } = makeTrees();
  const tile = { x: 0, z: 0, S: 1000, trees: new Float32Array([0, 0, 0, 1, 0]) };
  trees.update(new THREE.Vector3(0, 0, 0), [tile], true);
  assert.equal(trees.near[0].count, 1);
  trees.update(new THREE.Vector3(3, 0, 0), []); // small move: no recompute
  assert.equal(trees.near[0].count, 1);
  trees.update(new THREE.Vector3(3, 0, 0), [], true); // forced: recomputes
  assert.equal(trees.near[0].count, 0);
  assert.equal(trees.near[0].visible, false);
  trees.update(new THREE.Vector3(10, 0, 0), [tile]); // past the 5 m stickiness
  assert.equal(trees.near[0].count, 1);
  trees.update(new THREE.Vector3(5000, 0, 5000), [tile]); // tile out of range entirely
  assert.equal(trees.near[0].count, 0);
});

test('update caps each kind at 420, nearest first', () => {
  const { trees } = makeTrees();
  const many = new Float32Array(500 * 5);
  for (let i = 0; i < 500; i++) many.set([i % 20, 0, (i / 20) | 0, 1, 0], i * 5);
  trees.update(new THREE.Vector3(0, 0, 0), [{ x: 0, z: 0, S: 1000, trees: many }], true);
  assert.equal(trees.near[0].count, 420);
  const placed = new Set();
  for (let j = 0; j < 420; j++) { const { p } = decompose(trees.near[0], j); placed.add(`${p.x},${p.z}`); }
  assert.ok(placed.has('0,0')); // closest tree kept
  assert.ok(!placed.has('19,24')); // farthest dropped
});

test('addTile splits distant trees into 16 blocks of crossed quads', () => {
  const { trees } = makeTrees();
  const group = new THREE.Group();
  trees.addTile(new Float32Array([
    10, 1, 10, 1, 0,      // block (0,0), kind 0
    20, 1, 900, 2, 4,     // block (0,3), kind 4, scale 2
    900, 2, 900, 0.5, 3,  // block (3,3), kind 3, scale 0.5
  ]), group, 1000);
  assert.equal(group.children.length, 3); // empty blocks skipped
  assert.deepEqual(group.children.map((m) => [...m.geometry.attributes.aK.array]), [[0], [4], [3]]);
  for (const m of group.children) {
    assert.equal(m.count, 1);
    assert.equal(m.material, trees.far);
    assert.equal(m.geometry.attributes.position.count, 8); // two crossed quads
    assert.equal(m.geometry.index.count, 12);
    assert.equal(m.receiveShadow, false);
  }
  const first = decompose(group.children[0], 0);
  assert.deepEqual(first.p.toArray(), [10, 1, 10]);
  near(first.s.y, 10 * 1.25); // height[kind] * 1.25 * scale
  near(first.s.x, 10 * 1.25 * 0.75);
  near(decompose(group.children[1], 0).s.y, 9 * 1.25 * 2);
  near(decompose(group.children[2], 0).s.y, 13 * 1.25 * 0.5);
  const empty = new THREE.Group();
  trees.addTile(new Float32Array(0), empty, 1000);
  assert.equal(empty.children.length, 0);
});

test('grass: blade geometry and instance budget from the count', () => {
  const scene = new THREE.Scene();
  const grass = new Grass(scene, { version: 1, height: () => 0 }, 8100);
  assert.equal(grass.per, 100); // floor(8100 / 81 cells)
  assert.equal(grass.mesh.geometry.instanceCount, 8100);
  assert.equal(grass.data.length, 8100 * 4);
  assert.equal(grass.mesh.geometry.attributes.position.count, 15); // 5 blades x 3 verts
  assert.equal(grass.mesh.geometry.index.count, 15);
  assert.equal(grass.mesh.frustumCulled, false);
  assert.equal(grass.mesh.receiveShadow, true);
  assert.ok(scene.children.includes(grass.mesh));
  assert.equal(new Grass(new THREE.Scene(), { version: 1, height: () => 0 }, 800).per, 9);
});

test('grass fills 14 cells per update, then is stable until the world changes', () => {
  const world = { version: 1, height: (x, z) => x + z };
  const grass = new Grass(new THREE.Scene(), world, 810);
  const at = new THREE.Vector3(0, 0, 0);
  grass.update(at);
  assert.equal(grass.keys.filter(Boolean).length, 14); // budget per frame
  for (let k = 0; k < 5; k++) grass.update(at);
  assert.equal(grass.keys.filter(Boolean).length, 81); // whole 9x9 patch
  const settled = Float32Array.from(grass.data);
  grass.update(at);
  assert.deepEqual([...grass.data], [...settled]); // nothing refilled
  for (let o = 0; o < grass.data.length; o += 4) {
    const [x, y, z, w] = grass.data.slice(o, o + 4);
    assert.ok(x >= -24 && x < 30 && z >= -24 && z < 30); // 9 cells of 6 m around origin
    near(y, x + z, 1e-4); // grounded by world.height
    assert.ok(w >= 0 && w < 1);
  }
  world.version = 2; // ground redrawn: cells refill under the same budget
  grass.update(at);
  assert.equal(grass.keys.filter((k) => k.endsWith(',2')).length, 14);
});

test('grass follows the player into negative cells', () => {
  const grass = new Grass(new THREE.Scene(), { version: 1, height: () => 7 }, 810);
  for (let k = 0; k < 6; k++) grass.update(new THREE.Vector3(-100, 0, -100));
  assert.equal(grass.keys.filter(Boolean).length, 81);
  assert.ok(grass.keys.every((k) => /^-\d+,-\d+,1$/.test(k)));
  for (let o = 0; o < grass.data.length; o += 4) {
    assert.ok(grass.data[o] < -70 && grass.data[o] > -130);
    assert.equal(grass.data[o + 1], 7);
  }
});
