"""One-storey house, 15 x 14 x 5, one corner missing at the back.
Front part x -3..7.5, y -7..7, ridge along Y at x 2.0, z 4.85.
Back wing x -7.5..-3, y -1.4..7, ridge along X at y 2.8, z 4.5,
running into the front roof. Empty piece x < -3, y < -1.4.
Foundation concrete .4 high, walls to z 3.0. Front to +X."""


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

    # Concrete foot, siding walls, patio slab in the empty corner.
    box(2.25, 0, .20, 10.5, 14.0, .40, 'concrete')      # front part
    box(-5.25, 2.8, .20, 4.5, 8.4, .40, 'concrete')     # back wing
    box(2.25, 0, 1.7, 10.5, 14.0, 2.6, 'siding')        # front walls z .4..3.0
    box(-5.25, 2.8, 1.7, 4.5, 8.4, 2.6, 'siding')       # wing walls
    box(-5.25, -4.2, .06, 4.3, 5.4, .12, 'concrete')    # patio in the notch, inset from the walls

    # White corner boards on both faces of every polygon corner.
    def corner(at, face, u):
        m.panes(at, face, [(u - .12, u + .12, .40, 3.0, .055)], 'white')

    corner((7.5, 0, 0), (1, 0), 7.0);   corner((0, 7.0, 0), (0, 1), 7.5)
    corner((7.5, 0, 0), (1, 0), -7.0);  corner((0, -7.0, 0), (0, -1), 7.5)
    corner((0, -7.0, 0), (0, -1), -3.0); corner((-3.0, 0, 0), (-1, 0), -7.0)
    corner((-3.0, 0, 0), (-1, 0), -1.4); corner((0, -1.4, 0), (0, -1), -3.0)
    corner((0, -1.4, 0), (0, -1), -7.5); corner((-7.5, 0, 0), (-1, 0), -1.4)
    corner((-7.5, 0, 0), (-1, 0), 7.0); corner((0, 7.0, 0), (0, 1), -7.5)

    # Frieze under the eaves on every exposed face.
    m.panes((7.5, 0, 0), (1, 0), [(-7.0, 7.0, 2.88, 3.0, .03)], 'white')
    m.panes((-7.5, 0, 0), (-1, 0), [(-1.4, 7.0, 2.88, 3.0, .03)], 'white')
    m.panes((0, 7.0, 0), (0, 1), [(-7.5, 7.5, 2.88, 3.0, .03)], 'white')
    m.panes((0, -7.0, 0), (0, -1), [(-3.0, 7.5, 2.88, 3.0, .03)], 'white')
    m.panes((0, -1.4, 0), (0, -1), [(-7.5, -3.0, 2.88, 3.0, .03)], 'white')
    m.panes((-3.0, 0, 0), (-1, 0), [(-7.0, -1.4, 2.88, 3.0, .03)], 'white')

    # Clapboard lines, split round doors (low rows) and windows (upper rows).
    lines((7.5, 0, 0), (1, 0), -7.0, 7.0,
          door_opening(-1.0), win_openings((-5.2, -3.2, 1.4, 4.2)))
    lines((-7.5, 0, 0), (-1, 0), -1.4, 7.0,
          door_opening(2.5), win_openings((0.3, 5.5)))
    lines((0, 7.0, 0), (0, 1), -7.5, 7.5,
          [], win_openings((-6.0, -1.0, 3.0, 5.8)))
    lines((0, -7.0, 0), (0, -1), -3.0, 7.5,
          [], win_openings((-1.0, 2.0, 5.0)))
    lines((0, -1.4, 0), (0, -1), -7.5, -3.0,
          [], win_openings((-6.2, -4.0)))
    lines((-3.0, 0, 0), (-1, 0), -7.0, -1.4,
          [], win_openings((-5.5, -2.8)))

    # Gables: front part at y +-7, ridge along Y at x 2.0.
    for s in (-1, 1):
        m.sheet([(-3.0, s * 7.0, 3.0), (7.5, s * 7.0, 3.0), (2.0, s * 7.0, 4.85)], .12, 'siding')
        for z in (3.35, 3.65, 3.95, 4.25, 4.55):
            # Edges at the line's top (z + .05); right run is 5.5, left 5.0.
            xl = -3.0 + (z + .05 - 3.0) * (5.0 / 1.85) + .12
            xr = 7.5 - (z + .05 - 3.0) * (5.5 / 1.85) - .12
            if xr - xl > .3:
                m.panes((0, s * 7.06, 0), (0, s), [(xl, xr, z, z + .05, .035)], 'concrete')
    # Back wing gable at x -7.5, ridge along X at y 2.8.
    m.sheet([(-7.5, -1.4, 3.0), (-7.5, 7.0, 3.0), (-7.5, 2.8, 4.5)], .12, 'siding')
    for z in (3.35, 3.65, 3.95, 4.25):
        ylo = -1.4 + (z + .05 - 3.0) * (4.2 / 1.5) + .12
        yhi = 7.0 - (z + .05 - 3.0) * (4.2 / 1.5) - .12
        if yhi - ylo > .3:
            m.panes((-7.56, 0, 0), (-1, 0), [(ylo, yhi, z, z + .05, .035)], 'concrete')

    # Front shingle roof, ridge along Y at x 2.0, z 4.85, eaves x 7.85 / -3.35, y +-7.35.
    m.sheet([(7.85, -7.35, 3.0), (7.85, 7.35, 3.0), (2.0, 7.35, 4.85), (2.0, -7.35, 4.85)], .12, 'shingle')
    m.sheet([(-3.35, -7.35, 3.0), (-3.35, 7.35, 3.0), (2.0, 7.35, 4.85), (2.0, -7.35, 4.85)], .12, 'shingle')
    for sx in (7.85, -3.35):
        box(sx, 0, 2.96, .07, 14.7, .18, 'white')          # fascia / gutter
    box(2.0, 0, 4.88, .22, 14.7, .06, 'shingle')           # ridge cap
    for s in (-1, 1):                                      # rake boards at the gable edges
        m.sheet([(2.0, s * 7.37, 4.87), (7.85, s * 7.37, 3.02), (7.85, s * 7.37, 2.86),
                 (2.0, s * 7.37, 4.71)], .05, 'white')
        m.sheet([(2.0, s * 7.37, 4.87), (-3.35, s * 7.37, 3.02), (-3.35, s * 7.37, 2.86),
                 (2.0, s * 7.37, 4.71)], .05, 'white')

    # Back wing roof, ridge along X at y 2.8, z 4.5, eaves y -1.75 / 7.35.
    # Eaves end at the front roof's eave x -3.35; only the ridge runs
    # further in (to x 1.15), so both slopes end slanted, never square.
    m.sheet([(-7.85, -1.75, 3.0), (-3.35, -1.75, 3.0), (1.15, 2.8, 4.5), (-7.85, 2.8, 4.5)], .12, 'shingle')
    m.sheet([(-7.85, 7.35, 3.0), (-3.35, 7.35, 3.0), (1.15, 2.8, 4.5), (-7.85, 2.8, 4.5)], .12, 'shingle')
    for sy in (-1.75, 7.35):
        box(-5.6, sy, 2.96, 4.5, .07, .18, 'white')        # fascia to the front roof
    box(-3.35, 2.8, 4.53, 9.0, .20, .06, 'shingle')        # ridge cap
    m.sheet([(-7.87, 2.8, 4.52), (-7.87, -1.75, 3.02), (-7.87, -1.75, 2.86),
             (-7.87, 2.8, 4.36)], .05, 'white')            # back rake boards
    m.sheet([(-7.87, 2.8, 4.52), (-7.87, 7.35, 3.02), (-7.87, 7.35, 2.86),
             (-7.87, 2.8, 4.36)], .05, 'white')

    # Brick chimney on the front roof back slope, cap above the ridge line.
    box(0.5, -4.0, 4.50, .65, .65, 1.3, 'brick')
    box(0.5, -4.0, 5.17, .77, .77, .08, 'concrete')

    # Front (+X): door near y -1 with one step, small lamp beside it, four windows.
    door((7.5, 0, 0), (1, 0), -1.0)
    box(7.67, -1.0, .14, .34, 1.6, .28, 'concrete')
    box(7.55, -0.30, 2.35, .12, .22, .34, 'trim')         # wall lamp housing
    box(7.62, -0.30, 2.35, .03, .14, .18, 'white')        # lamp face
    for yy in (-5.2, -3.2, 1.4, 4.2):
        window((7.5, 0, 0), (1, 0), yy, 1.3, 1.12, 2.52)

    # +Y side: four windows.
    for xx in (-6.0, -1.0, 3.0, 5.8):
        window((0, 7.0, 0), (0, 1), xx, 1.3, 1.12, 2.52)
    # -Y side of the front part: three windows.
    for xx in (-1.0, 2.0, 5.0):
        window((0, -7.0, 0), (0, -1), xx, 1.3, 1.12, 2.52)
    # -Y face of the back wing (inside the notch): two windows.
    for xx in (-6.2, -4.0):
        window((0, -1.4, 0), (0, -1), xx, 1.3, 1.12, 2.52)
    # Notch back face of the front part: two windows.
    for yy in (-5.5, -2.8):
        window((-3.0, 0, 0), (-1, 0), yy, 1.3, 1.12, 2.52)

    # Back (-X): back door and two windows.
    door((-7.5, 0, 0), (-1, 0), 2.5)
    box(-7.67, 2.5, .14, .34, 1.4, .28, 'concrete')
    for yy in (0.3, 5.5):
        window((-7.5, 0, 0), (-1, 0), yy, 1.3, 1.12, 2.52)
