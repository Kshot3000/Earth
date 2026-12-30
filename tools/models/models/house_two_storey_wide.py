"""Two-storey colonial house, c.1965, 11 x 15 x 8.
Main walls x -4.6..4.6, y -7.1..3.4, eaves z 5.4, ridge along Y (x=0) at z 7.6.
Garage at +Y: x -3.4..4.0, y 3.4..7.1, eaves z 2.7, ridge along Y at z 4.3.
Front (+X) lower storey in brick, rest siding. One body node, bevel=0."""


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # Window: dark back, glass, white frame/mullions, concrete sill.
    # Shutters in trim either side, only where asked for.
    def window(at, face, c, w, z0, z1, shutters=False):
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .02)], 'trim')
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'glass')
        bars = [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                (u0 - .05, u1 + .05, z0 - .05, z0 + .05, .11),
                (u0 - .05, u0 + .05, z0, z1, .11),
                (u1 - .05, u1 + .05, z0, z1, .11),
                (c - .055, c + .055, z0, z1, .11)]
        m.panes(at, face, bars, 'white')
        m.panes(at, face, [(u0 - .14, u1 + .14, z0 - .14, z0, .15)], 'concrete')
        if shutters:
            m.panes(at, face, [(u0 - .34, u0 - .07, z0, z1, .09),
                               (u1 + .07, u1 + .34, z0, z1, .09)], 'trim')

    # Front door: white leaf, glass up top, white frame, knob.
    def door(at, face, c, w=1.05, z0=.35, z1=2.55):
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'white')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .72, z1 - .08, .08)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                           (u0 - .05, u0 + .05, z0, z1, .11),
                           (u1 - .05, u1 + .05, z0, z1, .11)], 'white')
        if face[0]:
            box(at[0] + face[0] * .08, c - .32, z0 + .95, .07, .07, .07, 'trim')
        else:
            box(c - .32, at[1] + face[1] * .08, z0 + .95, .07, .07, .07, 'trim')

    # Sliding glass door at the back.
    def sliding(at, face, c, w=2.4, z0=.35, z1=2.42):
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .02)], 'trim')
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                           (u0 - .05, u1 + .05, z0 - .05, z0 + .05, .11),
                           (u0 - .05, u0 + .05, z0, z1, .11),
                           (u1 - .05, u1 + .05, z0, z1, .11),
                           (c - .055, c + .055, z0, z1, .11)], 'white')
        m.panes(at, face, [(u0 - .14, u1 + .14, z0 - .14, z0, .15)], 'concrete')

    # ---- foundations and walls
    box(0, -1.85, .175, 9.2, 10.5, .35, 'concrete')       # main foot
    box(.3, 5.25, .175, 7.4, 3.7, .35, 'concrete')        # garage foot
    box(0, -1.85, 2.875, 9.2, 10.5, 5.05, 'siding')       # main z .35..5.4
    box(.3, 5.25, 1.525, 7.4, 3.7, 2.35, 'siding')        # garage z .35..2.7
    # Brick lower storey on the front face only, up to z 2.75.
    box(4.62, -1.85, 1.55, .04, 10.5, 2.4, 'brick')

    # White corner boards.
    for cx, cy in ((-4.6, -7.1), (-4.6, 3.4), (4.6, -7.1), (4.6, 3.4)):
        box(cx, cy, 2.875, .24, .24, 5.05, 'white')
    for cx, cy in ((-3.4, 7.1), (4.0, 7.1)):
        box(cx, cy, 1.525, .24, .24, 2.35, 'white')
    box(4.0, 3.4, 1.525, .24, .24, 2.35, 'white')          # garage/main junction

    # Frieze under the eaves.
    for at, face, u0, u1, z in (((4.6, 0, 0), (1, 0), -7.1, 3.4, 5.28),
                                ((-4.6, 0, 0), (-1, 0), -7.1, 3.4, 5.28),
                                ((0, -7.1, 0), (0, -1), -4.6, 4.6, 5.28),
                                ((0, 7.1, 0), (0, 1), -3.4, 4.0, 2.58),
                                ((4.0, 0, 0), (1, 0), 3.4, 7.1, 2.58),
                                ((-3.4, 0, 0), (-1, 0), 3.4, 7.1, 2.58)):
        m.panes(at, face, [(u0, u1, z, z + .12, .03)], 'white')

    # Clapboard shadow lines in bands clear of the windows.
    def lines(at, face, z, segs):
        m.panes(at, face, [(a, b, z, z + .05, .035) for a, b in segs], 'siding')
    # Front (brick below 2.75): only above the upper windows and between floors.
    lines((4.6, 0, 0), (1, 0), 3.25, [(-7.1, 3.4)])
    lines((4.6, 0, 0), (1, 0), 5.05, [(-7.1, 3.4)])
    # Free side (-Y) and back: rows clear of both window bands.
    for at, face in (((0, -7.1, 0), (0, -1)), ((-4.6, 0, 0), (-1, 0))):
        for z in (.8, 2.75, 3.25, 5.05):
            lines(at, face, z, [(-7.1, 3.4) if face[0] else (-4.6, 4.6)])
    # Garage +Y side and back: rows clear of the small windows.
    for at, face in (((0, 7.1, 0), (0, 1)), ((-3.4, 0, 0), (-1, 0))):
        for z in (.8, 2.35):
            lines(at, face, z, [(-3.4, 4.0) if face[1] else (3.4, 7.1)])

    # ---- main gables, y -7.1 and 3.4, apex (0, 7.6)
    for s, y in ((-1, -7.1), (1, 3.4)):
        m.sheet([(-4.6, y, 5.4), (4.6, y, 5.4), (0, y, 7.6)], .12, 'siding')
        for z in (5.7, 6.0, 6.3, 6.6):
            xl = -4.6 + (z - 5.4) * (4.6 / 2.2) + .12
            xr = -((z - 5.4) * (4.6 / 2.2)) - .12
            if xr - xl > .3:
                m.panes((0, y + s * .07, 0), (0, s), [(xl, xr, z, z + .05, .035)], 'siding')

    # ---- main roof: ridge along Y at x=0, z 7.6, eaves x +-4.95, z 5.38
    m.sheet([(4.95, -7.45, 5.38), (4.95, 3.75, 5.38), (0, 3.75, 7.62), (0, -7.45, 7.62)], .12, 'shingle')
    m.sheet([(-4.95, -7.45, 5.38), (-4.95, 3.75, 5.38), (0, 3.75, 7.62), (0, -7.45, 7.62)], .12, 'shingle')
    box(0, -1.85, 7.63, .22, 11.2, .06, 'shingle')        # ridge cap
    for sx in (4.97, -4.97):
        box(sx, -1.85, 5.34, .07, 11.2, .18, 'white')     # fascia
    for y in (-7.47, 3.77):                              # rake boards, both slopes
        m.sheet([(0, y, 7.64), (4.97, y, 5.42), (4.97, y, 5.26), (0, y, 7.48)], .05, 'white')
        m.sheet([(0, y, 7.64), (-4.97, y, 5.42), (-4.97, y, 5.26), (0, y, 7.48)], .05, 'white')

    # ---- garage gable at y 7.1, apex (.2, 4.3)
    m.sheet([(-3.4, 7.1, 2.7), (4.0, 7.1, 2.7), (.2, 7.1, 4.3)], .12, 'siding')
    for z in (2.95, 3.3, 3.65):
        xl = -3.4 + (z - 2.7) * (3.6 / 1.6) + .1
        xr = 4.0 - (z - 2.7) * (3.8 / 1.6) - .1
        if xr - xl > .3:
            m.panes((0, 7.17, 0), (0, 1), [(xl, xr, z, z + .05, .035)], 'siding')

    # ---- garage roof: ridge along Y at x=.2, z 4.3, eaves x 4.35 / -3.75
    # Y runs into the main wall at 3.3 so there is no gap against it.
    m.sheet([(4.35, 3.3, 2.68), (4.35, 7.55, 2.68), (.2, 7.55, 4.32), (.2, 3.3, 4.32)], .12, 'shingle')
    m.sheet([(-3.75, 3.3, 2.68), (-3.75, 7.55, 2.68), (.2, 7.55, 4.32), (.2, 3.3, 4.32)], .12, 'shingle')
    box(.2, 5.425, 4.34, .20, 4.25, .06, 'shingle')       # ridge cap
    for sx in (4.37, -3.77):
        box(sx, 5.425, 2.64, .07, 4.25, .18, 'white')     # fascia
    for sx in (4.37, -3.77):       # rake boards at y 7.57, following each slope
        m.sheet([(sx, 7.57, 2.70), (.2, 7.57, 4.34), (.2, 7.57, 4.18), (sx, 7.57, 2.54)], .05, 'white')

    # ---- brick chimney on the free side wall (-Y), outside it, to z 8
    box(-.5, -7.32, 3.96, .70, .55, 7.92, 'brick')
    box(-.5, -7.32, 7.96, .82, .60, .08, 'concrete')

    # ---- front (+X): door in the middle, two windows each side, five above
    door((4.64, 0, 0), (1, 0), -1.85)
    for sy in (-.78, .78):                               # flat white pilasters
        box(4.70, -1.85 + sy, 1.50, .12, .18, 2.30, 'white')
    box(4.88, -1.85, 2.78, .55, 1.95, .09, 'white')       # flat hood
    box(4.90, -1.85, 2.86, .60, 2.0, .04, 'shingle')
    box(4.95, -1.85, .14, .70, 1.90, .28, 'concrete')     # entry landing
    box(5.35, -1.85, .07, .30, 1.60, .14, 'concrete')     # front step
    for yy in (-6.0, -4.1, .1, 2.3):
        window((4.64, 0, 0), (1, 0), yy, 1.3, 1.15, 2.55, shutters=True)
    for yy in (-5.9, -3.9, -1.85, .15, 2.15):
        window((4.6, 0, 0), (1, 0), yy, 1.3, 3.55, 4.95, shutters=True)

    # ---- free side (-Y): two windows per storey
    for xx in (-2.6, 1.6):
        window((0, -7.1, 0), (0, -1), xx, 1.3, 1.15, 2.55)
        window((0, -7.1, 0), (0, -1), xx, 1.3, 3.55, 4.95)

    # ---- back (-X): sliding door, two below, four above
    sliding((-4.6, 0, 0), (-1, 0), -1.85)
    for yy in (-5.0, 1.3):
        window((-4.6, 0, 0), (-1, 0), yy, 1.3, 1.15, 2.55)
    for yy in (-5.0, -2.9, -.8, 1.3):
        window((-4.6, 0, 0), (-1, 0), yy, 1.3, 3.55, 4.95)

    # ---- garage front: one sectional door 2.7 x 2.15, four panel rows
    box(4.02, 5.25, 1.425, .04, 2.74, 2.17, 'trim')       # backing
    for i in range(4):
        box(4.045, 5.25, .35 + i * .5375 + .26875, .05, 2.7, .4875, 'white')
    for sy in (-1.41, 1.41):
        box(4.06, 5.25 + sy, 1.425, .06, .12, 2.25, 'white')
    box(4.06, 5.25, 2.56, .06, 2.94, .12, 'white')
    box(4.09, 5.25, .8, .04, .30, .06, 'trim')            # handle
    # Garage side and back windows.
    window((0, 7.1, 0), (0, 1), .2, 1.1, 1.1, 2.1)
    window((-3.4, 0, 0), (-1, 0), 5.25, 1.1, 1.1, 2.1)
