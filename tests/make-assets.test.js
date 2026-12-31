// Tests for unreal/Tools/make_assets.py, which normally runs inside the
// Unreal editor and builds everything in Content/: photo texture stacks,
// the code materials and one instance per model material name, model,
// tree and sound imports, and the city tiles with their far meshes. A
// python3 harness stubs the unreal module with call recorders, copies the
// script into a temp repo layout with a small manifest, baked tiles and
// synthetic .glb files, then runs each EARTH_ONLY step (and the failure
// paths) and prints what was asked of the editor as JSON.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const repo = new URL('..', import.meta.url).pathname;

const harness = String.raw`
import importlib.util, json, os, shutil, struct, sys, tempfile, types

SRC = sys.argv[1]
CALLS, STATE, CACHE = [], {}, {}

def conv(v):
    if isinstance(v, Fake): return v.label
    if isinstance(v, (list, tuple)): return [conv(x) for x in v]
    if isinstance(v, dict): return {k: conv(x) for k, x in v.items()}
    if isinstance(v, type): return v.__name__
    if isinstance(v, (str, int, float, bool)) or v is None: return v
    return repr(v)

def rec(*a): CALLS.append([conv(x) for x in a])

class Fake:
    def __init__(self, label):
        self.label, self.props = label, {}
    def __repr__(self): return self.label
    def set_editor_property(self, k, v):
        self.props[k] = v; rec('set_prop', self, k, v)
    def get_editor_property(self, k):
        return self.props.get(k, [] if k == 'scalar_parameters' else None)
    def set_material(self, i, m): rec('set_material', self, i, m)

def fake_class(name):
    def __init__(self, *a, **k):
        Fake.__init__(self, name + (f'({a[0]})' if a else ''))
        self.args = a
    return type(name, (Fake,), {'__init__': __init__})

class EnumNS:
    def __init__(self, name): self.name = name
    def __getattr__(self, k): return f'{self.name}.{k}'

class LinearColor(tuple):
    def __new__(cls, *a): return tuple.__new__(cls, a)

class MEL:
    @staticmethod
    def create_material_expression(mat, cls, x, y):
        rec('expr', mat, cls, x, y); return Fake(f'expr:{cls.__name__}@{x},{y}')
    @staticmethod
    def delete_all_material_expressions(mat): rec('delete_exprs', mat)
    @staticmethod
    def connect_material_expressions(src, out, node, name):
        rec('connect_expr', src, out, node, name); return STATE.get('connect_expr', True)
    @staticmethod
    def connect_material_property(node, out, prop):
        rec('connect_prop', node, out, prop); return STATE.get('connect_prop', True)
    @staticmethod
    def set_material_usage(mat, use): rec('usage', mat, use)
    @staticmethod
    def recompile_material(mat): rec('recompile', mat)
    @staticmethod
    def set_material_instance_parent(i, p): rec('mi_parent', i, p)
    @staticmethod
    def set_material_instance_vector_parameter_value(i, k, v): rec('mi_vector', i, k, v)
    @staticmethod
    def set_material_instance_scalar_parameter_value(i, k, v): rec('mi_scalar', i, k, v)
    @staticmethod
    def set_material_instance_texture_parameter_value(i, k, v): rec('mi_texture', i, k, v)
    @staticmethod
    def update_material_instance(i): rec('mi_update', i)

class EAL:
    @staticmethod
    def does_asset_exist(path): rec('exists', path); return path in STATE.get('exists', set())
    @staticmethod
    def save_loaded_asset(a): rec('save', a)
    @staticmethod
    def delete_directory(p): rec('delete_dir', p)

class Tools:
    def import_asset_tasks(self, tasks):
        for t in tasks: rec('import_task', t.props)
    def create_asset(self, name, folder, cls, factory):
        rec('create_asset', name, folder, cls); return Fake(f'{folder}/{name}')

TOOLS = Tools()

class EarthImport:
    @staticmethod
    def fill_stack(stack, raw): rec('fill_stack', stack, raw); return STATE.get('fill_stack', True)
    @staticmethod
    def import_glb(*a): rec('import_glb', *a); return STATE.get('import_glb', True)

def load_asset(path):
    rec('load', path)
    if path in STATE.get('fail_load', set()): return None
    obj = CACHE.setdefault(path, Fake(path))
    if path.endswith('MPC_World') and 'world_rows' in STATE:
        obj.props['scalar_parameters'] = [Fake('row')] * STATE['world_rows']
    return obj

class Unreal(types.ModuleType):
    def __getattr__(self, name):
        cls = fake_class(name); setattr(self, name, cls); return cls

unreal = Unreal('unreal')
unreal.MaterialEditingLibrary, unreal.EditorAssetLibrary = MEL, EAL
unreal.AssetToolsHelpers = type('H', (), {'get_asset_tools': staticmethod(lambda: TOOLS)})
unreal.EarthImport, unreal.load_asset, unreal.LinearColor = EarthImport, load_asset, LinearColor
unreal.log = lambda s: rec('log', s)
for n in ('MaterialProperty', 'CustomMaterialOutputType', 'TextureCompressionSettings',
          'TextureAddress', 'MaterialSamplerType', 'MaterialUsage', 'BlendMode',
          'TranslucencyLightingMode'):
    setattr(unreal, n, EnumNS(n))
sys.modules['unreal'] = unreal

# temp repo layout: ROOT/unreal/Tools/make_assets.py
ROOT = tempfile.mkdtemp()
os.makedirs(f'{ROOT}/unreal/Tools'); os.makedirs(f'{ROOT}/public/models')
os.makedirs(f'{ROOT}/build/unreal/trees'); os.makedirs(f'{ROOT}/build/unreal/sounds')
os.makedirs(f'{ROOT}/unreal/Sounds')
shutil.copy(SRC, f'{ROOT}/unreal/Tools/make_assets.py')

def write_glb(path, obj):
    body = json.dumps(obj).encode(); body += b' ' * (-len(body) % 4)
    total = 12 + 8 + len(body)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, total) +
                           struct.pack('<I', len(body)) + b'JSON' + body)

def run(only='', names=None, state=None):
    CALLS.clear(); CACHE.clear(); STATE.clear(); STATE.update(state or {})
    os.environ['EARTH_ONLY'] = only
    if names is None: os.environ.pop('EARTH_NAMES', None)
    else: os.environ['EARTH_NAMES'] = names
    spec = importlib.util.spec_from_file_location('make_assets', f'{ROOT}/unreal/Tools/make_assets.py')
    m = importlib.util.module_from_spec(spec)
    err = None
    try: spec.loader.exec_module(m)
    except Exception as e: err = f'{type(e).__name__}: {e}'
    return m, list(CALLS), err

def kinds(calls, kind): return [c[1:] for c in calls if c[0] == kind]

out = {}

# --- constants, helpers, unit calls on an empty run ---
m, calls, err = run()
out['empty'] = {'err': err, 'logs': kinds(calls, 'log'), 'only': m.ONLY, 'names': m.NAMES,
                'rootIsTemp': m.ROOT == ROOT.replace('\\', '/'), 'baked': m.BAKED.endswith('/build/unreal'),
                'modelsDir': m.MODELS.endswith('/public/models')}
out['consts'] = {'layers': m.LAYERS, 'world': m.WORLD, 'lookBrick': m.LOOK['brick'],
                 'lookGlass': m.LOOK['glass'], 'clothes': m.CLOTHES, 'plantsBark': m.PLANTS['bark']}
out['moves'] = {k: [m.moves({'kind': k}), m.prefix({'kind': k})]
                for k in ('building', 'prop', 'street', 'object', 'vehicle', 'person', 'animal')}
write_glb(f'{ROOT}/public/models/probe.glb', {'materials': [{'name': 'paint'}], 'asset': {'version': '2.0'}})
out['readGlb'] = m.read_glb(f'{ROOT}/public/models/probe.glb')

CALLS.clear()
t = m.texture('/x/noise.png', '/Game/Materials', 'T_Noise', False,
              unreal.TextureCompressionSettings.TC_VECTOR_DISPLACEMENTMAP, clamp=True)
out['texture'] = {'calls': list(CALLS)}
m2, calls, err = run(state={'fail_load': {'/Game/Materials/T_X'}})
try: m2.texture('/x.png', '/Game/Materials', 'T_X', True); out['textureFail'] = None
except RuntimeError as e: out['textureFail'] = str(e)

CALLS.clear(); STATE.clear(); STATE['exists'] = {'/Game/Materials/M_Old'}
old = m.asset('M_Old', '/Game/Materials', unreal.Material, unreal.MaterialFactoryNew())
new = m.asset('M_New', '/Game/Materials', unreal.Material, unreal.MaterialFactoryNew())
out['asset'] = {'old': old.label, 'new': new.label, 'calls': list(CALLS)}

CALLS.clear()
node = m.expr(Fake('/Game/Materials/M_X'), unreal.MaterialExpressionScalarParameter, -900, 5,
              parameter_name='Glow', default_value=0.0)
out['expr'] = {'calls': list(CALLS)}
for fn, key in ((lambda: m.scalar('Glow', 2.0), 'scalar'), (lambda: m.colour('Color'), 'colour'),
                (lambda: m.uv(1), 'uv'), (lambda: m.wind('WindX'), 'wind'),
                (lambda: m.picture('Ground', True), 'picture'), (lambda: m.picture('Kind', False), 'pictureRaw')):
    CALLS.clear(); fn()(Fake('/Game/Materials/M_X'), 0); out[key] = list(CALLS)

# --- textures step ---
m, calls, err = run(only='textures')
out['textures'] = {'err': err, 'logs': kinds(calls, 'log'),
                   'tasks': [c[0] for c in kinds(calls, 'import_task')],
                   'fillStacks': kinds(calls, 'fill_stack'), 'deleteDir': kinds(calls, 'delete_dir'),
                   'created': kinds(calls, 'create_asset')}
m, calls, err = run(only='textures', state={'fill_stack': False})
out['texturesFail'] = err

# --- materials step: manifest with a vehicle and a building ---
manifest = {'models': [
    {'name': 'sedan', 'file': 'sedan.glb', 'kind': 'vehicle'},
    {'name': 'shop', 'file': 'shop.glb', 'kind': 'building'}]}
json.dump(manifest, open(f'{ROOT}/public/models/manifest.json', 'w'))
write_glb(f'{ROOT}/public/models/sedan.glb', {'materials': [
    {'name': 'paint', 'pbrMetallicRoughness': {'baseColorFactor': [0.8, 0.1, 0.1, 1], 'roughnessFactor': 0.01, 'metallicFactor': 0.9}},
    {'name': 'glass', 'pbrMetallicRoughness': {'baseColorFactor': [0.2, 0.3, 0.4, 0.5]}}]})
write_glb(f'{ROOT}/public/models/shop.glb', {'materials': [
    {'name': 'brick', 'pbrMetallicRoughness': {'baseColorFactor': [0.5, 0.25, 0.2, 1], 'roughnessFactor': 0.95}},
    {'name': 'brick', 'pbrMetallicRoughness': {'baseColorFactor': [0, 0, 0, 1]}},   # duplicate: first wins
    {'name': 'paint'},
    {'name': 'mystery'}]})
m, calls, err = run(only='materials')
out['materials'] = {
    'err': err, 'logs': kinds(calls, 'log'),
    'created': [c[0] for c in kinds(calls, 'create_asset')],
    'worldRows': [c for c in kinds(calls, 'set_prop') if c[1] == 'scalar_parameters'],
    'miParents': kinds(calls, 'mi_parent'), 'miVectors': kinds(calls, 'mi_vector'),
    'miScalars': kinds(calls, 'mi_scalar'),
    'connectProps': kinds(calls, 'connect_prop'),
    'customCode': [c[2] for c in kinds(calls, 'set_prop') if c[1] == 'code'],
    'twoSided': [c for c in kinds(calls, 'set_prop') if c[1] in ('two_sided', 'tangent_space_normal', 'blend_mode')],
}
# world already has 7 rows: the collection is loaded, not rebuilt
m, calls, err = run(only='materials', state={'exists': {'/Game/Materials/MPC_World'}, 'world_rows': 7})
out['worldKept'] = {'err': err,
                    'created': [c[0] for c in kinds(calls, 'create_asset')],
                    'worldRowsSet': [c for c in kinds(calls, 'set_prop') if c[1] == 'scalar_parameters']}

m, calls, err = run(only='materials', state={'connect_expr': False})
out['materialsConnectFail'] = err
m, calls, err = run(only='materials', state={'connect_prop': False})
out['materialsPropFail'] = err

# --- models step ---
m, calls, err = run(only='models')
out['models'] = {'err': err, 'imports': kinds(calls, 'import_glb'), 'logs': kinds(calls, 'log')}
m, calls, err = run(only='models', names='shop')
out['modelsNamed'] = {'imports': kinds(calls, 'import_glb')}
m, calls, err = run(only='models', state={'import_glb': False})
out['modelsFail'] = err

# --- trees + sounds ---
for f in ('oak.glb', 'pine.glb'): open(f'{ROOT}/build/unreal/trees/{f}', 'wb').close()
for f in ('rain.wav', 'wind.wav'): open(f'{ROOT}/build/unreal/sounds/{f}', 'wb').close()
open(f'{ROOT}/unreal/Sounds/wind.wav', 'wb').close()   # a better recording wins
m, calls, err = run(only='trees,sounds')
out['treesSounds'] = {'err': err, 'imports': kinds(calls, 'import_glb'),
                      'tasks': [c[0] for c in kinds(calls, 'import_task')], 'logs': kinds(calls, 'log')}
m, calls, err = run(only='trees', names='pine')
out['treesNamed'] = {'imports': kinds(calls, 'import_glb')}
m, calls, err = run(only='sounds', state={'fail_load': {'/Game/Sounds/S_rain'}})
out['soundsFail'] = err
m, calls, err = run(only='trees', state={'import_glb': False})
out['treesFail'] = err

# --- city + far + beyond ---
json.dump({'tiles': ['4195_6046', '4196_6046']}, open(f'{ROOT}/build/unreal/city.json', 'w'))
for f in ('4195_6046_far.glb', '4195_6046_leaves.glb'):
    open(f'{ROOT}/build/unreal/{f}', 'wb').close()
m, calls, err = run(only='city')
out['city'] = {'err': err, 'imports': kinds(calls, 'import_glb'),
               'tasks': [c[0]['destination_name'] for c in kinds(calls, 'import_task')],
               'setMaterial': kinds(calls, 'set_material'),
               'miTextures': kinds(calls, 'mi_texture'), 'logs': kinds(calls, 'log')}
m, calls, err = run(only='city', names='4196_6046')
out['cityNamed'] = {'imports': kinds(calls, 'import_glb'), 'logs': kinds(calls, 'log')}
m, calls, err = run(only='far')
out['far'] = {'err': err, 'imports': kinds(calls, 'import_glb'), 'setMaterial': kinds(calls, 'set_material')}
m, calls, err = run(only='far', names='beyond')
out['farBeyondOnly'] = {'imports': kinds(calls, 'import_glb')}
m, calls, err = run(only='city', state={'import_glb': False})
out['cityFail'] = err

# --- unknown step fails fast ---
m, calls, err = run(only='bogus')
out['unknownStep'] = err

print(json.dumps(out))
`;

let out;
before(() => {
  const src = path.join(repo, 'unreal', 'Tools', 'make_assets.py');
  out = JSON.parse(execFileSync('python3', ['-c', harness, src], { encoding: 'utf8' }));
});

const tail = p => p.replace(/^.*?(?=\/(?:public|build|unreal)\/)/, '');
const imports = list => list.map(([file, ...rest]) => [tail(file), ...rest]);
const scalars = (list, asset) => Object.fromEntries(
  list.filter(([a]) => a === asset).map(([, k, v]) => [k, v]));

test('an empty EARTH_ONLY runs no step and still signs off', () => {
  assert.equal(out.empty.err, null);
  assert.deepEqual(out.empty.only, []);
  assert.deepEqual(out.empty.names, []);
  assert.deepEqual(out.empty.logs, [['EARTH ASSETS DONE']]);
  assert.ok(out.empty.rootIsTemp && out.empty.baked && out.empty.modelsDir);
});

test('the shared tables match the shader and model conventions', () => {
  assert.deepEqual(out.consts.layers,
    ['asphalt', 'concrete', 'grass', 'brick', 'shingle', 'plaster', 'sand', 'bark']);
  assert.deepEqual(out.consts.world,
    { Wet: 0, Snow: 0, Night: 0, Late: 0, Winter: 0.7, WindX: 3, WindY: 1 });
  assert.deepEqual(out.consts.lookBrick, { Paint: 1, Layer: 3, Size: 4 });
  assert.deepEqual(out.consts.lookGlass, { Window: 1 });
  assert.deepEqual(out.consts.clothes,
    { paint: 3, jacket: 4, trousers: 5, hair: 6, skin: 7, shoes: 8 });
  assert.deepEqual(out.consts.plantsBark, [0.115, 0.098, 0.08, 0.95]);
});

test('only buildings, props, street and object models stand still', () => {
  for (const kind of ['building', 'prop', 'street', 'object'])
    assert.deepEqual(out.moves[kind], [false, 'M_'], kind);
  for (const kind of ['vehicle', 'person', 'animal'])
    assert.deepEqual(out.moves[kind], [true, 'V_'], kind);
});

test('read_glb reads the JSON chunk of a binary glTF', () => {
  assert.deepEqual(out.readGlb,
    { materials: [{ name: 'paint' }], asset: { version: '2.0' } });
});

test('texture imports, sets srgb/compression/clamp, saves; a missing picture raises', () => {
  const calls = out.texture.calls;
  assert.deepEqual(calls.find(c => c[0] === 'import_task')[1], {
    filename: '/x/noise.png', destination_path: '/Game/Materials',
    destination_name: 'T_Noise', automated: true, replace_existing: true, save: false,
  });
  assert.deepEqual(calls.slice(7), [
    ['load', '/Game/Materials/T_Noise'],
    ['set_prop', '/Game/Materials/T_Noise', 'srgb', false],
    ['set_prop', '/Game/Materials/T_Noise', 'compression_settings',
      'TextureCompressionSettings.TC_VECTOR_DISPLACEMENTMAP'],
    ['set_prop', '/Game/Materials/T_Noise', 'address_x', 'TextureAddress.TA_CLAMP'],
    ['set_prop', '/Game/Materials/T_Noise', 'address_y', 'TextureAddress.TA_CLAMP'],
    ['save', '/Game/Materials/T_Noise'],
  ]);
  assert.equal(out.textureFail, 'no picture from /x.png');
});

test('asset loads what exists and creates what does not', () => {
  assert.equal(out.asset.old, '/Game/Materials/M_Old');
  assert.equal(out.asset.new, '/Game/Materials/M_New');
  assert.deepEqual(out.asset.calls, [
    ['exists', '/Game/Materials/M_Old'], ['load', '/Game/Materials/M_Old'],
    ['exists', '/Game/Materials/M_New'],
    ['create_asset', 'M_New', '/Game/Materials', 'Material'],
  ]);
});

test('expression helpers place nodes at x=-900 with their parameters', () => {
  assert.deepEqual(out.expr.calls, [
    ['expr', '/Game/Materials/M_X', 'MaterialExpressionScalarParameter', -900, 5],
    ['set_prop', 'expr:MaterialExpressionScalarParameter@-900,5', 'parameter_name', 'Glow'],
    ['set_prop', 'expr:MaterialExpressionScalarParameter@-900,5', 'default_value', 0],
  ]);
  assert.deepEqual(out.colour.at(-1).slice(2), ['default_value', [0.5, 0.5, 0.5, 1]]);
  assert.deepEqual(out.uv.at(-1).slice(2), ['coordinate_index', 1]);
  assert.deepEqual(out.wind[0], ['load', '/Game/Materials/MPC_World']);
  assert.deepEqual(out.picture.at(-1).slice(2),
    ['sampler_type', 'MaterialSamplerType.SAMPLERTYPE_COLOR']);
  assert.deepEqual(out.pictureRaw.at(-1).slice(2),
    ['sampler_type', 'MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR']);
});

test('textures stacks the eight photo layers twice and drops the raw folder', () => {
  assert.equal(out.textures.err, null);
  assert.deepEqual(out.textures.tasks.map(t => t.destination_name), ['T_Noise',
    ...out.consts.layers.map(l => `${l}_c`), ...out.consts.layers.map(l => `${l}_n`)]);
  assert.deepEqual(out.textures.created, [
    ['T_Photos', '/Game/Materials', 'Texture2DArray'],
    ['T_Tilts', '/Game/Materials', 'Texture2DArray'],
  ]);
  assert.equal(out.textures.fillStacks[0][0], '/Game/Materials/T_Photos');
  assert.equal(out.textures.fillStacks[0][1].length, 8);
  assert.equal(out.textures.fillStacks[1][0], '/Game/Materials/T_Tilts');
  assert.deepEqual(out.textures.deleteDir, [['/Game/Materials/Raw']]);
  assert.deepEqual(out.textures.logs, [['EARTHLOG textures ready'], ['EARTH ASSETS DONE']]);
  assert.match(out.texturesFail, /photo layers could not be stacked/);
});

test('materials builds the world collection, six materials, rain, and every instance', () => {
  const m = out.materials;
  assert.equal(m.err, null);
  assert.deepEqual(m.created, ['MPC_World', 'M_Facade', 'M_Ground', 'M_Water', 'M_Bank',
    'M_Land', 'M_Model', 'M_Rain', 'V_paint', 'V_glass', 'M_brick', 'M_paint',
    'M_mystery', 'M_bark', 'M_leaf', 'M_needle']);
  assert.equal(m.worldRows.length, 1);
  assert.equal(m.worldRows[0][2].length, 7);
  // Facade and Bank are open-sided; every code material is two-sided, world normals.
  assert.ok(m.customCode[0].includes('if (dot(N, uCam - vW) < 0.) N = -N;'));
  assert.ok(!m.customCode[1].includes('uCam'));
  assert.ok(m.customCode[3].includes('uCam'));
  assert.equal(m.customCode.at(-1), 'return O * smoothstep(120., 450., D);');
  assert.ok(m.twoSided.some(c => c[2] === 'BlendMode.BLEND_TRANSLUCENT'));
  assert.deepEqual(m.logs, [['EARTHLOG materials ready'], ['EARTH ASSETS DONE']]);
});

test('material instances take colour and look from the glb, first duplicate wins', () => {
  const m = out.materials;
  assert.ok(m.miParents.every(([, p]) => p === '/Game/Materials/M_Model'));
  // Car paint: roughness floored at .05, Paint from CLOTHES.
  assert.deepEqual(scalars(m.miScalars, '/Game/Materials/V_paint'),
    { Roughness: 0.05, Metalness: 0.9, Paint: 3 });
  // Glass on a vehicle gets no LOOK entry (that table is for still things).
  assert.deepEqual(scalars(m.miScalars, '/Game/Materials/V_glass'),
    { Roughness: 1, Metalness: 1 });
  assert.deepEqual(scalars(m.miScalars, '/Game/Materials/M_brick'),
    { Roughness: 0.95, Metalness: 1, Paint: 1, Layer: 3, Size: 4 });
  assert.deepEqual(scalars(m.miScalars, '/Game/Materials/M_paint'),
    { Roughness: 1, Metalness: 1 });
  assert.deepEqual(scalars(m.miScalars, '/Game/Materials/M_bark'),
    { Roughness: 0.95, Metalness: 0, Layer: 7, Size: 1.4 });
  const brick = m.miVectors.find(([a]) => a === '/Game/Materials/M_brick');
  assert.deepEqual(brick[2], [0.5, 0.25, 0.2, 1]);   // not the black duplicate
  const mystery = m.miVectors.find(([a]) => a === '/Game/Materials/M_mystery');
  assert.deepEqual(mystery[2], [1, 1, 1, 1]);
});

test('an existing world collection with all seven rows is kept, not rebuilt', () => {
  assert.equal(out.worldKept.err, null);
  assert.ok(!out.worldKept.created.includes('MPC_World'));
  assert.deepEqual(out.worldKept.worldRowsSet, []);
});

test('a material that cannot connect raises instead of shipping half-wired', () => {
  assert.match(out.materialsConnectFail, /M_Facade: could not connect TA/);
  assert.match(out.materialsPropFail, /M_Facade: no output return/);
});

test('models import moving things split and still things whole; names filter', () => {
  assert.deepEqual(imports(out.models.imports), [
    ['/public/models/sedan.glb', '/Game/Models', 'SM_sedan', '/Game/Materials/V_', false, true],
    ['/public/models/sedan.glb', '/Game/Models', 'SM_sedan', '/Game/Materials/V_', true, true],
    ['/public/models/shop.glb', '/Game/Models', 'SM_shop', '/Game/Materials/M_', false, true],
  ]);
  assert.deepEqual(imports(out.modelsNamed.imports), [
    ['/public/models/shop.glb', '/Game/Models', 'SM_shop', '/Game/Materials/M_', false, true],
  ]);
  assert.match(out.modelsFail, /sedan did not import/);
});

test('trees import sorted; a better recording in unreal/Sounds wins', () => {
  assert.deepEqual(imports(out.treesSounds.imports), [
    ['/build/unreal/trees/oak.glb', '/Game/Models', 'SM_oak', '/Game/Materials/M_', false, true],
    ['/build/unreal/trees/pine.glb', '/Game/Models', 'SM_pine', '/Game/Materials/M_', false, true],
  ]);
  const tasks = out.treesSounds.tasks.map(t => [tail(t.filename), t.destination_name, t.save]);
  assert.deepEqual(tasks, [
    ['/build/unreal/sounds/rain.wav', 'S_rain', true],
    ['/unreal/Sounds/wind.wav', 'S_wind', true],
  ]);
  assert.equal(imports(out.treesNamed.imports).length, 1);
  assert.match(out.soundsFail, /rain\.wav did not import/);
  assert.match(out.treesFail, /oak did not import/);
});

test('city imports tiles split, paints terrain and far mesh, then the beyond', () => {
  assert.deepEqual(imports(out.city.imports), [
    ['/build/unreal/4195_6046.glb', '/Game/City', 'SM_4195_6046', '/Game/Materials/', true, true],
    ['/build/unreal/4195_6046_far.glb', '/Game/City', 'SM_4195_6046_far', '/Game/Materials/', false, true],
    ['/build/unreal/4195_6046_leaves.glb', '/Game/City', 'SM_4195_6046_leaves', '/Game/Materials/', false, true],
    ['/build/unreal/4196_6046.glb', '/Game/City', 'SM_4196_6046', '/Game/Materials/', true, true],
    ['/build/unreal/beyond.glb', '/Game/City', 'SM_beyond_far', '/Game/Materials/', false, false],
  ]);
  assert.deepEqual(out.city.tasks,
    ['T_4195_6046_ground', 'T_4195_6046_kind', 'T_4196_6046_ground', 'T_4196_6046_kind']);
  assert.deepEqual(out.city.setMaterial, [
    ['/Game/City/SM_4195_6046_terrain', 0, '/Game/City/MI_4195_6046_ground'],
    ['/Game/City/SM_4195_6046_far', 0, '/Game/City/MI_4195_6046_ground'],
    ['/Game/City/SM_4196_6046_terrain', 0, '/Game/City/MI_4196_6046_ground'],
  ]);
  // Naming one tile imports only it, and the beyond stays out.
  assert.deepEqual(imports(out.cityNamed.imports), [
    ['/build/unreal/4196_6046.glb', '/Game/City', 'SM_4196_6046', '/Game/Materials/', true, true],
  ]);
  assert.match(out.cityFail, /tile 4195_6046 did not import/);
});

test('far alone redoes the beyond and far meshes; naming beyond does only that', () => {
  assert.deepEqual(imports(out.far.imports), [
    ['/build/unreal/beyond.glb', '/Game/City', 'SM_beyond_far', '/Game/Materials/', false, false],
    ['/build/unreal/4195_6046_far.glb', '/Game/City', 'SM_4195_6046_far', '/Game/Materials/', false, true],
    ['/build/unreal/4195_6046_leaves.glb', '/Game/City', 'SM_4195_6046_leaves', '/Game/Materials/', false, true],
  ]);
  assert.deepEqual(out.far.setMaterial,
    [['/Game/City/SM_4195_6046_far', 0, '/Game/City/MI_4195_6046_ground']]);
  assert.deepEqual(imports(out.farBeyondOnly.imports), [
    ['/build/unreal/beyond.glb', '/Game/City', 'SM_beyond_far', '/Game/Materials/', false, false],
  ]);
});

test('an unknown step name fails fast', () => {
  assert.match(out.unknownStep, /KeyError: 'bogus'/);
});
