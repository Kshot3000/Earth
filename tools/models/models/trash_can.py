"""Metal city trash can: 24 trim slats on a circle, steel rings, domed lid."""

import math


def build(m):
    # Foot plate: round disc, r .31, z 0 to .08.
    m.lathe([(0, .31), (.08, .31), (.08, 0.0)], 'steel', seg=32, caps=False)

    # Dark inner bucket, r .24, open at the top.
    m.lathe([(.08, 0.0), (.08, .24), (.86, .24)], 'trim', seg=24, caps=False)

    # 24 flat vertical slats, r .28 at the foot bending out to r .31 at the
    # top. Two segments per slat so the bend shows, .055 wide with gaps.
    half = .0275
    for i in range(24):
        a = 2 * math.pi * i / 24
        u = (math.cos(a), math.sin(a))          # outward
        v = (-math.sin(a), math.cos(a))         # along the circle

        def pt(r, z, side):
            return (u[0] * r + v[0] * side * half,
                    u[1] * r + v[1] * side * half, z)

        # Lower segment: z .08 (r .28) to z .48 (r .29).
        m.sheet([pt(.28, .08, -1), pt(.28, .08, 1),
                 pt(.29, .48, 1), pt(.29, .48, -1)], .01, 'trim')
        # Upper segment: z .48 (r .29) to z .88 (r .31).
        m.sheet([pt(.29, .48, -1), pt(.29, .48, 1),
                 pt(.31, .88, 1), pt(.31, .88, -1)], .01, 'trim')

    # Three rings holding the slats: z .15, .48 and .856 (its top flush
    # with the slat tops at .88), following the slat radius.
    for z, r in ((.15, .283), (.48, .29), (.856, .308)):
        m.lathe([(z, r - .009), (z, r + .009),
                 (z + .024, r + .009), (z + .024, r - .009)],
                'steel', seg=32, caps=False)

    # Four short posts at the corners, slat top .88 up into the lid.
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        x, y = .275 * math.cos(a), .275 * math.sin(a)
        m.rod((x, y, .87), (x, y, .95), .016, 'steel', seg=8)

    # Low dome lid: underside flat at z .94 (a gap all round above the
    # slats), top at z 1.05, edge r .31.
    m.lathe([(1.05, 0.0), (1.04, .15), (1.02, .25), (.99, .30),
             (.94, .31), (.94, 0.0)], 'steel', seg=32, caps=False)
