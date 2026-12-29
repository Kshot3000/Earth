"""One-storey L-shaped house, 17 x 17 x 5. Front part x -1.7..8.3,
y +-8.3, ridge along Y at x 3.3, z 4.9, eaves z 3.0. Back wing
x -8.3..-1.7, y 0..8.3, ridge along X at y 4.15, z 4.5, running
into the front roof. Corner x < -1.7, y < 0 is patio only.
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
    box(3.3, 0, .20, 10.0, 16.6, .40, 'concrete')       # front part
    box(-5.0, 4.15, .20, 6.6, 8.3, .40, 'concrete')     # back wing
    box(3.3, 0, 1.7, 10.0, 16.6, 2.6, 'siding')         # front walls z .4..3.0
    box(-5.0, 4.15, 1.7, 6.6, 8.3, 2.6, 'siding')       # wing walls
    box(-5.05, -4.15, .06, 5.9, 7.5, .12, 'concrete')   # patio, x -8..-2.1, y -7.9..-.4

    # White corner boards, .24 wide, on both faces of every corner.
    def corner(at, face, u):
        m.panes(at, face, [(u - .12, u + .12, .40, 3.0, .055)], 'white')

    corner((8.3, 0, 0), (1, 0), 8.3);   corner((0, 8.3, 0), (0, 1), 8.3)
    corner((8.3, 0, 0), (1, 0), -8.3);  corner((0, -8.3, 0), (0, -1), 8.3)
    corner((0, -8.3, 0), (0, -1), -1.7); corner((-1.7, 0, 0), (-1, 0), -8.3)
    corner((0, 8.3, 0), (0, 1), -8.3);  corner((-8.3, 0, 0), (-1, 0), 8.3)
    corner((-8.3, 0, 0), (-1, 0), 0.0); corner((0, 0, 0), (0, -1), -8.3)
    corner((-1.7, 0, 0), (-1, 0), 0.0); corner((0, 0, 0), (0, -1), -1.7)

    # Frieze under the eaves on every exposed face.
    m.panes((8.3, 0, 0), (1, 0), [(-8.3, 8.3, 2.88, 3.0, .03)], 'white')
    m.panes((-8.3, 0, 0), (-1, 0), [(0.0, 8.3, 2.88, 3.0, .03)], 'white')
    m.panes((0, 8.3, 0), (0, 1), [(-8.3, 8.3, 2.88, 3.0, .03)], 'white')
    m.panes((0, -8.3, 0), (0, -1), [(-1.7, 8.3, 2.88, 3.0, .03)], 'white')
    m.panes((-1.7, 0, 0), (-1, 0), [(-8.3, 0.0, 2.88, 3.0, .03)], 'white')
    m.panes((0, 0, 0), (0, -1), [(-8.3, -1.7, 2.88, 3.0, .03)], 'white')

    # Clapboard lines, split round doors (low rows) and windows (upper rows).
    lines((8.3, 0, 0), (1, 0), -8.3, 8.3,
          door_opening(-1.0), win_openings((-4.0, -6.8, 2.0, 4.8)))
    lines((-8.3, 0, 0), (-1, 0), 0.0, 8.3,
          door_opening(1.6), win_openings((4.2, 6.8)))
    lines((0, 8.3, 0), (0, 1), -8.3, 8.3,
          [], win_openings((-6.0, 0.5, 5.5)))
    lines((0, -8.3, 0), (0, -1), -1.7, 8.3,
          [], win_openings((1.2, 5.2)))
    lines((-1.7, 0, 0), (-1, 0), -8.3, 0.0,
          [], win_openings((-4.0,)))
    lines((0, 0, 0), (0, -1), -8.3, -1.7,
          [], win_openings((-5.0,)))

    # Gables.
    for s in (-1, 1):
        m.sheet([(-1.7, s * 8.3, 3.0), (8.3, s * 8.3, 3.0), (3.3, s * 8.3, 4.9)], .12, 'siding')
        for z in (3.35, 3.65, 3.95, 4.25, 4.55):
            xl = -1.7 + (z - 3.0) * (5.0 / 1.9) + .12
            xr = 8.3 - (z - 3.0) * (5.0 / 1.9) - .12
            if xr - xl > .3:
                m.panes((0, s * 8.36, 0), (0, s), [(xl, xr, z, z + .05, .035)], 'concrete')
    m.sheet([(-8.3, 0.0, 3.0), (-8.3, 8.3, 3.0), (-8.3, 4.15, 4.5)], .12, 'siding')
    for z in (3.35, 3.65, 3.95, 4.25):
        ylo = (z - 3.0) * (4.15 / 1.5) + .12
        yhi = 8.3 - (z - 3.0) * (4.15 / 1.5) - .12
        if yhi - ylo > .3:
            m.panes((-8.36, 0, 0), (-1, 0), [(ylo, yhi, z, z + .05, .035)], 'concrete')

    # Front shingle roof, ridge along Y at x 3.3, z 4.9, eaves x 8.7 / -2.1.
    m.sheet([(8.7, -8.7, 3.0), (8.7, 8.7, 3.0), (3.3, 8.7, 4.9), (3.3, -8.7, 4.9)], .12, 'shingle')
    m.sheet([(-2.1, -8.7, 3.0), (-2.1, 8.7, 3.0), (3.3, 8.7, 4.9), (3.3, -8.7, 4.9)], .12, 'shingle')
    for sx in (8.7, -2.1):
        box(sx, 0, 2.96, .07, 17.4, .18, 'white')          # fascia
    box(3.3, 0, 4.93, .22, 17.4, .06, 'shingle')           # ridge cap
    for s in (-1, 1):                                      # rake boards at the roof edge
        m.sheet([(3.3, s * 8.72, 4.92), (8.7, s * 8.72, 3.02), (8.7, s * 8.72, 2.86),
                 (3.3, s * 8.72, 4.76)], .05, 'white')
        m.sheet([(3.3, s * 8.72, 4.92), (-2.1, s * 8.72, 3.02), (-2.1, s * 8.72, 2.86),
                 (3.3, s * 8.72, 4.76)], .05, 'white')

    # Back wing roof, ridge along X at y 4.15, z 4.5, eaves y -.4 / 8.7.
    # Eave ends meet the front roof at x -2.1; only the ridge runs further
    # in (to x 2.3), so both slopes end slanted, never cut square.
    m.sheet([(-8.7, -0.4, 3.0), (-2.1, -0.4, 3.0), (2.3, 4.15, 4.5), (-8.7, 4.15, 4.5)], .12, 'shingle')
    m.sheet([(-8.7, 8.7, 3.0), (-2.1, 8.7, 3.0), (2.3, 4.15, 4.5), (-8.7, 4.15, 4.5)], .12, 'shingle')
    for sy in (-0.4, 8.7):
        box(-5.4, sy, 2.96, 6.6, .07, .18, 'white')        # fascia to the front roof
    box(-3.15, 4.15, 4.53, 11.1, .20, .06, 'shingle')      # ridge cap
    m.sheet([(-8.72, 4.15, 4.52), (-8.72, -0.4, 3.02), (-8.72, -0.4, 2.86),
             (-8.72, 4.15, 4.36)], .05, 'white')            # back rake boards
    m.sheet([(-8.72, 4.15, 4.52), (-8.72, 8.7, 3.02), (-8.72, 8.7, 2.86),
             (-8.72, 4.15, 4.36)], .05, 'white')

    # Brick chimney on the front roof back slope, cap above the ridge.
    box(1.0, -4.0, 4.25, .65, .65, 1.5, 'brick')
    box(1.0, -4.0, 5.02, .77, .77, .08, 'concrete')

    # Front (+X): door near y -1 with one step, two windows on each side.
    door((8.3, 0, 0), (1, 0), -1.0)
    box(8.55, -1.0, .14, .5, 1.6, .28, 'concrete')
    for yy in (-4.0, -6.8, 2.0, 4.8):
        window((8.3, 0, 0), (1, 0), yy, 1.3, 1.12, 2.52)

    # +Y side: three windows, -Y side: two windows.
    for xx in (-6.0, 0.5, 5.5):
        window((0, 8.3, 0), (0, 1), xx, 1.3, 1.12, 2.52)
    for xx in (1.2, 5.2):
        window((0, -8.3, 0), (0, -1), xx, 1.3, 1.12, 2.52)

    # Back (-X): back door and two windows. Exposed faces: one window each.
    door((-8.3, 0, 0), (-1, 0), 1.6)
    box(-8.55, 1.6, .14, .5, 1.4, .28, 'concrete')
    for yy in (4.2, 6.8):
        window((-8.3, 0, 0), (-1, 0), yy, 1.3, 1.12, 2.52)
    window((-1.7, 0, 0), (-1, 0), -4.0, 1.3, 1.12, 2.52)
    window((0, 0, 0), (0, -1), -5.0, 1.3, 1.12, 2.52)
