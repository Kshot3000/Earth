"""Modelling kit for the Earth game. Runs inside Blender.
Units are METRES. X = forward (front of the car), Y = left, Z = up. Ground is z = 0.
The export turns this into glTF (+Y up, front facing +Z) by itself. See README.md for examples."""
import math
import bpy, bmesh
from mathutils import Matrix, Vector

# name: (red, green, blue), roughness, metallic, glow, alpha   (colours are linear, 0 to 1)
LOD = False      # True while build.py makes the light copy for far away

MATS = {
    'paint':       ((.42, .03, .03), .28, .35, 0, 1),     # body colour, the game recolours this one
    'paint2':      ((.80, .80, .78), .35, .10, 0, 1),     # second body colour
    'glass':       ((.02, .028, .032), .04, .0, 0, .55),
    'rim':         ((.55, .56, .58), .25, .75, 0, 1),
    'steel':       ((.35, .36, .38), .45, .9, 0, 1),
    'tire':      ((.012, .012, .013), .85, 0, 0, 1),
    'trim':        ((.02, .02, .022), .6, 0, 0, 1),       # black plastic, wheel wells, grilles
    'light_front': ((.95, .95, .88), .15, 0, 1.2, 1),
    'light_rear':  ((.55, .01, .01), .2, 0, .5, 1),
    'light_amber': ((.85, .28, .02), .2, 0, .5, 1),
    'light_blue':  ((.02, .08, .9), .2, 0, 1., 1),
    'white':       ((.80, .80, .78), .5, 0, 0, 1),
    'red':         ((.55, .02, .02), .5, 0, 0, 1),
    'yellow':      ((.80, .42, .02), .45, 0, 0, 1),
    'green':       ((.02, .16, .06), .5, 0, 0, 1),
    'concrete':    ((.42, .41, .39), .9, 0, 0, 1),
    'brick':       ((.30, .10, .065), .9, 0, 0, 1),
    'cream_brick': ((.58, .47, .30), .9, 0, 0, 1),
    'wood':        ((.20, .11, .055), .8, 0, 0, 1),
    'siding':      ((.66, .66, .62), .7, 0, 0, 1),
    'shingle':     ((.065, .06, .058), .95, 0, 0, 1),
    'leaf':        ((.07, .16, .03), .9, 0, 0, 1),
    'skin':        ((.62, .36, .24), .55, 0, 0, 1),       # people: the game recolours these five
    'hair':        ((.06, .035, .02), .7, 0, 0, 1),
    'jacket':      ((.03, .07, .13), .75, 0, 0, 1),
    'trousers':    ((.035, .04, .055), .85, 0, 0, 1),
    'shoes':       ((.02, .017, .015), .5, 0, 0, 1),
    'bark':        ((.10, .07, .045), .95, 0, 0, 1),
}


def _mat(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    if name not in MATS:
        raise SystemExit(f"FAIL unknown material '{name}'. Use one of {sorted(MATS)} or call new_mat() first.")
    c, rough, metal, glow, alpha = MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes['Principled BSDF']
    n.inputs['Base Color'].default_value = (*c, 1)
    n.inputs['Roughness'].default_value = rough
    n.inputs['Metallic'].default_value = metal
    n.inputs['Alpha'].default_value = alpha
    if alpha < 1:
        m.surface_render_method = 'BLENDED'
    if glow:
        n.inputs['Emission Color'].default_value = (*c, 1)
        n.inputs['Emission Strength'].default_value = glow
    return m


def new_mat(name, color, rough=.6, metal=0, glow=0):
    MATS[name] = (color, rough, metal, glow, 1)


class Model:
    def __init__(self):
        self.parts = {'body': [(0, 0, 0), []]}
        self.now = 'body'

    # ---- parts that move on their own in the game
    def part(self, name, pivot=(0, 0, 0)):
        """Everything after this call goes into the node `name`, which turns around `pivot`. part('body') goes back."""
        self.parts.setdefault(name, [tuple(pivot), []])
        self.now = name

    def _add(self, bm, mat, bevel=0, seg=2, sharp=35, cuts=(), mats=None, turn=True):
        if bevel > 0 and not LOD:
            bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .5], offset=bevel, segments=seg, affect='EDGES', profile=.5, clamp_overlap=True)
        if turn:
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        names = mats or [mat]
        me = bpy.data.meshes.new('m')
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new('o', me)
        bpy.context.scene.collection.objects.link(ob)
        for n in names + (['trim'] if cuts else []):
            me.materials.append(_mat(n))
        for cut in cuts:
            cb = bmesh.new()
            if len(cut) == 5:
                x, y, z, r, w = cut
                bmesh.ops.create_cone(cb, cap_ends=True, segments=10 if LOD else 28, radius1=r, radius2=r, depth=w, matrix=Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
            else:
                x, y, z, sx, sy, sz = cut
                bmesh.ops.create_cube(cb, size=1, matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((sx, sy, sz, 1)))
            for f in cb.faces:
                f.material_index = len(names)
            cm = bpy.data.meshes.new('c')
            cb.to_mesh(cm)
            cb.free()
            for n in names + ['trim']:
                cm.materials.append(_mat(n))
            co = bpy.data.objects.new('c', cm)
            bpy.context.scene.collection.objects.link(co)
            mod = ob.modifiers.new('b', 'BOOLEAN')
            mod.object, mod.operation, mod.solver = co, 'DIFFERENCE', 'EXACT'
            bpy.context.view_layer.objects.active = ob
            bpy.ops.object.modifier_apply(modifier='b')
            bpy.data.objects.remove(co)
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        lim = math.radians(sharp)
        for f in bm.faces:
            f.smooth = True
        for e in bm.edges:
            e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(9) < lim
        bm.to_mesh(ob.data)
        bm.free()
        self.parts[self.now][1].append(ob)
        return ob

    # ---- shapes
    def box(self, x, y, z, sx, sy, sz, mat, bevel=.01, top=(1, 1), shift=0):
        """Centre x,y,z and size. top=(a,b) shrinks the upper face in X and Y, shift slides the upper face forward."""
        if LOD and sorted((sx, sy, sz))[1] < .12:
            return
        a, b, c = sx / 2, sy / 2, sz / 2
        bm = bmesh.new()
        v = [bm.verts.new((x + i * a * (top[0] if k > 0 else 1) + (shift if k > 0 else 0), y + j * b * (top[1] if k > 0 else 1), z + k * c)) for k in (-1, 1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for q in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
            bm.faces.new([v[i] for i in q])
        self._add(bm, mat, min(bevel, .3 * min(sx, sy, sz)))

    def both(self, fn):
        """Calls fn(1) for the left side and fn(-1) for the right side. Multiply every y by that number."""
        fn(1)
        fn(-1)

    def lathe(self, prof, mat, at=(0, 0, 0), axis=(0, 0, 1), seg=20, sharp=35, caps=True):
        """Turns a list of (distance along axis, radius) around the axis, starting at `at`. For wheels, posts, domes, hydrants."""
        if LOD:
            seg = max(5, min(8, seg // 2))
        q = Vector((0, 0, 1)).rotation_difference(Vector(axis).normalized()).to_matrix()
        bm = bmesh.new()
        rings = []
        for t, r in prof:
            ring = [(0, 0)] if r < 1e-4 else [(math.cos(2 * math.pi * i / seg) * r, math.sin(2 * math.pi * i / seg) * r) for i in range(seg)]
            rings.append([bm.verts.new(Vector(at) + q @ Vector((u, w, t))) for u, w in ring])
        for a, b in zip(rings, rings[1:]):
            for i in range(seg):
                vs = []
                for v in (a[i % len(a)], a[(i + 1) % len(a)], b[(i + 1) % len(b)], b[i % len(b)]):
                    if v not in vs:
                        vs.append(v)
                if len(vs) > 2:
                    bm.faces.new(vs)
        for r in (rings[0], rings[-1]):
            if caps and len(r) > 2:
                bm.faces.new(r)
        self._add(bm, mat, sharp=sharp)

    def limb(self, rows, mat, seg=14, smooth=1, power=2.0, caps=True, sharp=70):
        """A smooth skin round a body part, from the bottom ring to the top ring: legs, arms, torso, head, hair, shoes.
        rows: list of (x, y, z, rx, ry): middle of the ring, half its depth (forward) and half its width (sideways).
        smooth: extra rings between the rows. power 2 is an oval, 2.6 is a rounded box (shoes, chest).
        Returns the skin, so that area() can colour parts of it."""
        if LOD:
            seg, smooth = max(5, seg // 3), 0
            if len(rows) > 5:
                rows = rows[:1] + rows[1:-1:2] + rows[-1:]
        fine = []
        for i in range(len(rows) - 1):
            p = [rows[max(i - 1, 0)], rows[i], rows[i + 1], rows[min(i + 2, len(rows) - 1)]]
            for k in range(smooth + 1):
                t = k / (smooth + 1)
                r = []
                for a, b, c, d in zip(*p):
                    v = .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
                    r.append(min(max(v, min(b, c)), max(b, c)))
                fine.append(r)
        fine.append(rows[-1])
        bm, e, rings = bmesh.new(), 2 / power, []
        for x, y, z, rx, ry in fine:
            ring = []
            for i in range(seg):
                c, s = math.cos(2 * math.pi * i / seg), math.sin(2 * math.pi * i / seg)
                ring.append(bm.verts.new((x + math.copysign(abs(c) ** e, c) * rx, y + math.copysign(abs(s) ** e, s) * ry, z)))
            rings.append(ring)
        for a, b in zip(rings, rings[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                bm.faces.new((a[i], a[j], b[j], b[i]))
        if caps:
            bm.faces.new(rings[0][::-1])
            bm.faces.new(rings[-1])
        return self._add(bm, mat, sharp=sharp)

    def rod(self, a, b, r, mat, r2=None, seg=10):
        """A round bar from point a to point b."""
        a, b = Vector(a), Vector(b)
        self.lathe([(0, r), ((b - a).length, r if r2 is None else r2)], mat, a, b - a, seg)

    def ball(self, x, y, z, sx, sy, sz, mat, seg=16):
        if LOD:
            if max(sx, sy, sz) < .07:
                return
            seg = 7
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg // 2), radius=.5, matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((sx, sy, sz, 1)))
        self._add(bm, mat, sharp=60)

    def sheet(self, points, thick, mat, bevel=0):
        """A flat plate: 3 or more corner points in order, `thick` metres thick. For wings, fins, signs, roof halves."""
        P = [Vector(p) for p in points]
        n = (P[1] - P[0]).cross(P[2] - P[0]).normalized() * thick / 2
        bm = bmesh.new()
        A = [bm.verts.new(p + n) for p in P]
        B = [bm.verts.new(p - n) for p in P]
        bm.faces.new(A)
        bm.faces.new(B[::-1])
        for i in range(len(P)):
            j = (i + 1) % len(P)
            bm.faces.new((A[j], A[i], B[i], B[j]))
        self._add(bm, mat, bevel)

    def panes(self, at, face, items, mat):
        """Many flat pieces on one upright wall, for windows of large buildings. Only the faces you can see are made,
        so it costs a third of a box. at = (x, y, z) a point on the wall, face = (1, 0), (-1, 0), (0, 1) or (0, -1),
        the way the wall looks. items: (u0, u1, z0, z1, depth): u runs along the wall (+Y on front and back walls, +X on
        side walls), depth is how far the piece stands out. Pieces with depth over 4 cm also get their two long edges."""
        n = Vector((face[0], face[1], 0))
        u = Vector((0, 1, 0)) if face[0] else Vector((1, 0, 0))
        up, o = Vector((0, 0, 1)), Vector(at)
        bm = bmesh.new()

        def quad(ps, look):
            if (ps[1] - ps[0]).cross(ps[2] - ps[0]).dot(look) < 0:
                ps = ps[::-1]
            bm.faces.new([bm.verts.new(p) for p in ps])
        for a, b, c, d, t in items:
            P = [o + u * x + up * z for x, z in ((a, c), (b, c), (b, d), (a, d))]
            F = [p + n * t for p in P]
            quad(F, n)
            if t > .04 and not LOD:
                for i, j, look in (((0, 1, -up), (2, 3, up)) if b - a > d - c else ((1, 2, u), (3, 0, -u))):
                    quad([P[i], P[j], F[j], F[i]], look)
        self._add(bm, mat, turn=False)

    def loft(self, stations, mat, smooth=3, mats=None, cuts=(), sharp=32):
        """A smooth skin through cross-sections, for car bodies, cabins and aircraft.
        stations: list of (x, [(y, z), ...]). The points are the LEFT half only, from the bottom middle, round the
        side, to the top middle; the right half is mirrored. Every station needs the same number of points.
        smooth: extra rings between stations (0 = straight). mats(i, j) may return another material for the strip
        between station i and i+1 and between point j and j+1, or 'none' to leave that strip open.
        cuts: holes. (x, y, z, radius, width) is a round wheel well, (x, y, z, sx, sy, sz) a box, for the inside of a car.
        Returns the skin, so that area() can colour parts of it."""
        if LOD:
            smooth = min(smooth, 1 if len(stations) < 6 else 0)
            cuts = [c for c in cuts if len(c) == 5]
        n = len(stations[0][1])
        for x, p in stations:
            if len(p) != n:
                raise SystemExit(f'FAIL loft: station x={x} has {len(p)} points, the first has {n}')
        S = [(x, p) for x, p in stations]
        fine = []
        for i in range(len(S) - 1):
            p0, p1, p2, p3 = S[max(i - 1, 0)], S[i], S[i + 1], S[min(i + 2, len(S) - 1)]
            for k in range(smooth + 1):
                t = k / (smooth + 1)

                def h(a, b, c, d, xa=p0[0], xb=p1[0], xc=p2[0], xd=p3[0]):
                    # Monotone tangents, so the skin never bulges past its stations.
                    s0, s1, s2 = (b - a) / ((xb - xa) or 1), (c - b) / ((xc - xb) or 1e-9), (d - c) / ((xd - xc) or 1)
                    if xb == xa: s0 = s1
                    if xd == xc: s2 = s1
                    m1 = 0 if s0 * s1 <= 0 else 2 * s0 * s1 / (s0 + s1)
                    m2 = 0 if s1 * s2 <= 0 else 2 * s1 * s2 / (s1 + s2)
                    L = xc - xb
                    return (2*t**3-3*t**2+1)*b + (t**3-2*t**2+t)*L*m1 + (-2*t**3+3*t**2)*c + (t**3-t**2)*L*m2
                fine.append((p1[0] + (p2[0] - p1[0]) * t, [(h(p0[1][j][0], p1[1][j][0], p2[1][j][0], p3[1][j][0]), h(p0[1][j][1], p1[1][j][1], p2[1][j][1], p3[1][j][1])) for j in range(n)], i))
        fine.append((S[-1][0], S[-1][1], len(S) - 2))
        names = [mat]
        bm = bmesh.new()
        rings = []
        for x, p, _ in fine:
            L = [bm.verts.new((x, y, z)) for y, z in p]
            R = [L[j] if abs(p[j][0]) < 1e-5 else bm.verts.new((x, -p[j][0], p[j][1])) for j in range(n)]
            rings.append((L, R))

        def face(vs, m):
            u = []
            for v in vs:
                if v not in u:
                    u.append(v)
            if len(u) > 2 and m != 'none':
                if m not in names:
                    names.append(m)
                bm.faces.new(u).material_index = names.index(m)
        for k in range(len(rings) - 1):
            for j in range(n - 1):
                m = (mats(fine[k][2], j) if mats else None) or mat
                for s in (0, 1):
                    a, b = rings[k][s], rings[k + 1][s]
                    face((a[j], a[j + 1], b[j + 1], b[j]), m)
        for L, R in (rings[0], rings[-1]):
            face(L + [v for v in R[::-1]], mat)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        return self._add(bm, mat, sharp=sharp, cuts=cuts, mats=names)

    def area(self, skin, mat, x=(-99, 99), y=(-99, 99), z=(-99, 99), depth=0, mirror=True):
        """Colours the piece of a loft's surface that lies inside this box, so it follows the curve exactly.
        Use it for lamps, grilles, plates, door gaps and stripes. depth sinks it into the surface (metres).
        mirror does the same on the right side. y counts from the middle, left is positive."""
        thin = min(b - a for a, b in (x, y, z))
        if LOD and thin < .06:
            return
        for s in ((1, -1) if mirror and y[0] >= 0 else (1,)):
            Y = y if s == 1 else (-y[1], -y[0])
            box = (x, Y, z)
            bm = bmesh.new()
            bm.from_mesh(skin.data)

            def near():
                return [f for f in bm.faces if all(max(v.co[a] for v in f.verts) > box[a][0] and min(v.co[a] for v in f.verts) < box[a][1] for a in range(3))]
            for a in range(3):
                for v in box[a]:
                    if abs(v) < 90:
                        fs = near()
                        geo = fs + list({e for f in fs for e in f.edges}) + list({q for f in fs for q in f.verts})
                        no = Vector((0, 0, 0))
                        no[a] = 1
                        bmesh.ops.bisect_plane(bm, geom=geo, plane_co=no * v, plane_no=no, dist=1e-5)
            hit = [f for f in bm.faces if all(box[a][0] <= f.calc_center_median()[a] <= box[a][1] for a in range(3))]
            if not hit:
                raise SystemExit(f'FAIL area {mat}: no surface inside x={x} y={Y} z={z}')
            if mat not in [q.name for q in skin.data.materials]:
                skin.data.materials.append(_mat(mat))
            k = [q.name for q in skin.data.materials].index(mat)
            if depth and not LOD:
                n = {}
                for f in hit:
                    for q in f.verts:
                        n[q.co.copy().freeze()] = n.get(q.co.copy().freeze(), Vector((0, 0, 0))) + f.normal
                for f in hit:
                    f.material_index = k
                new = bmesh.ops.extrude_face_region(bm, geom=hit)['geom']
                bmesh.ops.delete(bm, geom=[f for f in hit if f.is_valid], context='FACES')
                for q in new:
                    if isinstance(q, bmesh.types.BMVert):
                        q.co -= n.get(q.co.copy().freeze(), Vector((0, 0, 0))).normalized() * depth
                bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
                for f in bm.faces:
                    f.smooth = True
                bm.normal_update()
                for e in bm.edges:
                    if len(e.link_faces) != 2 or e.calc_face_angle(9) > .56:
                        e.smooth = False
            else:
                for f in hit:
                    f.material_index = k
            bm.to_mesh(skin.data)
            bm.free()

    def arch(self, x, y, z, r, wide=.055, thick=.05, mat='trim'):
        """A smooth lip round the top half of a wheel well. x,z,r = the same numbers as the round cut in the skin,
        y = the outside of the skin there (negative on the right side). It sticks out about 1.5 cm."""
        s = 1 if y > 0 else -1
        n = 6 if LOD else 18
        ys = (y - s * thick, y + s * .015)
        bm = bmesh.new()
        rows = []
        for i in range(n + 1):
            a = math.radians(-12 + 204 * i / n)
            rows.append([bm.verts.new((x + math.cos(a) * q, yy, z + math.sin(a) * q)) for q, yy in ((r - .01, ys[0]), (r - .01, ys[1]), (r + wide, ys[1] - s * .008), (r + wide, ys[0]))])
        for a, b in zip(rows, rows[1:]):
            for k in range(4):
                bm.faces.new((a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]))
        bm.faces.new(rows[0])
        bm.faces.new(rows[-1])
        self._add(bm, mat)

    def wing(self, sections, mat, up=(0, 0, 1), sharp=40):
        """A smooth aerofoil skin: wings, tailplanes, fins, propeller and rotor blades.
        sections: list of (x, y, z, chord, thickness) from one tip to the other. x,y,z is the FRONT edge of that section,
        the chord runs backward from there. up=(0,0,1) for wings, (0,1,0) for upright fins. A tilted up twists the blade."""
        up = Vector(up).normalized()
        back = Vector((-1, 0, 0))
        back = (back - up * back.dot(up)).normalized()
        P = [(0, 0), (.04, .55), (.15, .9), (.32, 1), (.65, .62), (1, .04)]
        if LOD:
            P = [(0, 0), (.25, 1), (1, .04)]
        shape = P + [(a, -b * .55) for a, b in P[:0:-1]]
        bm = bmesh.new()
        rings = [[bm.verts.new(Vector((x, y, z)) + back * c * a + up * t * b * .62) for a, b in shape] for x, y, z, c, t in sections]
        for r, q in zip(rings, rings[1:]):
            for i in range(len(shape)):
                k = (i + 1) % len(shape)
                bm.faces.new((r[i], r[k], q[k], q[i]))
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1][::-1])
        self._add(bm, mat, sharp=sharp)

    def seat(self, x, y, z, w=.52):
        """A car seat facing forward. z is the height of the cushion."""
        if not LOD:
            self.box(x, y, z - .07, .52, w, .16, 'trim', .04)
            self.box(x - .30, y, z + .27, .15, w, .62, 'trim', .05, shift=-.12)
            self.box(x - .42, y, z + .66, .10, w * .5, .16, 'trim', .03)

    def wheel(self, name, x, y, r, w, rim='rim', spokes=5):
        """A wheel as its own node. x,y = middle of the tyre, r = radius, w = width. It stands on the ground."""
        back = self.now
        self.part(name, (x, y, r))
        s = 1 if y >= 0 else -1
        ax, c = (0, s, 0), (x, y, r)
        self.lathe([(-w * .42, r * .62), (-w / 2, r * .72), (-w / 2, r * .9), (-w * .36, r), (w * .36, r), (w / 2, r * .9), (w / 2, r * .72), (w * .42, r * .62)], 'tire', c, ax, 28, caps=False)
        self.lathe([(-w * .3, r * .64), (w * .43, r * .66), (w * .45, r * .63), (w * .36, r * .57)], rim, c, ax, 28, caps=False)
        self.lathe([(w * .08, 0), (w * .1, r * .6)], 'tire', c, ax, 20)
        if LOD:
            self.lathe([(w * .34, r * .6), (w * .36, 0)], rim, c, ax, 14)
        else:
            self.lathe([(w * .1, r * .16), (w * .4, r * .15), (w * .43, r * .1), (w * .43, 0)], rim, c, ax, 14)
        for i in range(spokes):
            a = 2 * math.pi * i / spokes
            d = Vector((math.cos(a), 0, math.sin(a)))
            p = Vector(c)
            t = Vector((-d.z, 0, d.x)) * r * .075
            o = Vector((0, s * w * .33, 0))
            if LOD:
                break
            self.sheet([p + o + d * r * .1 + t * 1.5, p + o + d * r * .6 + t, p + o + d * r * .6 - t, p + o + d * r * .1 - t * 1.5], w * .12, rim)
        self.part(back)

    # ---- called by build.py
    def finish(self):
        out = []
        turn = Matrix.Rotation(-math.pi / 2, 4, 'Z')
        for name, (pivot, obs) in self.parts.items():
            if not obs:
                continue
            bpy.ops.object.select_all(action='DESELECT')
            for o in obs:
                o.select_set(True)
            bpy.context.view_layer.objects.active = obs[0]
            if len(obs) > 1:
                bpy.ops.object.join()
            o = bpy.context.view_layer.objects.active
            o.data.transform(turn @ Matrix.Translation(-Vector(pivot)))
            o.location = turn @ Vector(pivot)
            o.name = o.data.name = name
            out.append(o)
        for o in out:
            if o.name != 'body' and 'body' in bpy.data.objects:
                o.parent = bpy.data.objects['body']
        return out
