"""Brick parish church from about 1900: nave, west tower and spire, rounded apse."""
import math


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # A box on a flat face. (cx, cy) is a point on the face, n the outward normal,
    # w runs along the face, d sticks out, z is the centre height.
    def face_box(cx, cy, z, w, d, h, mat, n):
        nx, ny = n
        box(cx + nx * d / 2, cy + ny * d / 2, z, d if nx else w, w if nx else d, h, mat)

    # Nine points of a pointed arch: u runs along the wall, z is up.
    # axis 'x': u is x, fixed is y. axis 'y': u is y, fixed is x.
    def arch_pts(uc, base, spring, peak, w, axis, fixed):
        offs = [(-w / 2, base), (-w / 2, spring),
                (-.38 * w, spring + .45 * (peak - spring)),
                (-.15 * w, spring + .85 * (peak - spring)),
                (0, peak),
                (.15 * w, spring + .85 * (peak - spring)),
                (.38 * w, spring + .45 * (peak - spring)),
                (w / 2, spring), (w / 2, base)]
        if axis == 'x':
            return [(uc + du, fixed, z) for du, z in offs]
        return [(fixed, uc + du, z) for du, z in offs]

    # Tall pointed window on any wall: stone frame, dark back, glass, thin bars, stone sill.
    # (px, py) is the foot of the window on the wall, a the direction it faces in degrees.
    def pointed_window(px, py, a, base=1.6, spring=5.0, peak=6.4, w=1.15):
        c, n = math.cos(math.radians(a)), math.sin(math.radians(a))

        def put(points, out, thick, mat):
            m.sheet([(px + c * out - n * u, py + n * out + c * u, z) for u, z in points], thick, mat)

        def arch(grow):
            q = arch_pts(0, base - grow, spring, peak + grow * 1.5, w + 2 * grow, 'x', 0)
            return [(u, z) for u, _, z in q]
        put(arch(.17), .02, .12, 'concrete')
        put(arch(0), .075, .03, 'trim')
        put(arch(-.03), .10, .015, 'glass')
        t = .03
        put([(-t, base), (t, base), (t, peak - .1), (-t, peak - .1)], .11, .03, 'concrete')
        for z in (base + (spring - base) / 3, base + (spring - base) * 2 / 3, spring):
            put([(-w / 2, z - t), (w / 2, z - t), (w / 2, z + t), (-w / 2, z + t)], .11, .03, 'concrete')
        h = w / 2 + .27
        put([(-h, base - .30), (h, base - .30), (h, base - .12), (-h, base - .12)], .06, .24, 'concrete')

    # ---- nave: walls z .6..7.5, x -8..7.5, y +-5.5; stone foundation .6 high.
    box(-0.25, 0, 0.3, 15.9, 11.4, 0.6, 'concrete')
    box(-0.25, 0, 4.05, 15.5, 11.0, 6.9, 'cream_brick')
    # Rounded end at the back, narrower and lower than the nave. The front half is hidden inside.
    r = 4.4
    m.lathe([(0, 0), (0, r + .2), (.6, r + .2), (.6, 0)], 'concrete', (-8, 0, 0), seg=32)
    m.lathe([(.6, 0), (.6, r), (6.6, r), (6.6, 0)], 'cream_brick', (-8, 0, 0), seg=32)
    m.lathe([(6.42, 0), (6.42, r + .14), (6.62, r + .14), (6.62, 0)], 'concrete', (-8, 0, 0), seg=32)
    m.lathe([(6.60, 0), (6.60, r + .30), (6.68, r + .30), (10.0, .08), (10.05, 0)], 'shingle', (-8, 0, 0), seg=32)
    for a in (130, 180, 230):
        k = math.radians(a)
        pointed_window(-8 + math.cos(k) * (r - .02), math.sin(k) * (r - .02), a, 1.6, 4.4, 5.6, 1.0)

    # ---- nave roof: ridge along X at z = 13.5, eaves y +-5.85 at z = 7.4.
    for s in (1, -1):
        m.sheet([(-8.3, s * 5.95, 7.3), (7.8, s * 5.95, 7.3), (7.8, 0, 13.5), (-8.3, 0, 13.5)], .14, 'shingle')
        box(-0.25, s * 5.98, 7.26, 16.1, .12, .12, 'steel')          # gutter
        box(-0.25, s * 5.56, 7.30, 15.5, .14, .30, 'concrete')
        for x in (7.75, -8.25):                                 # stone edge on the gables
            m.sheet([(x, 0, 13.66), (x, s * 5.98, 7.42), (x, s * 5.98, 7.12), (x, 0, 13.30)], .16, 'concrete')
    box(-0.25, 0, 13.58, 15.9, .2, .10, 'shingle')          # ridge cap
    m.sheet([(7.5, -5.5, 7.5), (7.5, 5.5, 7.5), (7.5, 0, 13.4)], .15, 'cream_brick')  # front gable
    m.sheet([(-7.92, -5.5, 7.5), (-7.92, 5.5, 7.5), (-7.92, 0, 13.4)], .15, 'cream_brick')  # back gable

    # ---- five tall pointed windows a side, buttresses between them.
    for s in (1, -1):
        for x in (-6.0, -3.0, 0.0, 3.0, 6.0):
            pointed_window(x, s * 5.5, 90 * s)
        for x in (-4.5, -1.5, 1.5, 4.5):                   # stepped buttress
            box(x, s * 5.85, 1.8, .9, .7, 2.4, 'cream_brick')       # z .6..3.0
            box(x, s * 5.725, 4.5, .65, .45, 3.0, 'cream_brick')    # z 3.0..6.0
            box(x, s * 5.78, 6.08, .8, .55, .16, 'concrete')        # cap

    # ---- tower: 4.6 x 4.6, x 7.15..11.75, z .6..16.
    box(9.45, 0, 0.3, 5.0, 5.0, 0.6, 'concrete')
    box(9.45, 0, 8.3, 4.6, 4.6, 15.4, 'cream_brick')
    for z in (4.0, 8.0, 12.3):
        box(9.45, 0, z, 4.8, 4.8, .18, 'concrete')          # string courses
    box(9.45, 0, 15.9, 4.9, 4.9, .3, 'concrete')            # top cornice

    # Belfry opening with slats on each of the four faces, near the top.
    def belfry(cx, cy, n):
        face_box(cx, cy, 14.2, 1.5, .06, 1.8, 'trim', n)             # dark recess
        face_box(cx, cy, 15.19, 1.7, .14, .18, 'concrete', n)        # lintel
        face_box(cx, cy, 13.11, 1.7, .14, .18, 'concrete', n)        # sill
        for a in (-.75, .75):
            face_box(cx - n[1] * a, cy + n[0] * a, 14.2, .18, .12, 1.8, 'concrete', n)
        face_box(cx, cy, 14.2, .12, .18, 1.8, 'concrete', n)       # centre mullion
        for z in (13.42, 13.68, 13.94, 14.20, 14.46, 14.72, 14.98):
            face_box(cx, cy, z, 1.5, .16, .10, 'wood', n)            # slats
    belfry(11.75, 0, (1, 0))
    belfry(7.15, 0, (-1, 0))
    belfry(9.45, 2.3, (0, 1))
    belfry(9.45, -2.3, (0, -1))

    # Corner pinnacles: shaft, cap and eight-sided cone.
    for x in (7.4, 11.5):
        for s in (1, -1):
            box(x, s * 2.05, 16.475, .5, .5, .95, 'cream_brick')
            box(x, s * 2.05, 16.98, .6, .6, .12, 'concrete')
            m.lathe([(0, .34), (.15, .36), (1.25, .05), (1.3, 0)], 'shingle',
                    (x, s * 2.05, 17.04), seg=8)

    # Eight-sided spire to z = 23, then a plain cross to z = 24.
    m.lathe([(0, 2.45), (0.2, 2.62), (6.8, 0.14), (7.0, 0)], 'shingle', (9.45, 0, 16), seg=8)
    m.ball(9.45, 0, 23.02, .18, .18, .18, 'steel', seg=10)
    box(9.45, 0, 23.5, .09, .09, 1.0, 'steel')
    box(9.45, 0, 23.68, .09, 1.1, .09, 'steel')

    # Round window over the door, with eight stone spokes, and a pointed window above it.
    m.lathe([(0, 0), (0, 1.28), (.12, 1.28), (.12, 0)], 'concrete', (11.70, 0, 6.0), (1, 0, 0), 28)
    m.lathe([(0, 0), (0, 1.06), (.14, 1.06), (.14, 0)], 'trim', (11.70, 0, 6.0), (1, 0, 0), 28)
    m.lathe([(0, 0), (0, 1.03), (.16, 1.03), (.16, 0)], 'glass', (11.70, 0, 6.0), (1, 0, 0), 28)
    for k in range(4):
        a = math.pi * k / 4
        m.rod((11.86, -math.cos(a) * 1.1, 6 - math.sin(a) * 1.1), (11.86, math.cos(a) * 1.1, 6 + math.sin(a) * 1.1), .035, 'concrete', seg=6)
    m.lathe([(0, 0), (0, .26), (.20, .24), (.20, 0)], 'concrete', (11.70, 0, 6.0), (1, 0, 0), 14)
    pointed_window(11.75, 0, 0, 8.8, 10.4, 11.4, .9)
    for sy in (1, -1):
        pointed_window(9.45, sy * 2.3, 90 * sy, 8.8, 10.4, 11.4, .9)

    # ---- main door at the foot of the tower, front face x = 11.75.
    m.sheet(arch_pts(0, .48, 2.75, 3.82, 2.48, 'y', 11.76), .06, 'concrete')
    m.sheet(arch_pts(0, .6, 2.6, 3.6, 2.2, 'y', 11.79), .04, 'wood')
    box(11.84, 0, 2.1, .05, .06, 2.8, 'trim')               # centre bar
    for s in (1, -1):
        m.ball(11.85, s * .18, 1.9, .1, .1, .1, 'steel', seg=10)
    # Five wide steps, a rail each side.
    for i in range(5):
        top = .15 * (i + 1)
        box(11.75 + .40 * (4.5 - i), 0, top / 2, .40, 3.4, top, 'concrete')
    for s in (1, -1):
        box(13.55, s * 1.55, .55, .08, .08, .8, 'steel')
        box(12.05, s * 1.55, .9, .08, .08, .3, 'steel')
        m.rod((13.55, s * 1.55, .95), (12.05, s * 1.55, 1.05), .04, 'steel', seg=8)
