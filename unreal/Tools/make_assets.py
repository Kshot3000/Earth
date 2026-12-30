"""Makes everything in Content/: textures, materials, models and map tiles. Run with: bash scripts/assets.sh
EARTH_ONLY=materials,models,sounds,city picks steps; far does only the far view of the tiles. EARTH_NAMES=sedan,4195_6046 picks models or tiles."""
import json, os
import unreal

MEL, EAL = unreal.MaterialEditingLibrary, unreal.EditorAssetLibrary
TOOLS = unreal.AssetToolsHelpers.get_asset_tools()
MP, OUT = unreal.MaterialProperty, unreal.CustomMaterialOutputType
HERE = os.path.dirname(os.path.abspath(__file__)).replace("\\", "/")
ROOT = os.path.dirname(os.path.dirname(HERE))
BAKED, MODELS = ROOT + "/build/unreal", ROOT + "/public/models"
MAT = "/Game/Materials"
ONLY = [s for s in os.environ.get("EARTH_ONLY", "textures,materials,models,trees,sounds,city").split(",") if s]
NAMES = [s for s in os.environ.get("EARTH_NAMES", "").split(",") if s]
LAYERS = ["asphalt", "concrete", "grass", "brick", "shingle", "plaster", "sand", "bark"]   # the numbers in Shaders/Earth.ush
WORLD = {"Wet": 0.0, "Snow": 0.0, "Night": 0.0, "Late": 0.0, "Winter": 0.7, "WindX": 3.0, "WindY": 1.0}


def texture(file, folder, name, srgb, packed=None, clamp=False):
    task = unreal.AssetImportTask()
    for k, v in dict(filename=file, destination_path=folder, destination_name=name, automated=True, replace_existing=True, save=False).items():
        task.set_editor_property(k, v)
    TOOLS.import_asset_tasks([task])
    t = unreal.load_asset(f"{folder}/{name}")
    if not t:
        raise RuntimeError(f"no picture from {file}")
    t.set_editor_property("srgb", srgb)
    if packed is not None:
        t.set_editor_property("compression_settings", packed)
    if clamp:
        t.set_editor_property("address_x", unreal.TextureAddress.TA_CLAMP)
        t.set_editor_property("address_y", unreal.TextureAddress.TA_CLAMP)
    EAL.save_loaded_asset(t)
    return t


def asset(name, folder, cls, factory):
    path = f"{folder}/{name}"
    return unreal.load_asset(path) if EAL.does_asset_exist(path) else TOOLS.create_asset(name, folder, cls, factory)


def textures():
    c = unreal.TextureCompressionSettings
    texture(BAKED + "/tex/noise.png", MAT, "T_Noise", False, c.TC_VECTOR_DISPLACEMENTMAP)
    for kind, name in (("c", "T_Photos"), ("n", "T_Tilts")):
        raw = [texture(f"{BAKED}/tex/{l}_{kind}.png", MAT + "/Raw", f"{l}_{kind}", False) for l in LAYERS]
        stack = asset(name, MAT, unreal.Texture2DArray, unreal.Texture2DArrayFactory())
        if not unreal.EarthImport.fill_stack(stack, raw):
            raise RuntimeError("the photo layers could not be stacked")
        EAL.save_loaded_asset(stack)
    EAL.delete_directory(MAT + "/Raw")


def expr(mat, cls, x, y, **props):
    node = MEL.create_material_expression(mat, cls, x, y)
    for k, v in props.items():
        node.set_editor_property(k, v)
    return node


def material(name, code, inputs, emissive=False, open_sided=False):
    """A material whose look is one piece of code: it fills C, R, M, E and N (world normal in web space).
    open_sided: thin walls that are seen from both sides."""
    mat = asset(name, MAT, unreal.Material, unreal.MaterialFactoryNew())
    MEL.delete_all_material_expressions(mat)
    mat.set_editor_property("two_sided", True)
    mat.set_editor_property("tangent_space_normal", False)
    world = unreal.load_asset(MAT + "/MPC_World")
    st, y = unreal.MaterialSamplerType, -400
    pins = [("TA", expr(mat, unreal.MaterialExpressionTextureObject, -900, -900, texture=unreal.load_asset(MAT + "/T_Photos"), sampler_type=st.SAMPLERTYPE_LINEAR_COLOR), ""),
            ("TB", expr(mat, unreal.MaterialExpressionTextureObject, -900, -700, texture=unreal.load_asset(MAT + "/T_Tilts"), sampler_type=st.SAMPLERTYPE_LINEAR_COLOR), ""),
            ("TN", expr(mat, unreal.MaterialExpressionTextureObject, -900, -500, texture=unreal.load_asset(MAT + "/T_Noise"), sampler_type=st.SAMPLERTYPE_LINEAR_COLOR), ""),
            ("Nv", expr(mat, unreal.MaterialExpressionVertexNormalWS, -900, -300), "")]
    for w in ("Wet", "Snow", "Night", "Late", "Winter"):
        pins.append((w, expr(mat, unreal.MaterialExpressionCollectionParameter, -1200, y, collection=world, parameter_name=w), ""))
        y += 100
    pins += [(n, make(mat, y + i * 150), out) for i, (n, make, out) in enumerate(inputs)]
    node = MEL.create_material_expression(mat, unreal.MaterialExpressionCustom, -400, 0)
    node.set_editor_property("include_file_paths", ["/Earth/Earth.ush"])
    node.set_editor_property("output_type", OUT.CMOT_FLOAT3)
    node.set_editor_property("code", "EARTH_START\nfloat3 N = Nv.xzy, C = 0, E = 0, B = 0; float R = .8, M = 0;\n" + ("if (dot(N, uCam - vW) < 0.) N = -N;\n" if open_sided else "") + code + "\nRough = R; Metal = M; Emis = E; Nrm = normalize(N + B).xzy;\nreturn C;")
    extra = []
    for n, t in (("Rough", OUT.CMOT_FLOAT1), ("Metal", OUT.CMOT_FLOAT1), ("Emis", OUT.CMOT_FLOAT3), ("Nrm", OUT.CMOT_FLOAT3)):
        o = unreal.CustomOutput(); o.set_editor_property("output_name", n); o.set_editor_property("output_type", t); extra.append(o)
    node.set_editor_property("additional_outputs", extra)
    names = []
    for n, _, _ in pins:
        p = unreal.CustomInput(); p.set_editor_property("input_name", n); names.append(p)
    node.set_editor_property("inputs", names)
    for n, src, out in pins:
        if not MEL.connect_material_expressions(src, out, node, n):
            raise RuntimeError(f"{name}: could not connect {n}")
    for out, prop in (("return", MP.MP_BASE_COLOR), ("Rough", MP.MP_ROUGHNESS), ("Metal", MP.MP_METALLIC), ("Nrm", MP.MP_NORMAL)) + ((("Emis", MP.MP_EMISSIVE_COLOR),) if emissive else ()):
        if not MEL.connect_material_property(node, out, prop) and not (out == "return" and MEL.connect_material_property(node, "", prop)):
            raise RuntimeError(f"{name}: no output {out}")
    for use in (unreal.MaterialUsage.MATUSAGE_NANITE, unreal.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES):
        MEL.set_material_usage(mat, use)
    MEL.recompile_material(mat)
    EAL.save_loaded_asset(mat)
    return mat


def scalar(name, value): return lambda m, y: expr(m, unreal.MaterialExpressionScalarParameter, -900, y, parameter_name=name, default_value=value)
def colour(name): return lambda m, y: expr(m, unreal.MaterialExpressionVectorParameter, -900, y, parameter_name=name, default_value=unreal.LinearColor(.5, .5, .5, 1))
def uv(i): return lambda m, y: expr(m, unreal.MaterialExpressionTextureCoordinate, -900, y, coordinate_index=i)
def wind(n): return lambda m, y: expr(m, unreal.MaterialExpressionCollectionParameter, -900, y, collection=unreal.load_asset(MAT + "/MPC_World"), parameter_name=n)
def picture(name, srgb):
    def make(m, y):
        return expr(m, unreal.MaterialExpressionTextureSampleParameter2D, -900, y, parameter_name=name, texture=unreal.load_asset("/Engine/EngineResources/WhiteSquareTexture" if srgb else MAT + "/T_Noise"), sampler_type=unreal.MaterialSamplerType.SAMPLERTYPE_COLOR if srgb else unreal.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)
    return make


# What the names in the .glb files look like. Paint: 1 brick, 2 boards, 3 car, 4 to 8 clothes and people. Layer, size: a photo layer and its width in metres.
LOOK = {"brick": dict(Paint=1, Layer=3, Size=4), "cream_brick": dict(Layer=3, Size=4), "shingle": dict(Layer=4, Size=8), "concrete": dict(Layer=1, Size=3), "siding": dict(Paint=2, Layer=-1),
        "wood": dict(Layer=-1), "white": dict(Layer=-1), "glass": dict(Window=1), "window": dict(Window=1), "bark": dict(Layer=7, Size=1.4), "leaf": dict(Layer=-1), "needle": dict(Layer=-1)}
PLANTS = {"bark": (.115, .098, .08, .95), "leaf": (.075, .125, .03, .75), "needle": (.028, .062, .03, .8)}   # colour, roughness


CLOTHES = {"paint": 3, "jacket": 4, "trousers": 5, "hair": 6, "skin": 7, "shoes": 8}   # what differs from car to car and from person to person


def materials():
    world = asset("MPC_World", MAT, unreal.MaterialParameterCollection, unreal.MaterialParameterCollectionFactoryNew())
    if len(world.get_editor_property("scalar_parameters")) != len(WORLD):
        rows = []
        for k, v in WORLD.items():
            p = unreal.CollectionScalarParameter(); p.set_editor_property("parameter_name", k); p.set_editor_property("default_value", v); rows.append(p)
        world.set_editor_property("scalar_parameters", rows)
        EAL.save_loaded_asset(world)

    material("M_Facade", "C = Col; float3 F = I.x >= 20. ? toLin(C) : C; float4 Q = float4(floor(I.x * 100. + .5) * .01 + 1e-4, I.y, J.x, floor(J.y * 1e4 + .5) * 1e-4 + 1e-6); facade(EARTH_ARGS, F0, Q, N, F, R, M, E, B); C = F;\n"
             "if (N.y > .35) { C = snowOn(C, 1., noiseAt(EARTH_ARGS, vW.xz * .09).g); C *= 1. - .25 * uWet; R = lerp(R, .45, uWet * .6); } E *= 12.;",
             [("F0", uv(0), ""), ("I", uv(1), ""), ("J", uv(2), ""), ("Col", lambda m, y: expr(m, unreal.MaterialExpressionVertexColor, -900, y), "")], emissive=True, open_sided=True)
    ground = material("M_Ground", "ground(EARTH_ARGS, pow(max(G, 0.), 1. / 2.2), K, C, R, B);", [("G", picture("Ground", True), "RGB"), ("K", picture("Kind", False), "R")])
    material("M_Water", "water(EARTH_ARGS, float2(Wx, Wy), T, C, R, B);", [("Wx", wind("WindX"), ""), ("Wy", wind("WindY"), ""), ("T", lambda m, y: expr(m, unreal.MaterialExpressionTime, -900, y), "")])
    material("M_Bank", "bank(EARTH_ARGS, C); R = .95;", [], open_sided=True)
    material("M_Land", "ground(EARTH_ARGS, fields(EARTH_ARGS), .5, C, R, B);", [])
    model = material("M_Model", "C = painted(Color, Paint, Paint >= 3. && Pick < 0. ? Own : Pick); R = Roughness; M = Metalness; model(EARTH_ARGS, N, Layer, Size, Window, C, R, M, E, B); E = E * 60. + Color * Glow;",
                     [("Color", colour("Color"), "RGB")] + [(n, scalar(n, v), "") for n, v in (("Roughness", .8), ("Metalness", 0), ("Paint", 0), ("Layer", -2), ("Size", 1), ("Window", 0), ("Glow", 0))]
                     + [("Pick", lambda m, y: expr(m, unreal.MaterialExpressionPerInstanceCustomData, -900, y, data_index=0, const_default_value=-1.0), ""),
                        ("Own", lambda m, y: expr(m, unreal.MaterialExpressionScalarParameter, -900, y, parameter_name="OwnPaint", default_value=0.0, use_custom_primitive_data=True, primitive_data_index=0), "")], emissive=True)   # Pick: per copy. Own: SetCustomPrimitiveDataFloat(0).

    rain()

    # One instance for every material name in the models. M_ is for things that stand still, V_ for cars, aircraft and people.
    seen = {}
    for m in manifest():
        for g in read_glb(f"{MODELS}/{m['file']}")["materials"]:
            seen.setdefault((prefix(m), g["name"]), g)
    for n, (r, g, b, rough) in PLANTS.items():
        seen[("M_", n)] = dict(pbrMetallicRoughness=dict(baseColorFactor=[r, g, b, 1], roughnessFactor=rough, metallicFactor=0))
    for (pre, name), g in seen.items():
        i = asset(pre + name, MAT, unreal.MaterialInstanceConstant, unreal.MaterialInstanceConstantFactoryNew())
        MEL.set_material_instance_parent(i, model)
        p = g.get("pbrMetallicRoughness", {})
        c = p.get("baseColorFactor", [1, 1, 1, 1])
        MEL.set_material_instance_vector_parameter_value(i, "Color", unreal.LinearColor(c[0], c[1], c[2], 1))
        look = dict(Roughness=max(.05, p.get("roughnessFactor", 1)), Metalness=p.get("metallicFactor", 1))
        look.update(LOOK.get(name, {}) if pre == "M_" else {"Paint": CLOTHES[name]} if name in CLOTHES else {})
        for k, v in look.items():
            MEL.set_material_instance_scalar_parameter_value(i, k, float(v))
        MEL.update_material_instance(i)
        EAL.save_loaded_asset(i)


def rain():
    """Rain and snow in the air: see-through, and lit by whatever is round it, so it shows by day and under street lamps."""
    mat = asset("M_Rain", MAT, unreal.Material, unreal.MaterialFactoryNew())
    MEL.delete_all_material_expressions(mat)
    mat.set_editor_property("blend_mode", unreal.BlendMode.BLEND_TRANSLUCENT)
    mat.set_editor_property("translucency_lighting_mode", unreal.TranslucencyLightingMode.TLM_VOLUMETRIC_NON_DIRECTIONAL)
    for make, prop in ((colour("Color"), MP.MP_BASE_COLOR), (scalar("Roughness", .7), MP.MP_ROUGHNESS)):
        if not MEL.connect_material_property(make(mat, 0), "", prop):
            raise RuntimeError("M_Rain: could not connect")
    # Drops right before the camera would be thick bars, so they fade away there.
    fade = MEL.create_material_expression(mat, unreal.MaterialExpressionCustom, -400, 0)
    fade.set_editor_property("output_type", OUT.CMOT_FLOAT1)
    fade.set_editor_property("code", "return O * smoothstep(120., 450., D);")
    names = []
    for n in ("O", "D"):
        p = unreal.CustomInput(); p.set_editor_property("input_name", n); names.append(p)
    fade.set_editor_property("inputs", names)
    if not (MEL.connect_material_expressions(scalar("Opacity", .5)(mat, 200), "", fade, "O") and MEL.connect_material_expressions(expr(mat, unreal.MaterialExpressionPixelDepth, -900, 350), "", fade, "D")
            and (MEL.connect_material_property(fade, "", MP.MP_OPACITY) or MEL.connect_material_property(fade, "return", MP.MP_OPACITY))):
        raise RuntimeError("M_Rain: could not connect the fade")
    MEL.set_material_usage(mat, unreal.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    MEL.recompile_material(mat)
    EAL.save_loaded_asset(mat)


def manifest(): return json.load(open(MODELS + "/manifest.json"))["models"]
def moves(m): return m["kind"] not in ("building", "prop", "street", "object")
def prefix(m): return "V_" if moves(m) else "M_"


def read_glb(path):
    b = open(path, "rb").read()
    return json.loads(b[20:20 + int.from_bytes(b[12:16], "little")])


def models():
    for m in manifest():
        if NAMES and m["name"] not in NAMES:
            continue
        for split in ([False, True] if moves(m) else [False]):
            r = unreal.EarthImport.import_glb(f"{MODELS}/{m['file']}", "/Game/Models", "SM_" + m["name"], f"{MAT}/{prefix(m)}", split, True)
            if not r:
                raise RuntimeError(f"{m['name']} did not import")
        unreal.log(f"EARTHLOG model {m['name']}")


def trees():
    folder = BAKED + "/trees"
    for f in sorted(os.listdir(folder)):
        n = f[:-4]
        if NAMES and n not in NAMES:
            continue
        if not unreal.EarthImport.import_glb(f"{folder}/{f}", "/Game/Models", "SM_" + n, MAT + "/M_", False, True):
            raise RuntimeError(f"{n} did not import")


def sounds():
    """Made by Tools/sounds.mjs. A recording with the same name in unreal/Sounds goes first."""
    folder, better = BAKED + "/sounds", ROOT + "/unreal/Sounds"
    for f in sorted(f for f in os.listdir(folder) if f.endswith(".wav") and os.path.isfile(f"{folder}/{f}")):
        file = f"{better}/{f}" if os.path.exists(f"{better}/{f}") else f"{folder}/{f}"
        task = unreal.AssetImportTask()
        for k, v in dict(filename=file, destination_path="/Game/Sounds", destination_name="S_" + f[:-4], automated=True, replace_existing=True, save=True).items():
            task.set_editor_property(k, v)
        TOOLS.import_asset_tasks([task])
        if not unreal.load_asset("/Game/Sounds/S_" + f[:-4]):
            raise RuntimeError(f"{f} did not import")


def city():
    c = unreal.TextureCompressionSettings
    for t in json.load(open(BAKED + "/city.json"))["tiles"]:
        if NAMES and t not in NAMES:
            continue
        g = texture(f"{BAKED}/{t}_ground.png", "/Game/City", f"T_{t}_ground", True, clamp=True)
        k = texture(f"{BAKED}/{t}_kind.png", "/Game/City", f"T_{t}_kind", False, clamp=True)
        i = asset(f"MI_{t}_ground", "/Game/City", unreal.MaterialInstanceConstant, unreal.MaterialInstanceConstantFactoryNew())
        MEL.set_material_instance_parent(i, unreal.load_asset(MAT + "/M_Ground"))
        MEL.set_material_instance_texture_parameter_value(i, "Ground", g)
        MEL.set_material_instance_texture_parameter_value(i, "Kind", k)
        MEL.update_material_instance(i)
        EAL.save_loaded_asset(i)
        if not unreal.EarthImport.import_glb(f"{BAKED}/{t}.glb", "/Game/City", f"SM_{t}", MAT + "/", True, True):
            raise RuntimeError(f"tile {t} did not import")
        s = unreal.load_asset(f"/Game/City/SM_{t}_terrain")
        s.set_material(0, i)
        EAL.save_loaded_asset(s)
        far(t, i)
        unreal.log(f"EARTHLOG tile {t}")
    beyond()


def far(t, ground):
    """The tile as it looks from kilometres away: one mesh, and one for the leaves."""
    for part in ("far", "leaves"):
        if not os.path.exists(f"{BAKED}/{t}_{part}.glb"):
            continue
        if not unreal.EarthImport.import_glb(f"{BAKED}/{t}_{part}.glb", "/Game/City", f"SM_{t}_{part}", MAT + "/", False, True):
            raise RuntimeError(f"tile {t} {part} did not import")
        if part == "far":
            s = unreal.load_asset(f"/Game/City/SM_{t}_far")
            s.set_material(0, ground)
            EAL.save_loaded_asset(s)


def beyond():
    """The country outside the map. EARTH_NAMES=beyond imports only this."""
    if NAMES and "beyond" not in NAMES:
        return
    # Without Nanite, which would round off places on a mesh of 130 km.
    if not unreal.EarthImport.import_glb(f"{BAKED}/beyond.glb", "/Game/City", "SM_beyond_far", MAT + "/", False, False):
        raise RuntimeError("the land beyond the map did not import")
    unreal.log("EARTHLOG beyond ready")


def fars():
    """Only the far meshes, for tiles that are already imported."""
    beyond()
    for t in json.load(open(BAKED + "/city.json"))["tiles"]:
        if not NAMES or t in NAMES:
            far(t, unreal.load_asset(f"/Game/City/MI_{t}_ground"))


for step in ONLY:
    {"textures": textures, "materials": materials, "models": models, "trees": trees, "sounds": sounds, "city": city, "far": fars}[step]()
    unreal.log(f"EARTHLOG {step} ready")
unreal.log("EARTH ASSETS DONE")
