// Tests for tools/models/build.py, which normally runs inside Blender: it
// builds one model, exports the .glb (plus a light LOD copy when the spec
// asks for one, joining flat pieces and decimating until it fits), then
// re-imports the exported file and checks it against specs.json (size,
// grounding, symmetry, triangles, file size, nodes, materials), writes the
// manifest entry and renders a four-view contact sheet. Stub bpy, kit,
// mathutils, bmesh and numpy modules record every call in a temp layout, so
// the checks, the LOD ladder and the picture step run under plain python3.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const repo = new URL('..', import.meta.url).pathname;
const buildPy = fs.readFileSync(path.join(repo, 'tools/models/build.py'), 'utf8');

const logFn = String.raw`
import json, os
def _log(*a):
    with open(os.environ['STUB_LOG'], 'a') as f: f.write(json.dumps(a) + '\n')
def _scen():
    return json.load(open(os.environ['STUB_SCENARIO']))
`;

const stubs = {
  'mathutils.py': logFn + String.raw`
import math
class _Quat:
    def to_euler(self): return (0.0, 0.0, 0.0)
class Vector(list):
    def __init__(self, v=(0, 0, 0)): super().__init__(float(x) for x in v)
    @property
    def x(self): return self[0]
    @x.setter
    def x(self, v): self[0] = v
    @property
    def y(self): return self[1]
    @y.setter
    def y(self, v): self[1] = v
    @property
    def z(self): return self[2]
    @z.setter
    def z(self, v): self[2] = v
    @property
    def length(self): return math.sqrt(sum(c * c for c in self))
    def normalized(self):
        n = self.length or 1.0
        return Vector([c / n for c in self])
    def __add__(self, o): return Vector([a + b for a, b in zip(self, o)])
    def __sub__(self, o): return Vector([a - b for a, b in zip(self, o)])
    def __mul__(self, s): return Vector([c * s for c in self])
    __rmul__ = __mul__
    def to_track_quat(self, *a): return _Quat()
`,
  'kit.py': logFn + String.raw`
LOD = False
class _Mesh:
    def __init__(self, tris): self.loop_triangles = [0] * tris
    def calc_loop_triangles(self): pass
    def copy(self):
        m = _Mesh(0); m.loop_triangles = list(self.loop_triangles); return m
class _Mod:
    def __init__(self): self.ratio = None
class _Mods:
    def __init__(self, o): self.o = o
    def new(self, name, kind):
        self.o.mod = _Mod(); _log('modifier_new', self.o.name, name, kind); return self.o.mod
class _Obj:
    def __init__(self, name, tris):
        self.name = name; self.data = _Mesh(tris); self.modifiers = _Mods(self); self.mod = None
class Model:
    def __init__(self): _log('kit_model', LOD)
    def finish(self):
        return [_Obj(o['name'], o['tris']) for o in _scen().get('finish', [{'name': 'body', 'tris': 100}])]
`,
  'bmesh.py': logFn + String.raw`
class _Face:
    def __init__(self, nz, cz):
        self.normal = type('N', (), {'z': nz})(); self._cz = cz
    def calc_center_median(self): return type('C', (), {'z': self._cz})()
class _BM:
    def __init__(self):
        self.verts = [0, 1, 2]; self.edges = [0, 1]
        self.faces = [_Face(f[0], f[1]) for f in _scen().get('bm_faces', [[-1.0, 0.2], [-1.0, 0.9], [0.0, 0.2]])]
    def from_mesh(self, m): _log('bm_from_mesh', len(m.loop_triangles))
    def to_mesh(self, m):
        seq = _scen().get('dissolve_tris', [])
        n = seq.pop(0) if seq else len(m.loop_triangles)
        import json as _j
        s = _scen(); s['dissolve_tris'] = seq
        _j.dump(s, open(__import__('os').environ['STUB_SCENARIO'], 'w'))
        m.loop_triangles = [0] * n; _log('bm_to_mesh', n)
    def free(self): _log('bm_free')
def new(): return _BM()
class ops:
    @staticmethod
    def remove_doubles(bm, verts, dist): _log('remove_doubles', dist)
    @staticmethod
    def delete(bm, geom, context): _log('bm_delete', len(geom), context)
    @staticmethod
    def dissolve_limit(bm, angle_limit, verts, edges, delimit):
        _log('dissolve', round(angle_limit, 6), sorted(delimit))
    @staticmethod
    def triangulate(bm, faces): _log('triangulate', len(faces))
`,
  'numpy.py': String.raw`
float32 = 'float32'
class _Arr:
    def __init__(self, shape=None): self.shape = shape
    def reshape(self, *shape): return _Arr(shape)
    def ravel(self): return []
def array(x, dtype=None): return _Arr()
def concatenate(parts, axis=0): return _Arr()
`,
  'bpy.py': logFn + String.raw`
import os
from mathutils import Vector
class _Input:
    def __init__(self): self.default_value = None
class _Node:
    def __init__(self): self.inputs = {'Base Color': _Input(), 0: _Input(), 1: _Input()}
class _Tree:
    def __init__(self): self.nodes = {'Principled BSDF': _Node(), 'Background': _Node()}
class _Mat:
    def __init__(self, name):
        self.name = name; self.use_nodes = False; self.node_tree = _Tree()
class _Vert:
    def __init__(self, co): self.co = tuple(co)
class _Identity:
    def __matmul__(self, co): return Vector(co)
class _Mesh:
    def __init__(self, name=''):
        self.name = name; self.materials = []; self.vertices = []; self.loop_triangles = []; self._tris = 0
    def from_pydata(self, verts, edges, faces): _log('from_pydata', len(verts), faces)
    def calc_loop_triangles(self): self.loop_triangles = [0] * self._tris
class _Data:
    def __init__(self, kind): self.kind = kind; self.energy = 0; self.angle = 0; self.lens = 0; self.clip_end = 0
class _Obj:
    def __init__(self, name, data):
        self.name = name; self.data = data; self.type = 'MESH'
        self.matrix_world = _Identity(); self.rotation_euler = None
        self.location = Vector(); self.hide_render = False
class _Coll:
    class objects:
        @staticmethod
        def link(o): _log('link', o.name)
class _Render:
    def __init__(self): self.engine = ''; self.resolution_x = 0; self.resolution_y = 0; self.filepath = ''
class _Scene:
    def __init__(self):
        self.collection = _Coll(); self.world = None; self.camera = None
        self.render = _Render()
        self.eevee = type('E', (), {'taa_render_samples': 0})()
        self.view_settings = type('V', (), {'view_transform': ''})()
class _ViewLayer:
    def __init__(self): self.objects = type('O', (), {'active': None})()
    def update(self): _log('view_layer_update')
class _Context:
    def __init__(self): self.scene = _Scene(); self.view_layer = _ViewLayer()
context = _Context()
class _Objects(list):
    def new(self, name, data): return _Obj(name, data)
class _Images:
    def load(self, path):
        _log('image_load', os.path.basename(path))
        return type('I', (), {'pixels': [0.0] * 16})()
    def new(self, name, w, h):
        _log('image_new', name, w, h)
        img = type('I', (), {'pixels': None, 'filepath_raw': '', 'file_format': ''})()
        def save():
            _log('image_save', os.path.basename(img.filepath_raw), img.file_format)
            open(img.filepath_raw, 'wb').write(b'png')
        img.save = save
        return img
class _DataNS:
    def __init__(self):
        self.objects = _Objects(); self.images = _Images()
    class meshes:
        @staticmethod
        def new(name): return _Mesh(name)
    class materials:
        @staticmethod
        def new(name): return _Mat(name)
    class lights:
        @staticmethod
        def new(name, kind): return _Data(kind)
    class cameras:
        @staticmethod
        def new(name): return _Data('CAMERA')
    class worlds:
        @staticmethod
        def new(name):
            w = _Data('WORLD'); w.use_nodes = False; w.node_tree = _Tree(); return w
data = _DataNS()
def _imported(spec):
    o = _Obj(spec['name'], _Mesh(spec['name']))
    o.type = spec.get('type', 'MESH')
    o.data.vertices = [_Vert(v) for v in spec['vertices']]
    o.data.materials = [_Mat(m) if m else None for m in spec.get('materials', [])]
    o.data._tris = spec.get('tris', 0)
    return o
class ops:
    class wm:
        @staticmethod
        def read_factory_settings(use_empty): _log('factory_settings', use_empty)
    class export_scene:
        @staticmethod
        def gltf(filepath, export_format, export_yup, export_apply):
            _log('export', os.path.basename(filepath), export_format, export_yup, export_apply)
            open(filepath, 'wb').write(b'x' * _scen().get('glb_bytes', 1024))
    class import_scene:
        @staticmethod
        def gltf(filepath):
            _log('import', os.path.basename(filepath))
            key = 'imported_lod' if filepath.endswith('_lod.glb') else 'imported'
            for spec in _scen().get(key, []): data.objects.append(_imported(spec))
    class object:
        @staticmethod
        def modifier_apply(modifier):
            o = context.view_layer.objects.active
            _log('modifier_apply', o.name, modifier, o.mod.ratio if o.mod else None)
            o.data.loop_triangles = [0] * _scen().get('decimate_tris', 0)
    class render:
        @staticmethod
        def render(write_still):
            cam = context.scene.camera
            _log('render', os.path.basename(context.scene.render.filepath),
                 [round(c, 4) for c in cam.location], context.scene.render.engine,
                 context.scene.render.resolution_x, context.scene.render.resolution_y)
            open(context.scene.render.filepath, 'wb').write(b'png')
`,
};

function run({ spec, scenario = {}, args = [] }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'model-build-'));
  const here = path.join(dir, 'tools/models');
  fs.mkdirSync(path.join(here, 'models'), { recursive: true });
  fs.mkdirSync(path.join(here, 'glb'));
  fs.mkdirSync(path.join(here, 'pics'));
  fs.writeFileSync(path.join(here, 'build.py'), buildPy);
  for (const [name, src] of Object.entries(stubs)) fs.writeFileSync(path.join(here, name), src);
  fs.writeFileSync(path.join(here, 'specs.json'), JSON.stringify({ thing: spec }));
  fs.writeFileSync(path.join(here, 'models/thing.py'), 'def build(m):\n    pass\n');
  const scenPath = path.join(dir, 'scenario.json');
  fs.writeFileSync(scenPath, JSON.stringify(scenario));
  const logPath = path.join(dir, 'log.jsonl');
  fs.writeFileSync(logPath, '');
  const r = spawnSync('python3', [path.join(here, 'build.py'), '--', 'thing', ...args], {
    encoding: 'utf8',
    env: { ...process.env, STUB_LOG: logPath, STUB_SCENARIO: scenPath },
  });
  const log = fs.readFileSync(logPath, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const entryPath = path.join(here, 'glb/thing.json');
  return {
    status: r.status, out: r.stdout, err: r.stderr, log,
    entry: fs.existsSync(entryPath) ? JSON.parse(fs.readFileSync(entryPath, 'utf8')) : null,
    pics: fs.readdirSync(path.join(here, 'pics')).sort(),
    calls: (name) => log.filter((l) => l[0] === name),
  };
}

// A 2 m wide, 4 m long, 1.5 m tall vehicle centred on x, grounded at z = 0.
const carSpec = {
  kind: 'vehicle', size: { length: 4, width: 2, height: 1.5 }, max_tris: 1000,
  nodes: ['body', 'wheel_fl'], only: ['paint', 'glass'], max_mats: 2, mats: ['paint'],
};
const carScene = {
  imported: [
    { name: 'body', vertices: [[-1, -2, 0], [1, 2, 1.5]], materials: ['paint', 'glass', null], tris: 600 },
    { name: 'wheel_fl', vertices: [[-0.9, 1.2, 0], [-0.7, 1.6, 0.6]], materials: ['paint'], tris: 100 },
    { name: 'sun', type: 'LIGHT', vertices: [[100, 100, 100]], tris: 9999 },
  ],
};

test('a model that fits passes, writes its manifest entry and renders the sheet', () => {
  const r = run({ spec: carSpec, scenario: carScene });
  assert.equal(r.status, 0, r.out + r.err);
  assert.match(r.out, /RESULT PASS thing/);
  assert.ok(!r.out.includes('FAIL'));
  assert.deepEqual(r.entry, {
    name: 'thing', file: 'thing.glb', kind: 'vehicle',
    size: [2, 1.5, 4], triangles: 700, nodes: ['body', 'wheel_fl'],
  });
  assert.deepEqual(r.calls('export'), [['export', 'thing.glb', 'GLB', true, true]]);
  assert.deepEqual(r.calls('kit_model'), [['kit_model', false]]);
  assert.equal(r.calls('render').length, 4);
  assert.deepEqual(r.pics, ['thing.png']);
  assert.deepEqual(r.calls('image_save'), [['image_save', 'thing.png', 'PNG']]);
});

test('every failed check is reported and the run exits 4, entry still written', () => {
  const spec = { ...carSpec, nodes: ['body', 'missing'], mats: ['paint', 'red'] };
  const scenario = {
    glb_bytes: 600 * 1024,
    imported: [
      // 6 m long, shifted right of centre, floating 10 cm up, too many
      // triangles, an unlisted third material.
      { name: 'body', vertices: [[0, -3, 0.1], [2, 3, 1.6]], materials: ['paint', 'glass', 'chrome'], tris: 1500 },
    ],
  };
  const r = run({ spec, scenario });
  assert.equal(r.status, 4, r.out + r.err);
  const fails = r.out.split('\n').filter((l) => l.startsWith('FAIL'));
  assert.equal(fails.length, 9, r.out);
  assert.match(r.out, /RESULT FAIL \(9 problems\) thing/);
  assert.ok(r.entry, 'manifest entry is written even when checks fail');
  assert.equal(r.entry.triangles, 1500);
});

test('one_sided models skip the symmetry check; max_kb overrides the 500 KB cap', () => {
  const spec = { ...carSpec, one_sided: true, max_kb: 700 };
  const scenario = {
    glb_bytes: 600 * 1024,
    imported: [
      { name: 'body', vertices: [[0, -2, 0], [2, 2, 1.5]], materials: ['paint', 'glass'], tris: 600 },
      { name: 'wheel_fl', vertices: [[0.1, 1.2, 0], [0.3, 1.6, 0.6]], materials: ['paint'], tris: 100 },
    ],
  };
  const r = run({ spec, scenario });
  assert.equal(r.status, 0, r.out + r.err);
  assert.match(r.out, /ok   600 KB, at most 700/);
});

test('a light copy already under budget is exported without joining', () => {
  const r = run({
    spec: { ...carSpec, lod: 500 },
    scenario: { ...carScene, finish: [{ name: 'body', tris: 300 }, { name: 'wheel_fl', tris: 50 }] },
  });
  assert.equal(r.status, 0, r.out + r.err);
  assert.deepEqual(r.calls('kit_model'), [['kit_model', false], ['kit_model', true]]);
  assert.deepEqual(r.calls('export').map((c) => c[1]), ['thing.glb', 'thing_lod.glb']);
  assert.equal(r.calls('dissolve').length, 0);
  assert.equal(r.entry.lod, 'thing_lod.glb');
  assert.equal(r.entry.lod_triangles, 350);
  assert.match(r.out, /ok   light copy 350 triangles, at most 500/);
});

test('an over-budget light copy joins flat pieces until it fits, underside dropped', () => {
  const r = run({
    spec: { ...carSpec, lod: 500 },
    scenario: {
      ...carScene,
      finish: [{ name: 'body', tris: 900 }, { name: 'wheel_fl', tris: 100 }],
      dissolve_tris: [700, 380],
    },
  });
  assert.equal(r.status, 0, r.out + r.err);
  // 3 degrees leaves 800 total, 6 degrees leaves 480 (under 97% of 500): stop.
  assert.deepEqual(r.calls('dissolve').map((c) => Math.round(c[1] * 180 / Math.PI)), [3, 6]);
  assert.deepEqual(r.calls('dissolve').map((c) => c[2]), [['MATERIAL'], ['MATERIAL']]);
  // Only the face pointing down below z = 0.5 is deleted, each round.
  assert.deepEqual(r.calls('bm_delete'), [['bm_delete', 1, 'FACES'], ['bm_delete', 1, 'FACES']]);
  assert.equal(r.calls('modifier_apply').length, 0);
  assert.match(r.out, /light copy: joined up to 6 degrees, 480 triangles/);
  assert.equal(r.entry.lod_triangles, 480);
});

test('joining that never fits falls back to decimate, ratio from the budget', () => {
  const r = run({
    spec: { ...carSpec, lod: 500 },
    scenario: {
      ...carScene,
      finish: [{ name: 'body', tris: 900 }, { name: 'wheel_fl', tris: 100 }],
      dissolve_tris: Array(10).fill(900),
      decimate_tris: 460,
    },
  });
  assert.equal(r.calls('dissolve').length, 10);
  const apply = r.calls('modifier_apply');
  assert.equal(apply.length, 1);
  assert.equal(apply[0][1], 'body');
  // (500 * .95 - 100 wheels) / 900 body triangles.
  assert.ok(Math.abs(apply[0][3] - 375 / 900) < 1e-9, String(apply[0][3]));
  // 460 + 100 wheels is still over the 500 budget: that one check fails.
  assert.equal(r.status, 4, r.out + r.err);
  assert.match(r.out, /FAIL light copy 560 triangles, at most 500/);
  assert.match(r.out, /RESULT FAIL \(1 problems\) thing/);
});

test('the decimate ratio never drops below 0.05', () => {
  const r = run({
    spec: { ...carSpec, lod: 100 },
    scenario: {
      ...carScene,
      finish: [{ name: 'body', tris: 900 }, { name: 'wheel_fl', tris: 100 }],
      dissolve_tris: Array(10).fill(900),
      decimate_tris: 45,
    },
  });
  assert.equal(r.calls('modifier_apply')[0][3], 0.05);
});

test('--lod photographs the light copy instead of the full model', () => {
  const r = run({
    spec: { ...carSpec, lod: 500 },
    scenario: {
      ...carScene,
      finish: [{ name: 'body', tris: 300 }, { name: 'wheel_fl', tris: 50 }],
      imported_lod: [{ name: 'body', vertices: [[-1, -2, 0], [1, 2, 1.5]], tris: 300 }],
    },
    args: ['--lod'],
  });
  assert.equal(r.status, 0, r.out + r.err);
  assert.deepEqual(r.calls('import').map((c) => c[1]), ['thing.glb', 'thing_lod.glb']);
  assert.deepEqual(r.pics, ['thing_lod.png']);
});

test('people are photographed close up for the face and front views', () => {
  const spec = {
    kind: 'person', size: { length: 0.4, width: 0.6, height: 1.8 }, max_tris: 5000,
    nodes: ['body'], only: ['skin'], mats: ['skin'],
  };
  const scenario = {
    imported: [{ name: 'body', vertices: [[-0.3, -0.2, 0], [0.3, 0.2, 1.8]], materials: ['skin'], tris: 2000 }],
  };
  const r = run({ spec, scenario });
  assert.equal(r.status, 0, r.out + r.err);
  const cams = r.calls('render').map((c) => c[2]);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  assert.ok(Math.abs(dist(cams[0], [0, 0, 1.64]) - 0.95) < 0.01, JSON.stringify(cams[0]));
  assert.ok(Math.abs(dist(cams[3], [0, 0, 0.9]) - 4.6) < 0.01, JSON.stringify(cams[3]));
});
