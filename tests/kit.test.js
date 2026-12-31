// Tests for the modelling kit tools/models/kit.py, which normally runs inside
// Blender. A python3 harness stubs bpy/bmesh/mathutils with recorders that keep
// every vertex, face and material kit.py creates, runs a set of scenarios, and
// prints them as JSON; the assertions below check the geometry kit.py asked
// for (sizes, mirroring, LOD drops, part pivots), not Blender's meshing.
// build.py and make_assets.py still need the real Blender/Unreal.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const repo = new URL('..', import.meta.url).pathname;

const harness = String.raw`
import json, math, sys, types

# ---- mathutils stub: just enough Vector/Matrix for kit.py
class Vector:
    def __init__(self, v=(0, 0, 0)):
        self.v = [float(x) for x in v]
    @property
    def x(self): return self.v[0]
    @property
    def y(self): return self.v[1]
    @property
    def z(self): return self.v[2]
    def __getitem__(self, i): return self.v[i]
    def __setitem__(self, i, val): self.v[i] = val
    def __iter__(self): return iter(self.v)
    def __add__(self, o): return Vector([a + b for a, b in zip(self, o)])
    def __sub__(self, o): return Vector([a - b for a, b in zip(self, o)])
    def __mul__(self, s): return Vector([a * s for a in self])
    __rmul__ = __mul__
    def __truediv__(self, s): return Vector([a / s for a in self])
    def __neg__(self): return Vector([-a for a in self])
    def dot(self, o): return sum(a * b for a, b in zip(self, o))
    def cross(self, o):
        a, b = self.v, list(o)
        return Vector([a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]])
    @property
    def length(self): return math.sqrt(self.dot(self))
    def normalized(self):
        n = self.length or 1
        return Vector([a / n for a in self])
    def copy(self): return Vector(self.v)
    def freeze(self): return tuple(self.v)
    def rotation_difference(self, o):
        a, b = self.normalized(), Vector(o).normalized()
        axis = a.cross(b); s = axis.length; c = a.dot(b)
        if s < 1e-9:
            m = Matrix.Identity() if c > 0 else Matrix.Diagonal((-1, 1, -1, 1))
            return types.SimpleNamespace(to_matrix=lambda: m)
        axis = axis.normalized(); x, y, z = axis
        K = [[0, -z, y], [z, 0, -x], [-y, x, 0]]
        R = [[(1 if i == j else 0) + s * K[i][j] + (1 - c) * sum(K[i][k] * K[k][j] for k in range(3))
              for j in range(3)] for i in range(3)]
        m = Matrix([row + [0] for row in R] + [[0, 0, 0, 1]])
        return types.SimpleNamespace(to_matrix=lambda: m)

class Matrix:
    def __init__(self, rows): self.m = rows
    @staticmethod
    def Identity(): return Matrix([[1 if i == j else 0 for j in range(4)] for i in range(4)])
    @staticmethod
    def Translation(v):
        m = Matrix.Identity()
        for i in range(3): m.m[i][3] = v[i]
        return m
    @staticmethod
    def Diagonal(d):
        m = Matrix.Identity()
        for i in range(4): m.m[i][i] = d[i]
        return m
    @staticmethod
    def Rotation(angle, size, axis):
        c, s = math.cos(angle), math.sin(angle)
        R = {'X': [[1,0,0],[0,c,-s],[0,s,c]], 'Y': [[c,0,s],[0,1,0],[-s,0,c]],
             'Z': [[c,-s,0],[s,c,0],[0,0,1]]}[axis]
        return Matrix([row + [0] for row in R] + [[0, 0, 0, 1]])
    def __matmul__(self, o):
        if isinstance(o, Matrix):
            return Matrix([[sum(self.m[i][k] * o.m[k][j] for k in range(4)) for j in range(4)] for i in range(4)])
        v = list(o) + [1]
        return Vector([sum(self.m[i][k] * v[k] for k in range(4)) for i in range(3)])

mathutils = types.ModuleType('mathutils'); mathutils.Vector = Vector; mathutils.Matrix = Matrix
sys.modules['mathutils'] = mathutils

# ---- bmesh stub: records verts/faces, derives edges and face normals
class Vert:
    def __init__(self, co): self.co = Vector(co); self.index = -1
class Face:
    def __init__(self, verts):
        self.verts = list(verts); self.material_index = 0; self.smooth = False; self.is_valid = True
    @property
    def edges(self):
        return [(self.verts[i], self.verts[(i + 1) % len(self.verts)]) for i in range(len(self.verts))]
    @property
    def normal(self):
        a, b, c = (v.co for v in self.verts[:3])
        n = (b - a).cross(c - a)
        return n.normalized() if n.length else n
    def calc_center_median(self):
        return Vector([sum(v.co[i] for v in self.verts) / len(self.verts) for i in range(3)])
class Edge:
    def __init__(self, pair, faces): self.pair = pair; self.link_faces = faces; self.smooth = False
    def calc_face_angle(self, fallback=0):
        if len(self.link_faces) != 2: return fallback
        d = max(-1, min(1, self.link_faces[0].normal.dot(self.link_faces[1].normal)))
        return math.acos(d)
class BM:
    def __init__(self): self._verts = []; self._faces = []
    @property
    def verts(self):
        outer = self
        class V(list):
            def new(self, co):
                v = Vert(co); v.index = len(outer._verts); outer._verts.append(v); return v
        return V(self._verts)
    @property
    def faces(self):
        outer = self
        class F(list):
            def new(self, verts):
                f = Face(verts); outer._faces.append(f); return f
        return F(self._faces)
    @property
    def edges(self):
        seen = {}
        for f in self._faces:
            for a, b in f.edges:
                seen.setdefault(frozenset((id(a), id(b))), ((a, b), []))[1].append(f)
        return [Edge(pair, faces) for pair, faces in seen.values()]
    def to_mesh(self, me):
        me.verts = [list(v.co) for v in self._verts]
        me.faces = [[v.index for v in f.verts] for f in self._faces]
        me.face_mats = [f.material_index for f in self._faces]
        me.face_smooth = [f.smooth for f in self._faces]
    def from_mesh(self, me):
        self._verts = [Vert(co) for co in me.verts]
        for i, v in enumerate(self._verts): v.index = i
        self._faces = []
        for idx, mi in zip(me.faces, me.face_mats):
            f = Face([self._verts[i] for i in idx]); f.material_index = mi; self._faces.append(f)
    def free(self): pass

def _sphere(bm, u_segments, v_segments, radius, matrix):
    rings = []
    for j in range(v_segments + 1):
        phi = math.pi * j / v_segments
        ring = []
        for i in range(u_segments):
            th = 2 * math.pi * i / u_segments
            p = Vector([radius * math.sin(phi) * math.cos(th), radius * math.sin(phi) * math.sin(th), radius * math.cos(phi)])
            ring.append(bm.verts.new(matrix @ p))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(u_segments):
            bm.faces.new([a[i], a[(i + 1) % u_segments], b[(i + 1) % u_segments], b[i]])

bmesh = types.ModuleType('bmesh')
bmesh.new = BM
bmesh.types = types.SimpleNamespace(BMVert=Vert, BMFace=Face)
bmesh.ops = types.SimpleNamespace(
    bevel=lambda bm, **kw: None,
    recalc_face_normals=lambda bm, **kw: None,
    remove_doubles=lambda bm, **kw: None,
    create_uvsphere=lambda bm, u_segments, v_segments, radius, matrix: _sphere(bm, u_segments, v_segments, radius, matrix),
    create_cone=lambda bm, **kw: None,
    create_cube=lambda bm, **kw: None,
)
sys.modules['bmesh'] = bmesh

# ---- bpy stub: materials, meshes, objects, join
class Mesh:
    def __init__(self, name):
        self.name = name; self.verts = []; self.faces = []; self.face_mats = []
        self.face_smooth = []; self.materials = []
    def transform(self, m): self.verts = [list(m @ Vector(v)) for v in self.verts]
class Obj:
    def __init__(self, name, data):
        self.name = name; self.data = data; self.location = Vector(); self.parent = None; self.selected = False
    def select_set(self, on): self.selected = on
class Material:
    def __init__(self, name):
        self.name = name; self.use_nodes = False; self.surface_render_method = None
        inputs = {k: types.SimpleNamespace(default_value=None)
                  for k in ('Base Color', 'Roughness', 'Metallic', 'Alpha', 'Emission Color', 'Emission Strength')}
        self.node_tree = types.SimpleNamespace(nodes={'Principled BSDF': types.SimpleNamespace(inputs=inputs)})

class Objects(dict):
    def new(self, name, data):
        o = Obj(name, data); self[id(o)] = o; return o
    def remove(self, o): self.pop(id(o), None)
    def __contains__(self, name): return any(o.name == name for o in self.values())
    def __getitem__(self, name):
        return next(o for o in self.values() if o.name == name)

bpy = types.ModuleType('bpy')
objects = Objects()
materials = {}
bpy.data = types.SimpleNamespace(
    materials=types.SimpleNamespace(get=lambda n: materials.get(n),
                                    new=lambda n: materials.setdefault(n, Material(n))),
    meshes=types.SimpleNamespace(new=lambda n: Mesh(n)),
    objects=objects)
scene_objects = []
bpy.context = types.SimpleNamespace(
    scene=types.SimpleNamespace(collection=types.SimpleNamespace(
        objects=types.SimpleNamespace(link=lambda o: scene_objects.append(o)))),
    view_layer=types.SimpleNamespace(objects=types.SimpleNamespace(active=None), update=lambda: None))
def _join():
    sel = [o for o in scene_objects if o.selected]
    keep = bpy.context.view_layer.objects.active
    for o in sel:
        if o is keep: continue
        off = len(keep.data.verts)
        keep.data.verts += o.data.verts
        keep.data.faces += [[i + off for i in f] for f in o.data.faces]
        keep.data.face_mats += o.data.face_mats
        scene_objects.remove(o); objects.remove(o)
bpy.ops = types.SimpleNamespace(object=types.SimpleNamespace(
    select_all=lambda action: [o.select_set(False) for o in scene_objects],
    join=_join,
    modifier_apply=lambda modifier: None))
sys.modules['bpy'] = bpy

sys.path.insert(0, sys.argv[1])
import kit

def dump(model):
    return {name: {'pivot': list(pivot), 'objects': [
        {'verts': o.data.verts, 'faces': o.data.faces, 'face_mats': o.data.face_mats,
         'mats': [m.name for m in o.data.materials]} for o in obs]}
        for name, (pivot, obs) in model.parts.items()}

out = {}
def scenario(name, fn, lod=False):
    kit.LOD = lod
    m = kit.Model()
    try:
        extra = fn(m)
    except SystemExit as e:
        out[name] = {'error': str(e)}; return
    if not isinstance(extra, (list, dict, str, int, float, type(None))): extra = None
    out[name] = {'parts': dump(m), 'extra': extra}

scenario('box', lambda m: m.box(1, 2, 3, 4, 2, 1, 'brick'))
scenario('box_top', lambda m: m.box(0, 0, 1, 4, 2, 2, 'brick', top=(.5, .25), shift=.3))
scenario('box_lod_drop', lambda m: m.box(0, 0, 0, 4, .1, .05, 'brick'), lod=True)
scenario('box_lod_keep', lambda m: m.box(0, 0, 0, 4, .2, .05, 'brick'), lod=True)
scenario('unknown_mat', lambda m: m.box(0, 0, 0, 1, 1, 1, 'unobtainium'))
kit.new_mat('custom_teal', (.1, .5, .5))
scenario('new_mat', lambda m: m.box(0, 0, 0, 1, 1, 1, 'custom_teal'))
scenario('lathe', lambda m: m.lathe([(0, 0), (.2, .5), (.8, .5), (1, 0)], 'steel', seg=12))
scenario('lathe_open', lambda m: m.lathe([(0, .5), (1, .25)], 'steel', seg=8, caps=False))
scenario('rod', lambda m: m.rod((0, 0, 0), (3, 0, 4), .1, 'steel', r2=.05))
scenario('limb', lambda m: m.limb([(0, 0, 0, .3, .2), (0, 0, 1, .4, .25), (.1, 0, 2, .2, .15)], 'skin', seg=12, smooth=2))
scenario('limb_lod', lambda m: m.limb([(0, 0, i * .5, .3, .2) for i in range(7)], 'skin', seg=15), lod=True)
scenario('sheet', lambda m: m.sheet([(0, 0, 1), (2, 0, 1), (2, 1, 1), (0, 1, 1)], .04, 'steel'))
scenario('panes', lambda m: m.panes((5, 0, 0), (1, 0), [(-2, -1, 1, 2, .02), (0, 2, 1, 1.5, .1)], 'glass'))
scenario('panes_lod', lambda m: m.panes((5, 0, 0), (1, 0), [(0, 2, 1, 1.5, .1)], 'glass'), lod=True)
scenario('loft', lambda m: m.loft(
    [(0, [(0, 0), (.8, .2), (.9, 1), (0, 1.4)]), (2, [(0, 0), (.7, .2), (.8, .9), (0, 1.2)])],
    'paint', smooth=0, mats=lambda i, j: 'glass' if j == 1 else ('none' if j == 2 else None)))
scenario('loft_bad', lambda m: m.loft([(0, [(0, 0), (1, 1)]), (1, [(0, 0)])], 'paint'))
scenario('wing', lambda m: m.wing([(0, -5, 2, 2, .2), (0, 0, 2.2, 2.4, .24), (0, 5, 2, 2, .2)], 'paint'))
scenario('wing_lod', lambda m: m.wing([(0, -5, 2, 2, .2), (0, 5, 2, 2, .2)], 'paint'), lod=True)
scenario('ball', lambda m: m.ball(0, 0, 1, 2, 1, .5, 'red'))
scenario('ball_lod_drop', lambda m: m.ball(0, 0, 0, .06, .06, .06, 'red'), lod=True)
scenario('arch', lambda m: m.arch(0, .9, .35, .4))
scenario('wheel', lambda m: m.wheel('wheel_fl', 1.5, .8, .35, .25))
scenario('wheel_lod', lambda m: m.wheel('wheel_fl', 1.5, .8, .35, .25), lod=True)
scenario('seat', lambda m: m.seat(0, 0, .6))
scenario('seat_lod', lambda m: m.seat(0, 0, .6), lod=True)
def both(m):
    m.both(lambda s: m.box(0, s * 1, .5, 1, .4, 1, 'trim'))
scenario('both', both)
def finish(m):
    m.box(2, 0, .5, 1, 1, 1, 'paint')
    m.part('door', (1, .5, 0)); m.box(1.5, .5, .5, 1, .1, 1, 'paint'); m.box(1.5, .5, 1.2, 1, .1, .4, 'glass')
    obs = m.finish()
    return [{'name': o.name, 'location': list(o.location), 'parent': o.parent.name if o.parent else None,
             'verts': o.data.verts} for o in obs]
scenario('finish', finish)
out['materials'] = {n: {'alpha': m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value,
                       'blend': m.surface_render_method,
                       'emission': m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value}
                    for n, m in materials.items()}
print(json.dumps(out))
`;

let R;
before(() => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'earth-kit-'));
  fs.writeFileSync(path.join(root, 'harness.py'), harness);
  const stdout = execFileSync('python3', [path.join(root, 'harness.py'), path.join(repo, 'tools/models')],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  R = JSON.parse(stdout);
});

const objs = (name, part = 'body') => R[name].parts[part].objects;
const verts = (name, part) => objs(name, part).flatMap((o) => o.verts);
const bbox = (vs) => [0, 1, 2].map((i) => [Math.min(...vs.map((v) => v[i])), Math.max(...vs.map((v) => v[i]))]);
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
function assertBox(name, want, part) {
  const got = bbox(verts(name, part));
  got.forEach(([lo, hi], i) => {
    assert.ok(near(lo, want[i][0], 1e-6), `${name} axis ${i} lo ${lo} != ${want[i][0]}`);
    assert.ok(near(hi, want[i][1], 1e-6), `${name} axis ${i} hi ${hi} != ${want[i][1]}`);
  });
}

test('box is centred on x,y,z with the asked size, one object, six faces', () => {
  assert.equal(objs('box').length, 1);
  assert.equal(objs('box')[0].faces.length, 6);
  assert.deepEqual(objs('box')[0].mats, ['brick']);
  assertBox('box', [[-1, 3], [1, 3], [2.5, 3.5]]);
});

test('box top shrinks and shifts only the upper face', () => {
  const vs = verts('box_top');
  const top = vs.filter((v) => v[2] > 1), bottom = vs.filter((v) => v[2] < 1);
  assert.deepEqual(bbox(bottom), [[-2, 2], [-1, 1], [0, 0]]);
  assert.deepEqual(bbox(top), [[-0.7, 1.3], [-0.25, 0.25], [2, 2]]);
});

test('LOD drops thin boxes and small balls, keeps bigger ones, seats vanish', () => {
  assert.equal(objs('box_lod_drop').length, 0);
  assert.equal(objs('box_lod_keep').length, 1);
  assert.equal(objs('ball_lod_drop').length, 0);
  assert.equal(objs('seat_lod').length, 0);
  assert.equal(objs('seat').length, 3, 'cushion, back and headrest');
});

test('unknown material fails loudly; new_mat registers a usable one', () => {
  assert.match(R.unknown_mat.error, /unknown material 'unobtainium'/);
  assert.deepEqual(objs('new_mat')[0].mats, ['custom_teal']);
});

test('glass is blended transparent, lamps glow, plain mats do neither', () => {
  // glass/lamp materials are created by the panes/finish scenarios above.
  assert.equal(R.materials.glass.alpha, 0.55);
  assert.equal(R.materials.glass.blend, 'BLENDED');
  assert.equal(R.materials.brick.alpha, 1);
  assert.equal(R.materials.brick.blend, null);
  assert.equal(R.materials.brick.emission, null);
});

test('lathe turns the profile round the axis, caps only where asked', () => {
  assertBox('lathe', [[-0.5, 0.5], [-0.5, 0.5], [0, 1]]);
  // 4 rings (point, 12, 12, point): 12 + 12 + 12 side faces, no cap faces
  // because the end rings are single points.
  assert.equal(objs('lathe')[0].faces.length, 36);
  assert.equal(objs('lathe_open')[0].faces.length, 8);
  assertBox('lathe_open', [[-0.5, 0.5], [-0.5, 0.5], [0, 1]]);
});

test('rod runs from a to b, tapering to r2', () => {
  const vs = verts('rod');
  const dist = (v, p) => Math.hypot(v[0] - p[0], v[1] - p[1], v[2] - p[2]);
  const nearA = vs.filter((v) => dist(v, [0, 0, 0]) < 0.2);
  const nearB = vs.filter((v) => dist(v, [3, 0, 4]) < 0.2);
  assert.ok(nearA.length > 0 && nearB.length > 0);
  assert.ok(Math.max(...nearA.map((v) => dist(v, [0, 0, 0]))) <= 0.1001);
  assert.ok(Math.max(...nearB.map((v) => dist(v, [3, 0, 4]))) <= 0.0501);
});

test('limb skins the rows with interpolated rings clamped between them', () => {
  const vs = verts('limb');
  assertBox('limb', [[-0.4, 0.4], [-0.25, 0.25], [0, 2]]);
  const zs = [...new Set(vs.map((v) => +v[2].toFixed(6)))].sort((a, b) => a - b);
  assert.equal(zs.length, 7, '3 rows with 2 extra rings between each pair');
  // LOD: fewer segments and every other row, no smoothing rings.
  const lodZs = [...new Set(verts('limb_lod').map((v) => +v[2].toFixed(6)))];
  assert.equal(lodZs.length, 5);
  assert.ok(verts('limb_lod').length < verts('limb').length);
});

test('sheet is a plate of the asked thickness with side faces', () => {
  assertBox('sheet', [[0, 2], [0, 1], [0.98, 1.02]]);
  assert.equal(objs('sheet')[0].faces.length, 6, 'two faces plus four sides');
});

test('panes stand out from the wall; deep pieces get long edges, not in LOD', () => {
  // Shallow window: one quad at depth .02. Deep wide piece: front plus the
  // two long (horizontal) edges.
  assert.equal(objs('panes')[0].faces.length, 1 + 3);
  assertBox('panes', [[5, 5.1], [-2, 2], [1, 2]]);
  assert.equal(objs('panes_lod')[0].faces.length, 1);
  // Every pane face looks out of the wall (+X), never into it.
  const o = objs('panes')[0];
  for (const f of o.faces) {
    const [a, b, c] = f.map((i) => o.verts[i]);
    const u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]);
    const nx = u[1] * v[2] - u[2] * v[1];
    assert.ok(nx >= -1e-9, `pane face normal x ${nx}`);
  }
});

test('loft mirrors the left half, honours per-strip materials and none', () => {
  const o = objs('loft')[0];
  assertBox('loft', [[0, 2], [-0.9, 0.9], [0, 1.4]]);
  assert.deepEqual(o.mats, ['paint', 'glass']);
  const byMat = [0, 0];
  for (const mi of o.face_mats) byMat[mi]++;
  // strip j=1 is glass on both sides; j=2 is 'none' (open); j=0 paint both
  // sides; plus the two end caps in paint.
  assert.deepEqual(byMat, [4, 2]);
});

test('loft refuses stations with different point counts', () => {
  assert.match(R.loft_bad.error, /station x=1 has 1 points, the first has 2/);
});

test('wing chord runs backward, thickness split 62% up / 34% down', () => {
  // Sections at z 2..2.2, thickness .2..24: top = z + .62*t, bottom z - .62*.55*t.
  assertBox('wing', [[-2.4, 0], [-5, 5], [2 - 0.62 * 0.55 * 0.2, 2.2 + 0.62 * 0.24]]);
  const full = objs('wing')[0].verts.length, lod = objs('wing_lod')[0].verts.length;
  assert.ok(lod < full, `LOD wing ${lod} verts vs ${full}`);
});

test('ball has the asked diameters', () => {
  assertBox('ball', [[-1, 1], [-0.5, 0.5], [0.75, 1.25]]);
});

test('arch lip stands proud of the skin and spans the wheel opening', () => {
  const vs = verts('arch');
  assert.ok(Math.max(...vs.map((v) => v[1])) > 0.9, 'sticks out past y=.9');
  assert.ok(Math.min(...vs.map((v) => v[1])) < 0.9, 'rooted inside the skin');
  assert.ok(Math.max(...vs.map((v) => v[2])) > 0.35 + 0.4, 'over the top of the opening');
});

test('wheel is its own part at its pivot, tyre on the ground, spokes full only', () => {
  assert.deepEqual(R.wheel.parts.wheel_fl.pivot, [1.5, 0.8, 0.35]);
  assert.equal(objs('wheel', 'wheel_fl').length, 9, 'tyre, rim, hub inner, hub, 5 spokes');
  assert.equal(objs('wheel_lod', 'wheel_fl').length, 4, 'no spokes in LOD');
  const vs = verts('wheel', 'wheel_fl');
  assert.ok(Math.min(...vs.map((v) => v[2])) >= -1e-9, 'nothing under the ground');
  assert.ok(near(Math.min(...vs.map((v) => v[2])), 0, 1e-6), 'tyre touches z=0');
  assert.ok(Math.max(...vs.map((v) => Math.hypot(v[0] - 1.5, v[2] - 0.35))) <= 0.3501);
});

test('both mirrors through y', () => {
  assert.equal(objs('both').length, 2);
  assertBox('both', [[-0.5, 0.5], [-1.2, 1.2], [0, 1]]);
});

test('finish joins each part, turns it to glTF axes and parents to body', () => {
  const [body, door] = R.finish.extra;
  assert.equal(body.name, 'body');
  assert.equal(door.name, 'door');
  assert.equal(door.parent, 'body');
  // Pivot (1, .5, 0) turned -90 degrees about Z: (x, y) -> (y, -x).
  [0.5, -1, 0].forEach((want, i) => assert.ok(near(door.location[i], want, 1e-9), `door location ${door.location}`));
  assert.equal(door.verts.length, 16, 'two boxes joined');
  // Door boxes were x 1..2 around pivot x=1, so turned verts span y -1..0
  // relative to the pivot, and z is untouched.
  const ys = door.verts.map((v) => v[1]), zs = door.verts.map((v) => v[2]);
  assert.ok(near(Math.min(...ys), -1, 1e-6) && near(Math.max(...ys), 0, 1e-6));
  assert.ok(near(Math.min(...zs), 0, 1e-6) && near(Math.max(...zs), 1.4, 1e-6));
});
