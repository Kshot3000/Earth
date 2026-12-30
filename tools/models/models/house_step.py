"""One-storey house, 16 x 19 x 5, two opposite corners missing.
Middle block x -4.8..4.8 over the whole width, ridge along Y at x 0, z 4.8.
Back-left wing x -7.65..-4.8, y -9.15..1.9, ridge along X at y -3.6, z 4.45.
Front-right wing x 4.8..7.65, y -1.9..9.15, ridge along X at y 3.6, z 4.45.
Empty: x < -4.8 & y > 1.9, and x > 4.8 & y < -1.9. Front to +X."""

def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # Window in panes: dark back, glass, white frame and mullions, concrete sill.
    def window(at, face, c, w, z0, z1, parts=2):
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .02)], 'trim')
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'glass')
        bars = [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                (u0 - .05, u1 + .05, z0 - .05, z0 + .05, .11),
                (u0 - .05, u0 + .05, z0, z1, .11),
                (u1 - .05, u1 + .05, z0, z1, .11)]
        if parts == 3:
            for u in (c - w / 6, c + w / 6):
                bars.append((u - .06, u + .06, z0, z1, .11))
        else:
            bars.append((c - .055, c + .055, z0, z1, .11))
        m.panes(at, face, bars, 'white')
        m.panes(at, face, [(u0 - .14, u1 + .14, z0 - .14, z0, .15)], 'concrete')

    # Front door: white leaf, one glass pane up top, white frame.
    def door(at, face, c, w=1.0, z0=.40, z1=2.45):
        nx, ny = face
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'white')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .75, z1 - .08, .065)], 'trim')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .75, z1 - .08, .08)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                           (u0 - .05, u0 + .05, z0, z1, .11),
                           (u1 - .05, u1 + .05, z0, z1, .11)], 'white')
        kx, ky = (at[0] + nx * .14, c - .32) if nx else (c - .32, at[1] + ny * .14)
        box(kx, ky, z0 + .95, .07, .07, .07, 'trim')

    # Clapboard shadow lines, split round the openings on each face.
    def split(lo, hi, openings):
        segs, cur = [], lo
        for a, b in sorted(openings):
            if a > cur + .05:
                segs.append((cur, a - .07))
            cur = max(cur, b + .07)
        if hi - cur > .05:
            segs.append((cur, hi))
        return segs

    def lines(at, face, lo, hi, low_openings, upper_openings):
        for z in (.55, .85):
            m.panes(at, face, [(a, b, z, z + .05, .035)
                               for a, b in split(lo, hi, low_openings)], 'concrete')
        for z in (1.55, 1.85, 2.15):
            m.panes(at, face, [(a, b, z, z + .05, .035)
                               for a, b in split(lo, hi, upper_openings)], 'concrete')

    def win_openings(centres, w=1.3):
        return [(c - w / 2, c + w / 2) for c in centres]

    def door_opening(c, w=1.0):
        return [(c - w / 2, c + w / 2)]

    # Concrete foot and siding walls, three blocks.
    box(0, 0, .20, 9.6, 18.3, .40, 'concrete')            # middle
    box(-6.225, -3.625, .20, 2.85, 11.05, .40, 'concrete')  # back-left wing
    box(6.225, 3.625, .20, 2.85, 11.05, .40, 'concrete')    # front-right wing
    box(0, 0, 1.7, 9.6, 18.3, 2.6, 'siding')
    box(-6.225, -3.625, 1.7, 2.85, 11.05, 2.6, 'siding')
    box(6.225, 3.625, 1.7, 2.85, 11.05, 2.6, 'siding')

    # White corner boards, .24 wide, on both faces of every outline corner.
    def corner(at, face, u):
        m.panes(at, face, [(u - .12, u + .12, .40, 3.0, .055)], 'white')

    corner((7.65, 0, 0), (1, 0), 9.15);   corner((0, 9.15, 0), (0, 1), 7.65)
    corner((7.65, 0, 0), (1, 0), -1.9);   corner((0, -1.9, 0), (0, -1), 7.65)
    corner((4.8, 0, 0), (1, 0), -1.9);    corner((0, -1.9, 0), (0, -1), 4.8)
    corner((4.8, 0, 0), (1, 0), -9.15);   corner((0, -9.15, 0), (0, -1), 4.8)
    corner((-7.65, 0, 0), (-1, 0), -9.15); corner((0, -9.15, 0), (0, -1), -7.65)
    corner((-7.65, 0, 0), (-1, 0), 1.9);  corner((0, 1.9, 0), (0, 1), -7.65)
    corner((-4.8, 0, 0), (-1, 0), 1.9);   corner((0, 1.9, 0), (0, 1), -4.8)
    corner((-4.8, 0, 0), (-1, 0), 9.15);  corner((0, 9.15, 0), (0, 1), -4.8)

    # Frieze under the eaves on every exposed face.
    m.panes((4.8, 0, 0), (1, 0), [(-9.15, -1.9, 2.88, 3.0, .03)], 'white')
    m.panes((7.65, 0, 0), (1, 0), [(-1.9, 9.15, 2.88, 3.0, .03)], 'white')
    m.panes((-7.65, 0, 0), (-1, 0), [(-9.15, 1.9, 2.88, 3.0, .03)], 'white')
    m.panes((-4.8, 0, 0), (-1, 0), [(1.9, 9.15, 2.88, 3.0, .03)], 'white')
    m.panes((0, 9.15, 0), (0, 1), [(-4.8, 7.65, 2.88, 3.0, .03)], 'white')
    m.panes((0, -9.15, 0), (0, -1), [(-7.65, 4.8, 2.88, 3.0, .03)], 'white')
    m.panes((0, 1.9, 0), (0, 1), [(-7.65, -4.8, 2.88, 3.0, .03)], 'white')
    m.panes((0, -1.9, 0), (0, -1), [(4.8, 7.65, 2.88, 3.0, .03)], 'white')

    # Clapboard lines, split round doors and windows on each face.
    lines((4.8, 0, 0), (1, 0), -9.15, -1.9,
          door_opening(-5.5), win_openings((-7.9, -2.9)) + door_opening(-5.5))
    lines((7.65, 0, 0), (1, 0), -1.9, 9.15,
          [(1.2, 6.0)], win_openings((-0.9, 7.7)) + [(1.2, 6.0)])
    lines((-7.65, 0, 0), (-1, 0), -9.15, 1.9,
          door_opening(-3.6), win_openings((-7.7, 0.9)) + door_opening(-3.6))
    lines((-4.8, 0, 0), (-1, 0), 1.9, 9.15,
          [], win_openings((3.6, 6.0, 8.3)))
    lines((0, 9.15, 0), (0, 1), -4.8, 7.65,
          [], win_openings((-3.5, 0.0, 2.5, 5.5)))
    lines((0, -9.15, 0), (0, -1), -7.65, 4.8,
          [], win_openings((-6.5, -2.5, 0.5, 3.0)))
    lines((0, 1.9, 0), (0, 1), -7.65, -4.8,
          [], win_openings((-6.2,)))
    lines((0, -1.9, 0), (0, -1), 4.8, 7.65,
          [], win_openings((6.2,)))

    # Gables. Middle: y +-9.15, ridge along Y at x 0.
    for s in (-1, 1):
        m.sheet([(-4.8, s * 9.15, 3.0), (4.8, s * 9.15, 3.0), (0, s * 9.15, 4.8)], .12, 'siding')
        for z in (3.35, 3.65, 3.95, 4.25, 4.55):
            xl = -4.8 + (z - 3.0) * (4.8 / 1.8) + .12
            xr = 4.8 - (z - 3.0) * (4.8 / 1.8) - .12
            if xr - xl > .3:
                m.panes((0, s * 9.21, 0), (0, s), [(xl, xr, z, z + .05, .035)], 'concrete')
    # Back-left wing gable at x -7.65, ridge along X at y -3.6.
    m.sheet([(-7.65, -9.15, 3.0), (-7.65, 1.9, 3.0), (-7.65, -3.6, 4.45)], .12, 'siding')
    for z in (3.35, 3.65, 3.95, 4.25):
        ylo = -9.15 + (z - 3.0) * (5.55 / 1.45) + .12
        yhi = 1.9 - (z - 3.0) * (5.5 / 1.45) - .12
        if yhi - ylo > .3:
            m.panes((-7.71, 0, 0), (-1, 0), [(ylo, yhi, z, z + .05, .035)], 'concrete')
    # Front-right wing gable at x 7.65, ridge along X at y 3.6.
    m.sheet([(7.65, -1.9, 3.0), (7.65, 9.15, 3.0), (7.65, 3.6, 4.45)], .12, 'siding')
    for z in (3.35, 3.65, 3.95, 4.25):
        ylo = -1.9 + (z - 3.0) * (5.5 / 1.45) + .12
        yhi = 9.15 - (z - 3.0) * (5.55 / 1.45) - .12
        if yhi - ylo > .3:
            m.panes((7.71, 0, 0), (1, 0), [(ylo, yhi, z, z + .05, .035)], 'concrete')

    # Middle roof, ridge along Y at x 0, z 4.8, eaves x +-5.15, y +-9.5.
    m.sheet([(5.15, -9.5, 3.0), (5.15, 9.5, 3.0), (0, 9.5, 4.8), (0, -9.5, 4.8)], .12, 'shingle')
    m.sheet([(-5.15, -9.5, 3.0), (-5.15, 9.5, 3.0), (0, 9.5, 4.8), (0, -9.5, 4.8)], .12, 'shingle')
    for sx in (5.15, -5.15):
        box(sx, 0, 2.96, .07, 19.0, .18, 'white')          # fascia
    box(0, 0, 4.83, .22, 19.0, .06, 'shingle')              # ridge cap
    for s in (-1, 1):                                      # rake boards
        m.sheet([(0, s * 9.52, 4.82), (5.15, s * 9.52, 3.02), (5.15, s * 9.52, 2.86),
                 (0, s * 9.52, 4.66)], .05, 'white')
        m.sheet([(0, s * 9.52, 4.82), (-5.15, s * 9.52, 3.02), (-5.15, s * 9.52, 2.86),
                 (0, s * 9.52, 4.66)], .05, 'white')

    # Back-left wing roof, ridge along X at y -3.6, z 4.45.
    # Eaves end at the middle roof eave x -5.15; only the ridge runs
    # further in (to x -0.85), so both slopes end slanted, never square.
    m.sheet([(-8.0, -9.5, 3.0), (-5.15, -9.5, 3.0), (-0.85, -3.6, 4.45), (-8.0, -3.6, 4.45)], .12, 'shingle')
    m.sheet([(-8.0, 2.25, 3.0), (-5.15, 2.25, 3.0), (-0.85, -3.6, 4.45), (-8.0, -3.6, 4.45)], .12, 'shingle')
    for sy in (-9.5, 2.25):
        box(-6.575, sy, 2.96, 2.85, .07, .18, 'white')      # fascia to the middle roof
    box(-4.425, -3.6, 4.48, 7.15, .20, .06, 'shingle')      # ridge cap
    m.sheet([(-8.02, -3.6, 4.47), (-8.02, -9.5, 3.02), (-8.02, -9.5, 2.86),
             (-8.02, -3.6, 4.31)], .05, 'white')            # back rake boards
    m.sheet([(-8.02, -3.6, 4.47), (-8.02, 2.25, 3.02), (-8.02, 2.25, 2.86),
             (-8.02, -3.6, 4.31)], .05, 'white')

    # Front-right wing roof, ridge along X at y 3.6, z 4.45.
    # Eaves end at the middle roof eave x 5.15; only the ridge runs
    # further in (to x 0.85), so both slopes end slanted, never square.
    m.sheet([(5.15, -2.25, 3.0), (8.0, -2.25, 3.0), (8.0, 3.6, 4.45), (0.85, 3.6, 4.45)], .12, 'shingle')
    m.sheet([(5.15, 9.5, 3.0), (8.0, 9.5, 3.0), (8.0, 3.6, 4.45), (0.85, 3.6, 4.45)], .12, 'shingle')
    for sy in (-2.25, 9.5):
        box(6.575, sy, 2.96, 2.85, .07, .18, 'white')       # fascia to the middle roof
    box(4.425, 3.6, 4.48, 7.15, .20, .06, 'shingle')        # ridge cap
    m.sheet([(8.02, 3.6, 4.47), (8.02, -2.25, 3.02), (8.02, -2.25, 2.86),
             (8.02, 3.6, 4.31)], .05, 'white')              # front rake boards
    m.sheet([(8.02, 3.6, 4.47), (8.02, 9.5, 3.02), (8.02, 9.5, 2.86),
             (8.02, 3.6, 4.31)], .05, 'white')

    # Brick chimney on the back-left wing roof, well above its ridge.
    box(-6.5, -5.5, 4.25, .65, .65, 1.2, 'brick')
    box(-6.5, -5.5, 4.87, .77, .77, .08, 'concrete')

    # Front stepped face (x 4.8): front door, step, lamp, two windows.
    door((4.8, 0, 0), (1, 0), -5.5)
    box(5.0, -5.5, .14, .4, 1.6, .28, 'concrete')
    box(4.86, -4.75, 2.35, .12, .22, .34, 'trim')          # wall lamp housing
    box(4.93, -4.75, 2.35, .03, .14, .18, 'white')         # lamp face
    for yy in (-7.9, -2.9):
        window((4.8, 0, 0), (1, 0), yy, 1.3, 1.12, 2.52)

    # Front-right wing front (x 7.65): wide garage door, two windows.
    box(7.66, 3.6, 1.195, .02, 4.92, 2.17, 'trim')          # garage door backing
    for i in range(4):
        box(7.695, 3.6, .12 + i * .5375 + .26875, .05, 4.8, .4875, 'white')
    for s in (-1, 1):
        box(7.70, 3.6 + s * 2.51, 1.195, .06, .12, 2.25, 'white')
    box(7.70, 3.6, 2.35, .06, 5.14, .12, 'white')
    box(7.74, 3.6, .45, .04, .30, .06, 'trim')              # handle
    for yy in (1.8, 3.0, 4.2, 5.4):                        # top-panel windows
        m.panes((7.65, 0, 0), (1, 0), [(yy - .27, yy + .27, 1.86, 2.14, .08)], 'trim')
        m.panes((7.65, 0, 0), (1, 0), [(yy - .23, yy + .23, 1.89, 2.11, .085)], 'glass')
    for yy in (-0.9, 7.7):
        window((7.65, 0, 0), (1, 0), yy, 1.3, 1.12, 2.52)

    # Back-left wing back (x -7.65): back door, step, two windows.
    door((-7.65, 0, 0), (-1, 0), -3.6)
    box(-7.85, -3.6, .14, .4, 1.4, .28, 'concrete')
    for yy in (-7.7, 0.9):
        window((-7.65, 0, 0), (-1, 0), yy, 1.3, 1.12, 2.52)

    # Middle block back face (x -4.8): three windows.
    for yy in (3.6, 6.0, 8.3):
        window((-4.8, 0, 0), (-1, 0), yy, 1.3, 1.12, 2.52)

    # +Y side: four windows (middle block and front-right wing are coplanar).
    for xx in (-3.5, 0.0, 2.5, 5.5):
        window((0, 9.15, 0), (0, 1), xx, 1.3, 1.12, 2.52)
    # -Y side: four windows (back-left wing and middle block are coplanar).
    for xx in (-6.5, -2.5, 0.5, 3.0):
        window((0, -9.15, 0), (0, -1), xx, 1.3, 1.12, 2.52)

    # Notch faces: one window on each.
    window((0, 1.9, 0), (0, 1), -6.2, 1.3, 1.12, 2.52)    # back-left wing, +Y face
    window((0, -1.9, 0), (0, -1), 6.2, 1.3, 1.12, 2.52)   # front-right wing, -Y face
