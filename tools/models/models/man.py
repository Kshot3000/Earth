"""Adult man in winter clothes; woman.py uses the same figure with other numbers.
Every body part is its own node with its origin at the joint, because the game bends them there. Do not move the
joints: hip z .92, knee .50, shoulder 1.42, elbow 1.14, neck 1.50."""
import math
import bmesh
import kit

# Head without features: z, reach to the front, reach to the back, half width.
SKULL = [(1.548, .066, .010, .018), (1.556, .082, .028, .036), (1.572, .088, .044, .048), (1.605, .088, .062, .0585), (1.632, .087, .078, .066),
         (1.658, .087, .091, .0705), (1.684, .089, .099, .0735), (1.710, .090, .102, .0745), (1.732, .085, .099, .072), (1.752, .074, .091, .065),
         (1.768, .057, .075, .053), (1.781, .034, .049, .033), (1.788, .006, .010, .006)]


def few(rows, *keep):
    """All rings, or only the named ones in the light copy."""
    return [rows[i] for i in keep] if kit.LOD else rows


def at(rows, z):
    z = min(max(z, rows[0][0]), rows[-1][0])
    for a, b in zip(rows, rows[1:]):
        if z <= b[0]:
            t = (z - a[0]) / (b[0] - a[0])
            return [p + (q - p) * t for p, q in zip(a[1:], b[1:])]


def bump(d, s):
    return math.exp(-(d / s) ** 2)


def skull(a, z, f):
    fr, bk, w = at(SKULL, z)
    if f and z < 1.64:
        w *= .93
    c, s = math.cos(a), math.sin(a)
    return (c * (fr if c > 0 else bk), s * w)


def face(a, z, f):
    """The point of the head at angle a (0 is the nose) and height z, with brow, eyes, nose, mouth and chin."""
    x, y = skull(a, z, f)
    if math.cos(a) <= 0:
        return x, y
    u = abs(y)
    big = .8 if f else 1
    if 1.626 < z < 1.694:                                             # nose: bridge to tip, then under the tip
        t = (1.694 - z) / (1.694 - 1.641)
        up = .003 + .020 * t ** 1.3 if t < 1 else .023 * max(0, (z - 1.626) / .015)
        x += big * up * bump(y, .0065 + .0045 * min(t, 1))
        x += big * .006 * bump(u - .012, .005) * bump(z - 1.637, .006)  # nostril wings
    x += (.003 if f else .006) * bump(u - .028, .020) * bump(z - 1.698, .008)
    x -= .010 * bump(u - .031, .014) * bump(z - 1.676, .010)
    x += .005 * bump(u - .043, .015) * bump(z - 1.652, .014)
    lip = 1.25 if f else 1
    x += lip * .0050 * bump(u, .020) * bump(z - 1.6135, .0045) + lip * .0052 * bump(u, .018) * bump(z - 1.6010, .0045)
    x -= .0040 * bump(u, .024) * bump(z - 1.6072, .0026) + .003 * bump(u, .02) * bump(z - 1.590, .006)
    x += (.004 if f else .007) * bump(u, .017) * bump(z - 1.571, .011)
    return x, y


def grid(m, cols, rows, point, mat, sharp=80, top=None):
    """A skin from a function: point(a, k) for every angle in cols (left half, mirrored) and row k, bottom to top."""
    full = [-a for a in cols[:0:-1] if a < math.pi - 1e-6] + cols
    bm = bmesh.new()
    V = [[bm.verts.new(point(a, k)) for a in full] for k in rows]
    n = len(full)
    for p, q in zip(V, V[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((p[i], p[j], q[j], q[i]))
    bm.faces.new(V[-1])
    return m._add(bm, mat, sharp=sharp)


def head(m, f):
    if kit.LOD:
        cols = [math.radians(d) for d in (0, 40, 85, 130, 180)]
        rows = [1.548, 1.572, 1.605, 1.641, 1.70, 1.75, 1.788]
    else:
        cols = [math.asin(y / .0735) for y in (0, .006, .012, .0185, .025, .032, .040, .049, .060)] + [math.radians(d) for d in (78, 100, 140, 180)]
        rows = [1.548, 1.555, 1.563, 1.572, 1.581, 1.590, 1.5965, 1.601, 1.6045, 1.6072, 1.610, 1.6135, 1.619, 1.626, 1.632, 1.637, 1.643, 1.651, 1.660, 1.668, 1.676, 1.684, 1.691, 1.698, 1.712, 1.735, 1.765, 1.788]

    def skin(a, z):
        x, y = face(a, z, f)
        k = .86 if kit.LOD and (abs(a) > 1.4 or z > 1.72) else 1        # light copy: keep the scalp well under the coarse hair
        return x * k, y * k, z - (.02 if k < 1 and z > 1.76 else 0)
    grid(m, cols, rows, skin, 'skin')
    m.limb(few([(-.012, 0, 1.44, .056, .050 if f else .060), (-.014, 0, 1.50, .052, .046 if f else .055), (-.014, 0, 1.56, .054, .048 if f else .055), (-.018, 0, 1.61, .056, .050)], 0, 3), 'skin', 12, 0)

    # Hair: the same head shape pushed outward, starting at the hairline of each angle.
    line = [(0, 1.744), (28, 1.742), (50, 1.728), (66, 1.700), (80, 1.668), (90, 1.672), (100, 1.690), (112, 1.640), (130, 1.606), (180, 1.596)]
    if f:
        line = [(0, 1.750), (25, 1.744), (48, 1.722), (62, 1.680), (74, 1.600), (84, 1.480), (100, 1.425), (130, 1.412), (180, 1.408)]
    thick = .017 if f else .011
    hc = [math.radians(d) for d in ((0, 40, 72, 100, 140, 180) if kit.LOD else (0, 14, 28, 44, 58, 70, 80, 90, 102, 118, 138, 160, 180))]
    steps = [0, .3, .65, .9, 1] if kit.LOD else [0, .06, .17, .33, .50, .68, .84, .94, 1]

    def lock(a, t):
        d = math.degrees(abs(a))
        z0 = next(p[1] + (q[1] - p[1]) * (d - p[0]) / (q[0] - p[0]) for p, q in zip(line, line[1:]) if d <= q[0] + 1e-6)
        z = z0 + (1.788 - z0) * t
        x, y = skull(a, max(z, 1.66) if f else z, f)
        if f and z < 1.60:                                              # long hair falls towards the neck
            k = (1.60 - z) / .19
            x, y = x * (1 - .14 * k) - .012 * k, y * (1 - .10 * k)
        edge = min(1, (.06 if d < 70 else .5) + t * (4 if f else 4.5))
        o = thick * edge * (1 + .16 * math.sin(d * .33 + z * 90) * min(1, 6 * t * (1 - t)))
        r = math.hypot(x, y) or 1
        lift = (.010 if f else .012) * max(0, (z - 1.735) / .053)
        return x * (1 + o / r), y * (1 + o / r), z + lift
    grid(m, hc, steps, lock, 'hair', 70)

    def side(s):
        if not f:
            m.ball(-.006, s * .0745, 1.664, .032, .018, .056, 'skin', 10)
        if kit.LOD:
            return
        w = 1.08 if f else 1
        X = face(math.asin(.031 / .073), 1.676, f)[0]
        m.ball(X - .0045, s * .031, 1.676, .020, .025 * w, .0125 * w, 'white', 8)
        m.ball(X + .0012, s * .0305, 1.6762, .0115, .0108 * w, .0112 * w, 'trim', 8)
        on = lambda y, z, o: (face(math.asin(y / .0735), z, f)[0] + o, s * y, z)
        lid = [on(.019, 1.6750, .003), on(.026, 1.6822, .0065), on(.036, 1.6822, .0065), on(.044, 1.6755, .003)]
        for a, b in zip(lid, lid[1:]):                                   # upper lid
            m.rod(a, b, .0016 if f else .0013, 'trim' if f else 'skin', seg=4)
        r = .0018 if f else .0030
        brow = [on(.016, 1.6950, .001), on(.029, 1.6995, .001), on(.040, 1.6985, .001), on(.049, 1.6930, .001)]
        for a, b, p, q in zip(brow, brow[1:], (.8, 1, .9), (1, .9, .4)):
            m.rod(a, b, r * p, 'hair', r * q, seg=5)
    m.both(side)


def figure(m, f=False):
    k = -.020 if f else 0                                               # a woman's shoulders are narrower
    if f:
        torso = [(0, 0, .74, .172, .196), (0, 0, .76, .174, .198), (0, 0, .86, .156, .188), (0, 0, .95, .138, .176), (0, 0, 1.05, .112, .147), (0, 0, 1.10, .108, .142), (.006, 0, 1.20, .122, .154),
                 (.010, 0, 1.29, .134, .166), (.004, 0, 1.36, .118, .172), (0, 0, 1.40, .104, .168), (-.004, 0, 1.43, .092, .146), (-.006, 0, 1.46, .076, .108), (-.008, 0, 1.485, .066, .078)]
    else:
        torso = [(0, 0, .80, .144, .182), (0, 0, .82, .150, .188), (0, 0, .92, .144, .186), (0, 0, 1.02, .132, .180), (0, 0, 1.12, .126, .176), (.004, 0, 1.24, .132, .184),
                 (.006, 0, 1.33, .134, .194), (.002, 0, 1.385, .122, .194), (0, 0, 1.42, .108, .176), (-.004, 0, 1.45, .092, .138), (-.006, 0, 1.475, .078, .102), (-.008, 0, 1.49, .070, .084)]
    P = 2.35
    if kit.LOD:                                                          # five rings that keep the outline
        n = (0, 3, 5, 8, 10, 12) if f else (0, 4, 6, 8, 9, 11)
        for a, b in zip(n, n[1:]):
            m.limb([torso[a], torso[b]], 'jacket', 24, 0, P, caps=False)
    else:
        m.limb(torso, 'jacket', 16, 0, P)
        m.limb([(0, 0, .84, .108, .150), (0, 0, .99, .100, .140)], 'trousers', 12, 0)
    neck = .070 if f else .078
    m.limb([(-.008, 0, 1.455, neck + .014, neck + .018), (-.006, 0, 1.50, neck + .002, neck + .002), (-.008, 0, 1.535, neck - .002, neck - .004), (-.008, 0, 1.537, neck - .012, neck - .014), (-.008, 0, 1.50, neck - .014, neck - .016)], 'jacket', 14, 0, caps=False)

    def front(y, z, o=.001):                                            # a point on the front of the jacket
        for a, b in zip(torso, torso[1:]):
            if z <= b[2]:
                t = (z - a[2]) / (b[2] - a[2])
                x, rx, ry = (a[i] + (b[i] - a[i]) * t for i in (0, 3, 4))
                return (x + rx * (1 - (abs(y) / ry) ** P) ** (1 / P) + o, y, z)
    if not kit.LOD:
        zs = [r[2] for r in torso[1:-2]]
        for a, b in zip(zs, zs[1:]):
            m.rod(front(0, a), front(0, b), .0045, 'trim', seg=4)
        m.both(lambda s: m.rod(front(s * .085, 1.03 if f else 1.02), front(s * .135, .90 if f else .89), .004, 'trim', seg=4))
    if f and not kit.LOD:                                               # belt
        m.limb([(0, 0, 1.055, .116, .151), (0, 0, 1.06, .119, .154), (0, 0, 1.09, .116, .151), (0, 0, 1.095, .112, .146)], 'trim', 16, 0, P, caps=False)
        m.box(.117, 0, 1.075, .012, .045, .042, 'trim', .003)
    if not f and not kit.LOD:                                           # hood lying on the back
        m.limb([(-.095, 0, 1.415, .030, .060), (-.104, 0, 1.435, .044, .098), (-.100, 0, 1.47, .050, .112), (-.082, 0, 1.505, .044, .098), (-.070, 0, 1.522, .024, .070)], 'jacket', 10, 0)

    m.part('head', (0, 0, 1.50))
    head(m, f)

    def side(s):
        n = 'L' if s > 0 else 'R'
        g = .90 if f else 1
        Y = lambda y: s * (y + k * max(0, min(1, (y and 1))))
        m.part('upper_arm_' + n, (0, s * .19, 1.42))
        m.limb(few([(0, Y(.233), 1.115, .046 * g, .043 * g), (0, Y(.230), 1.17, .050 * g, .045 * g), (0, Y(.220), 1.26, .054 * g, .048 * g), (0, Y(.204), 1.35, .059 * g, .049 * g), (0, Y(.190), 1.395, .054 * g, .043 * g), (0, Y(.178), 1.422, .034 * g, .026 * g)], 0, 2, 3, 5), 'jacket', 10, 0)
        m.part('forearm_' + n, (0, s * .232, 1.14))
        m.limb(few([(.012, Y(.243), .885, .037 * g, .034 * g), (.011, Y(.243), .90, .040 * g, .037 * g), (.007, Y(.240), 1.00, .044 * g, .040 * g), (.002, Y(.235), 1.10, .047 * g, .043 * g), (0, Y(.232), 1.155, .045 * g, .042 * g)], 0, 4), 'jacket', 10, 0)
        m.limb(few([(.014, Y(.243), .795, .036 * g, .014 * g), (.015, Y(.244), .815, .041 * g, .016 * g), (.013, Y(.244), .850, .036 * g, .017 * g), (.011, Y(.243), .90, .026 * g, .020 * g)], 0, 1, 3), 'skin', 8, 0)
        if not kit.LOD:
            for i, end in enumerate((.722, .708, .712, .730)):          # four fingers, slightly curled
                x = .042 - i * .0185
                m.limb([(x + .010, Y(.232), end, .0055 * g, .0055 * g), (x + .006, Y(.238), end + .025, .0082 * g, .0082 * g), (x, Y(.243), .803, .0092 * g, .0095 * g)], 'skin', 5, 0)
            m.limb([(.070, Y(.232), .775, .006 * g, .006 * g), (.062, Y(.235), .800, .0095 * g, .0095 * g), (.040, Y(.240), .845, .011 * g, .011 * g)], 'skin', 5, 0)
        h = s * .088
        q = .91 if f else 1
        m.part('thigh_' + n, (0, h, .92))
        m.limb(few([(.004, h, .485, .064 * q, .060 * q), (.004, h, .56, .070 * q, .065 * q), (.004, h, .68, .083 * q, .074 * q), (0, h, .82, .098 * q, .084), (0, h, .93, .102 * q, .086)], 0, 3, 4), 'trousers', 12, 0)
        m.part('shin_' + n, (0, h, .50))
        m.limb(few([(-.002, h, .085, .062 * q, .056 * q), (-.002, h, .11, .065 * q, .058 * q), (-.002, h, .15, .058 * q, .053 * q), (-.006, h, .26, .060 * q, .054 * q), (-.010, h, .38, .069 * q, .061 * q), (0, h, .46, .064 * q, .060 * q), (.004, h, .515, .064 * q, .060 * q)], 0, 4, 6), 'trousers', 12, 0)
        w = .90 if f else 1
        if not kit.LOD:
            m.limb([(.042, h, 0, .132 * w, .046 * w), (.042, h, .022, .135 * w, .048 * w)], 'trim', 12, 0, 2.5)
        m.limb(few([(.042, h, 0 if kit.LOD else .020, .130 * w, .045 * w), (.044, h, .046, .128 * w, .046 * w), (.030, h, .070, .108 * w, .044 * w), (.010, h, .096, .076 * w, .044 * w), (0, h, .16, .054 * w, .048 * w)], 0, 1, 3, 4), 'shoes', 12, 0, 2.4)
    m.both(side)
    m.part('body')


def build(m):
    figure(m)
