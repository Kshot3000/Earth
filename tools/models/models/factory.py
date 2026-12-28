"""Brick factory hall from about 1910: two storeys, piers, big steel windows, sawtooth roof."""


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # A large steel window: dark back, glass, 5 upright and 4 level bars, stone sill, brick lintel.
    def win(at, face, c, base, h=3.5, w=3.6):
        m.panes(at, face, [(c - w / 2, c + w / 2, base, base + h, .015)], 'trim')
        m.panes(at, face, [(c - w / 2, c + w / 2, base, base + h, .035)], 'glass')
        bars = []
        for k in range(5):                                    # 5 upright bars
            u = c - w / 2 + k * w / 4
            bars.append((u - .035, u + .035, base, base + h, .07))
        for k in range(1, 5):                                 # 4 level bars
            z = base + h * k / 5
            bars.append((c - w / 2, c + w / 2, z - .035, z + .035, .07))
        m.panes(at, face, bars, 'steel')
        m.panes(at, face, [(c - w / 2 - .15, c + w / 2 + .15, base - .16, base, .16)], 'concrete')
        m.panes(at, face, [(c - w / 2 - .2, c + w / 2 + .2, base + h, base + h + .24, .13)], 'brick')   # lintel

    # ---- main hall: brick z 0..9, piers every 5 m on all sides.
    box(0, 0, 4.5, 40.0, 22.0, 9.0, 'brick')
    for x in range(-20, 21, 5):
        for s in (1, -1):
            box(x, s * 11.0, 4.5, 1.2, .3, 9.0, 'brick')
    for y in range(-10, 11, 5):
        for s in (1, -1):
            box(s * 20.0, y, 4.5, .3, 1.2, 9.0, 'brick')

    box(0, 0, .30, 40.36, 22.36, .60, 'concrete')                 # stone foot
    box(0, 0, 8.86, 40.44, 22.44, .28, 'brick')                   # brick band and stone edge under the roof
    box(0, 0, 9.05, 40.56, 22.56, .12, 'concrete')

    # ---- windows: long sides, back, and the parts of the front and right side left free.
    bays = (-17.5, -12.5, -7.5, -2.5, 2.5, 7.5, 12.5, 17.5)
    end_bays = (-7.5, -2.5, 2.5, 7.5)            # between the piers
    for base, h in ((1.2, 3.4), (5.2, 3.5)):
        for c in bays:
            win((0, 11.0, 0), (0, 1), c, base, h)             # left (+Y)
        for c in end_bays:
            win((-20.0, 0, 0), (-1, 0), c, base, h)           # back (-X)
        if base > 2:
            for c in bays:
                win((0, -11.0, 0), (0, -1), c, base, h)       # right (-Y), upper storey
            for c in end_bays:
                win((20.0, 0, 0), (1, 0), c, base, h)         # front (+X), upper storey
        else:
            win((0, -11.0, 0), (0, -1), -17.5, base, h)
            win((0, -11.0, 0), (0, -1), 17.5, base, h)
            win((20.0, 0, 0), (1, 0), 7.5, base, h)

    # ---- front (+X): wide roller door, office door with steps and roof, blank sign field.
    box(20.12, 0, 2.35, .24, 8.0, 4.64, 'steel')
    for z in (1.1, 2.1, 3.1, 4.1):
        box(20.25, 0, z, .04, 8.0, .07, 'trim')
    box(20.12, -7.5, 1.6, .24, 1.3, 2.5, 'steel')
    box(20.25, -7.5, 2.15, .04, .6, 1.0, 'glass')
    box(20.7, -7.5, .10, 1.0, 2.0, .20, 'concrete')
    box(20.45, -7.5, .20, .6, 1.8, .40, 'concrete')
    box(20.55, -7.5, 3.05, 1.0, 2.2, .12, 'concrete')
    for s in (-1, 1):
        m.rod((20.1, -7.5 + s * .9, 3.8), (20.95, -7.5 + s * .9, 3.1), .03, 'steel')
        box(20.16, s * 4.12, 2.4, .26, .24, 4.6, 'concrete')         # stone frame of the roller door
    box(20.14, 0, 4.78, .20, 8.5, .28, 'concrete')
    m.sheet([(20.1, -4.2, .02), (20.1, 4.2, .02), (21.2, 4.2, .02), (21.2, -4.2, .02)], .04, 'concrete')
    # Raised front wall with a blank sign field. It hides the end of the roof.
    for w, top in ((22.3, 9.75), (15.0, 10.65), (10.0, 11.35)):
        box(19.95, 0, (9 + top) / 2, .50, w, top - 9, 'brick')
        box(19.95, 0, top + .06, .66, w + .16, .12, 'concrete')
    box(20.24, 0, 10.20, .10, 9.0, 1.20, 'white')

    # ---- right side (-Y): loading dock 1.1 high, three doors, bumpers, flat steel roof on rods.
    box(0, -11.80, .55, 26.0, 1.50, 1.1, 'concrete')
    for xd in (-9, 0, 9):
        box(xd, -11.08, 2.5, 3.0, .16, 2.8, 'steel')
        for z in (1.9, 2.7, 3.5):
            box(xd, -11.18, z, 3.0, .04, .06, 'trim')
        for dx in (-1, 1):
            box(xd + dx, -12.56, .75, .30, .10, .60, 'trim')         # rubber bumpers
    box(0, -11.85, 4.28, 27.0, 1.60, .14, 'steel')                  # long flat roof on rods
    box(0, -12.62, 4.26, 27.0, .08, .26, 'trim')
    for x in (-12.5, -7.5, -2.5, 2.5, 7.5, 12.5):
        m.rod((x, -11.1, 5.05), (x, -12.5, 4.35), .035, 'steel', seg=6)
    for i in range(4):                                              # steps at the end of the dock
        box(13.15 + i * .3, -11.8, (4 - i) * .11, .32, 1.3, (4 - i) * .22, 'concrete')

    # ---- left side (+Y): iron fire stair from the upper floor.
    box(-5.0, 11.85, 5.05, 3.2, 1.50, .08, 'steel')
    for i in range(18):
        box(-3.3 + i * .27, 12.05, 4.80 - i * .27, .28, 1.0, .04, 'steel')
    for y in (11.55, 12.55):
        m.rod((-3.4, y, 4.98), (1.5, y, .05), .06, 'steel', seg=6)
    m.rod((-3.4, 12.55, 6.0), (1.4, 12.55, 1.1), .03, 'steel', seg=6)
    m.rod((-6.55, 12.55, 6.05), (-3.4, 12.55, 6.05), .03, 'steel', seg=6)
    m.rod((-6.55, 11.2, 6.05), (-6.55, 12.55, 6.05), .03, 'steel', seg=6)
    for x, z in ((-6.55, 5), (-5, 5), (-3.4, 5), (-1.0, 2.6), (1.4, .1)):
        m.rod((x, 12.55, z), (x, 12.55, z + 1.05), .03, 'steel', seg=6)
    for x in (-6.4, -3.6):
        m.rod((x, 11.1, 3.8), (x, 12.5, 5.0), .05, 'steel', seg=6)

    # ---- sawtooth roof: five teeth along X, glass side facing -X, shingle slope down to the next tooth.
    for xs in (-20, -12, -4, 4, 12):
        for g, mat in ((0, 'trim'), (-.05, 'glass')):
            m.sheet([(xs + g, -11, 9.1), (xs + g, 11, 9.1), (xs + 1.2 + g, 11, 11.4), (xs + 1.2 + g, -11, 11.4)], .04, mat)
        m.sheet([(xs + 1.1, -11.2, 11.44), (xs + 1.1, 11.2, 11.44), (xs + 8, 11.2, 9.10), (xs + 8, -11.2, 9.10)], .10, 'shingle')
        for k in range(9):                                         # bars on the glass side
            y = -11 + k * 2.75
            m.rod((xs - .08, y, 9.1), (xs + 1.12, y, 11.4), .035, 'steel', seg=4)
        m.rod((xs + .50, -11, 10.25), (xs + .50, 11, 10.25), .035, 'steel', seg=4)
        for s in (1, -1):                                          # brick wall that closes the end of each tooth
            m.sheet([(xs + .02, s * 10.95, 9.0), (xs + 7.95, s * 10.95, 9.0), (xs + 1.2, s * 10.95, 11.38)], .30, 'brick')

    # ---- round brick chimney at the back left, two round roof vents, water pipes at two corners.
    m.lathe([(0, 1.15), (1.0, 1.12), (9, .92), (14.85, .87), (15.0, .87)], 'brick', (-18.5, 9.5, 0), seg=16)
    m.lathe([(14.82, 1.03), (14.98, 1.03), (14.98, .90)], 'concrete', (-18.5, 9.5, 0), seg=16)
    for x, y in ((-7, -4), (9, 5)):
        m.lathe([(0, .55), (.55, .55), (.6, .45), (.7, .45)], 'steel', (x, y, 9.95), seg=12)
    for x, y in ((20.15, 10.6), (-20.15, -10.6)):
        m.lathe([(0, .09), (9.0, .09)], 'steel', (x, y, 0), seg=6)
        for z in (4.0, 8.0):
            m.rod((x, y, z), (x - .15 * (1 if x > 0 else -1), y, z), .06, 'steel')
