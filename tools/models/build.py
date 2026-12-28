import sys, os, json, math, importlib.util, struct
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here); sys.dont_write_bytecode = True
import bpy, kit
from mathutils import Vector
name = sys.argv[sys.argv.index('--') + 1]
spec = json.load(open(os.path.join(here, 'specs.json')))[name]
bpy.ops.wm.read_factory_settings(use_empty=True)
s = importlib.util.spec_from_file_location(name, os.path.join(here, 'models', name + '.py')); mod = importlib.util.module_from_spec(s); s.loader.exec_module(mod)
glb = os.path.join(here, 'glb', name + '.glb')
def make(path):
    m = kit.Model(); mod.build(m); m.finish()
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True)
make(glb)
lod = os.path.join(here, 'glb', name + '_lod.glb')
lod_tris = 0
if spec.get('lod'):
    bpy.ops.wm.read_factory_settings(use_empty=True); kit.LOD = True
    m = kit.Model(); mod.build(m); obs = m.finish()
    def count():
        for o in obs: o.data.calc_loop_triangles()
        return sum(len(o.data.loop_triangles) for o in obs)
    if count() > spec['lod'] * .97:
        # First join flat pieces, never across a colour border, so lamps, grilles and windows keep their shape.
        import bmesh
        wheels = sum(len(o.data.loop_triangles) for o in obs if o.name != 'body'); o = next(o for o in obs if o.name == 'body'); full = o.data.copy()
        for deg in (3, 6, 9, 12, 16, 20, 25, 30, 36, 42):
            bm = bmesh.new(); bm.from_mesh(full)
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.002)
            if spec['kind'] == 'vehicle': bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -.9 and f.calc_center_median().z < .5], context='FACES')   # the underside, never seen from afar
            bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(deg), verts=bm.verts, edges=bm.edges, delimit={'MATERIAL'})
            bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
            if count() <= spec['lod'] * .97: break
        print('light copy: joined up to', deg, 'degrees,', count(), 'triangles')
        if count() > spec['lod'] * .97:
            d = o.modifiers.new('d', 'DECIMATE'); d.ratio = max(.05, (spec['lod'] * .95 - wheels) / len(o.data.loop_triangles))
            bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d')
    lod_tris = count()
    bpy.ops.export_scene.gltf(filepath=lod, export_format='GLB', export_yup=True, export_apply=True)
# Everything below looks at the exported file, not at the scene it came from.
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
obs = [o for o in bpy.data.objects if o.type == 'MESH']
bpy.context.view_layer.update()
pts = [o.matrix_world @ v.co for o in obs for v in o.data.vertices]
lo = [min(p[i] for p in pts) for i in range(3)]; hi = [max(p[i] for p in pts) for i in range(3)]
size = {'length': hi[1] - lo[1], 'width': hi[0] - lo[0], 'height': hi[2] - lo[2]}
tris = 0
for o in obs:
    o.data.calc_loop_triangles(); tris += len(o.data.loop_triangles)
nodes = sorted(o.name for o in obs); kb = os.path.getsize(glb) / 1024
bad = 0
def check(ok, text):
    global bad
    bad += not ok; print(('ok   ' if ok else 'FAIL ') + text)
for k in ('length', 'width', 'height'):
    w = spec['size'][k]; check(abs(size[k] - w) <= w * .06 + .02, f'{k} {size[k]:.2f} m, wanted {w} m (6% slack)')
check(abs(lo[2]) < .03, f'lowest point z = {lo[2]:.3f}, must be 0')
check(abs(lo[0] + hi[0]) < .1, f'left and right of the middle: {lo[0]:.2f} and {hi[0]:.2f}, must match')
check(tris <= spec['max_tris'], f'{tris} triangles, at most {spec["max_tris"]}')
check(kb <= spec.get('max_kb', 500), f'{kb:.0f} KB, at most {spec.get("max_kb", 500)}')
for n in spec['nodes']: check(n in nodes, f'node {n}')
mats = sorted({x.name for o in obs for x in o.data.materials if x})
if spec.get('lod'): check(lod_tris <= spec['lod'], f'light copy {lod_tris} triangles, at most {spec["lod"]}')
extra = [n for n in mats if n not in spec['only']] if 'only' in spec else []
check(not extra, f'no other materials {extra}')
if 'max_mats' in spec: check(len(mats) <= spec['max_mats'], f'{len(mats)} materials, at most {spec["max_mats"]}')
for n in spec.get('mats', []): check(n in mats, f'material {n}')
entry = {'name': name, 'file': name + '.glb', 'kind': spec['kind'], 'size': [round(size[k], 2) for k in ('width', 'height', 'length')], 'triangles': tris, 'nodes': nodes}
if lod_tris: entry.update(lod=name + '_lod.glb', lod_triangles=lod_tris)
json.dump(entry, open(os.path.join(here, 'glb', name + '.json'), 'w'), indent=1)
# picture: front corner, back corner, side, front, all on one sheet
sc = bpy.context.scene
g = bpy.data.meshes.new('g'); S = 4000; g.from_pydata([(-S, -S, 0), (S, -S, 0), (S, S, 0), (-S, S, 0)], [], [(0, 1, 2, 3)])
gm = bpy.data.materials.new('g'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.22, .22, .23, 1); g.materials.append(gm)
sc.collection.objects.link(bpy.data.objects.new('g', g))
sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 4; sun.data.angle = .05; sun.rotation_euler = (math.radians(42), math.radians(-28), 0); sc.collection.objects.link(sun)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .65, .8, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .8
c = Vector([(a + b) / 2 for a, b in zip(lo, hi)]); R = max((Vector(hi) - Vector(lo)).length, .5)
if '--lod' in sys.argv:
    for o in obs: o.hide_render = True
    bpy.ops.import_scene.gltf(filepath=lod)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.lens = 50; cam.data.clip_end = 5000; sc.collection.objects.link(cam); sc.camera = cam
sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x, sc.render.resolution_y = 960, 640; sc.eevee.taa_render_samples = 24; sc.view_settings.view_transform = 'AgX'
tiles = []
for i, d in enumerate(((.8, -1, .42), (-.8, 1, .42), (1, 0, .06), (0, -1, .06))):
    d = Vector(d).normalized(); cam.location = c + d * max(R * 1.45, (hi[2] - lo[2]) * 2.5, math.hypot(hi[0] - lo[0], hi[1] - lo[1]) * 1.75); cam.location.z = max(cam.location.z, .05); cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
    if spec['kind'] == 'person' and i in (0, 3):    # people: the face from close by, and the whole front
        h = Vector((0, 0, hi[2] - .16)) if i == 0 else c; d = Vector((.55, -1, .1) if i == 0 else (0, -1, .06)).normalized(); cam.location = h + d * (.95 if i == 0 else 3.6); cam.rotation_euler = (h - cam.location).to_track_quat('-Z', 'Y').to_euler()
    f = os.path.join(here, 'pics', f'.{name}{i}.png'); sc.render.filepath = f; bpy.ops.render.render(write_still=True); tiles.append(f)
import numpy as np
A = []
for f in tiles:
    im = bpy.data.images.load(f); A.append(np.array(im.pixels[:], dtype=np.float32).reshape(640, 960, 4)); os.remove(f)
sheet = np.concatenate([np.concatenate([A[2], A[3]], 1), np.concatenate([A[0], A[1]], 1)], 0)
im = bpy.data.images.new('sheet', 1920, 1280); im.pixels = sheet.ravel(); im.filepath_raw = os.path.join(here, 'pics', name + ('_lod' if '--lod' in sys.argv else '') + '.png'); im.file_format = 'PNG'; im.save()
print('RESULT', 'PASS' if not bad else f'FAIL ({bad} problems)', name)
sys.exit(0 if not bad else 4)
