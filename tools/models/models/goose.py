"""Canada goose, and the shapes that all other animals share:
skin(m, rows, mats, paint) draws a smooth skin along any path, for bodies, necks, heads, legs and tails.
spread(m, s, ...) draws one spread wing of a bird.
Every part is a node with its pivot at the joint, because the game turns it there."""
import math
import bmesh
from mathutils import Vector
import kit


def skin(m, rows, mats, paint=None, seg=12, smooth=1, sharp=70):
    """rows: (x, y, z, half width sideways, half height) along the path, from one end to the other. The rings stand
    square to the path, so it can lie, stand or curve. mats: one material or a list. paint(x, y, z) gives the number
    of the material at that place. smooth: extra rings between the rows."""
    if isinstance(mats, str):
        mats = [mats]
    fine = []
    for i in range(len(rows) - 1):
        p = [rows[max(i - 1, 0)], rows[i], rows[i + 1], rows[min(i + 2, len(rows) - 1)]]
        for k in range(smooth + 1):
            t = k / (smooth + 1)
            fine.append([.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(*p)])
    fine.append(rows[-1])
    bm, rings = bmesh.new(), []
    for i, (x, y, z, w, h) in enumerate(fine):
        a, b = Vector(fine[max(i - 1, 0)][:3]), Vector(fine[min(i + 1, len(fine) - 1)][:3])
        way = (b - a).normalized()
        side = (Vector((0, 1, 0)) - way * way.y).normalized()
        up = way.cross(side)
        c = Vector((x, y, z))
        rings.append([bm.verts.new(c + side * math.cos(q) * max(w, .001) + up * math.sin(q) * max(h, .001)) for q in (2 * math.pi * k / seg for k in range(seg))])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    if paint:
        for f in bm.faces:
            f.material_index = paint(*f.calc_center_median())
    return m._add(bm, mats[0], mats=mats, sharp=sharp)


def spread(m, s, at, cover, flight, tips, top, back, fingers=(), finger=.03, thick=.03):
    """One spread wing, s = 1 for the left and -1 for the right. at: the shoulder (x, y, z) of the left wing, the pivot.
    cover: front part of the wing, (distance from the shoulder, front edge x, chord), from the shoulder outward.
    flight: the long feathers behind it, the same way, thinner. fingers: single feathers at the end,
    (start distance, start x, end distance, end x). top, back, tips: the materials of the three."""
    X, Y, Z = at
    m.part('wing_L' if s > 0 else 'wing_R', (X, s * Y, Z))
    n = len(cover) - 1
    m.wing([(X + x, s * (Y + d), Z, c, thick * (1 - .7 * i / n)) for i, (d, x, c) in enumerate(cover)], top)
    m.wing([(X + x, s * (Y + d), Z - .004, c, .010) for d, x, c in flight], back)
    for d0, x0, d1, x1 in fingers:
        a, b = Vector((X + x0, s * (Y + d0), Z - .003)), Vector((X + x1, s * (Y + d1), Z - .003))
        w = Vector((-(b - a).y, (b - a).x, 0)).normalized() * finger / 2
        m.sheet([a - w, a + w, a + (b - a) * .8 + w, b, a + (b - a) * .8 - w], .005, tips)


def build(m):
    kit.new_mat('goose_brown', (.13, .095, .065), .85)
    kit.new_mat('goose_pale', (.42, .36, .29), .9)
    kit.new_mat('goose_white', (.75, .74, .70), .85)
    kit.new_mat('goose_black', (.012, .012, .013), .6)

    # Body: from the tail to the breast. Brown above, pale below, white under the tail.
    def coat(x, y, z):
        if x < -.23 and z < .375 + (-.23 - x) * .13:
            return 2
        return 1 if z < .345 + max(0, x) * .55 else 0
    skin(m, [(-.44, 0, .408, .045, .018), (-.38, 0, .398, .075, .040), (-.28, 0, .380, .110, .078), (-.15, 0, .355, .142, .112), (0, 0, .340, .154, .130),
             (.12, 0, .350, .140, .127), (.20, 0, .382, .108, .100), (.255, 0, .425, .066, .066), (.275, 0, .450, .034, .036)],
         ['goose_brown', 'goose_pale', 'goose_white'], coat, seg=12)
    for a in (-.30, -.15, 0, .15, .30):                                   # tail feathers, a small fan
        c, d = math.cos(a), math.sin(a)
        m.sheet([(-.36, -.018 + d * .02, .414), (-.36, .018 + d * .02, .414), (-.36 - .13 * c + .018 * d, .022 + .15 * d, .416), (-.36 - .13 * c - .018 * d, -.022 + .15 * d, .416)], .006, 'goose_black')

    # Neck and head in one skin: up, then forward to the beak.
    m.part('neck', (.215, 0, .430))
    skin(m, [(.165, 0, .385, .080, .080), (.215, 0, .450, .064, .066), (.250, 0, .520, .046, .049), (.268, 0, .600, .036, .038), (.272, 0, .690, .031, .033),
             (.284, 0, .755, .033, .036), (.312, 0, .794, .037, .043), (.352, 0, .806, .038, .042), (.392, 0, .797, .030, .032), (.418, 0, .785, .021, .022)], 'goose_black', seg=10)
    skin(m, [(.400, 0, .787, .023, .025), (.435, 0, .778, .018, .016), (.468, 0, .771, .015, .009), (.486, 0, .768, .009, .004)], 'goose_black', seg=8, smooth=0)
    m.both(lambda s: m.ball(.322, s * .022, .776, .062, .040, .070, 'goose_white', seg=8))   # the cheek: only its outside shows
    m.both(lambda s: m.ball(.366, s * .034, .815, .012, .008, .012, 'goose_black', seg=6))

    # Wings folded against the body, with the long feathers crossing over the tail.
    m.part('folded')

    def fold(x, y, z):
        return 1 if x < -.36 else 0
    m.both(lambda s: skin(m, [(.165, s * .092, .395, .012, .030), (.120, s * .124, .395, .024, .066), (.030, s * .143, .386, .028, .090), (-.100, s * .134, .390, .027, .088),
                              (-.230, s * .100, .408, .022, .062), (-.350, s * .058, .424, .014, .034), (-.505, s * .022, .432, .006, .010)],
                          ['goose_brown', 'goose_black'], fold, seg=8))

    # Spread wings: 1.6 m from tip to tip.
    for s in (1, -1):
        spread(m, s, (.10, .10, .425),
               [(-.04, .03, .20), (.12, .055, .19), (.30, .075, .155), (.46, .045, .115), (.60, -.015, .06)],
               [(-.04, -.12, .19), (.12, -.10, .20), (.30, -.06, .195), (.46, -.04, .185), (.60, -.06, .13)],
               'goose_black', 'goose_brown', 'goose_brown',
               [(.50, -.03, .700, -.075), (.50, -.05, .690, -.115), (.49, -.07, .665, -.155), (.47, -.09, .630, -.190), (.44, -.11, .585, -.220)], .034)

    # Short black legs with webbed feet.
    for s, side in ((1, 'L'), (-1, 'R')):
        m.part('leg_' + side, (.02, s * .065, .260))
        skin(m, [(.02, s * .065, .285, .032, .040), (.010, s * .065, .215, .022, .026), (.000, s * .065, .160, .012, .013), (.005, s * .065, .090, .009, .010), (.015, s * .065, .012, .010, .011)], 'goose_black', seg=6)
        for a in (-.42, 0, .42):
            m.rod((.010, s * .065, .010), (.010 + .095 * math.cos(a), s * .065 + .095 * math.sin(a), .006), .006, 'goose_black', seg=4)
        c, d = .010 + .082 * math.cos(.42), .082 * math.sin(.42)
        m.sheet([(.010, s * .065, .006), (c, s * .065 - d, .006), (.085, s * .065, .006), (c, s * .065 + d, .006)], .005, 'goose_black')
