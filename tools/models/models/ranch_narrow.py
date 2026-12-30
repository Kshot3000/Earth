"""Very long and shallow one-storey ranch, 7.5 x 21.5 x 4.7 including overhang.
Walls x -3.3..3.3, y -10.3..10.3, z .4..2.6. Ridge along Y at x 0, z 4.55,
eaves x +-3.75, y +-10.75, z 2.55. Front (+X): garage door at the +Y end,
then front door, a wide window and two smaller ones. From ranch_wide."""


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

    # Front door: white leaf, dark-backed glass above only, white frame.
    def door(at, face, c, w=1.0, z0=.40, z1=2.45):
        nx, ny = face
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'white')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .75, z1 - .08, .065)], 'trim')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .75, z1 - .08, .08)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                           (u0 - .05, u0 + .05, z0, z1, .11),
                           (u1 - .05, u1 + .05, z0, z1, .11)], 'white')
        kx, ky = (at[0] + nx * .08, c - .32) if nx else (c - .32, at[1] + ny * .08)
        box(kx, ky, z0 + .95, .07, .07, .07, 'trim')

    # Clapboard shadow lines, split round openings on each face.
    def split(lo, hi, openings):
        segs, cur = [], lo
        for a, b in sorted(openings):
            if a > cur + .05:
                segs.append((cur, a - .07))
            cur = max(cur, b + .07)
        if hi - cur > .05:
            segs.append((cur, hi))
        return segs

    def lines(at, face, lo, hi, low_openings, upper_openings, low=True):
        if low:
            for z in (.55, .85):
                m.panes(at, face, [(a, b, z, z + .05, .035)
                                   for a, b in split(lo, hi, low_openings)], 'concrete')
        for z in (1.25, 1.55, 1.85, 2.15):
            m.panes(at, face, [(a, b, z, z + .05, .035)
                               for a, b in split(lo, hi, upper_openings)], 'concrete')

    # Concrete foot and siding walls.
    box(0, 0, .20, 6.6, 20.6, .40, 'concrete')          # foot, z 0..0.40
    box(0, 0, 1.50, 6.6, 20.6, 2.20, 'siding')          # walls, z .4..2.6
    # Brick lower third of the front, z .4..1.02, split round door and garage.
    for a, b in ((-10.3, 2.9), (3.9, 5.3)):
        box(3.32, (a + b) / 2, .71, .04, b - a, .62, 'brick')

    # White corner boards on all four corners, on both faces.
    for cx, cy in ((-3.3, -10.3), (-3.3, 10.3), (3.3, -10.3), (3.3, 10.3)):
        m.panes((cx, 0, 0), (1, 0) if cx > 0 else (-1, 0),
                [(cy - .12, cy + .12, .40, 2.60, .055)], 'white')
        m.panes((0, cy, 0), (0, 1) if cy > 0 else (0, -1),
                [(cx - .12, cx + .12, .40, 2.60, .055)], 'white')

    # Frieze under the eaves.
    m.panes((3.3, 0, 0), (1, 0), [(-10.3, 10.3, 2.48, 2.60, .03)], 'white')
    m.panes((-3.3, 0, 0), (-1, 0), [(-10.3, 10.3, 2.48, 2.60, .03)], 'white')
    for cy in (-10.3, 10.3):
        m.panes((0, cy, 0), (0, 1) if cy > 0 else (0, -1),
                [(-3.3, 3.3, 2.48, 2.60, .03)], 'white')

    # Clapboard lines. Front openings: garage 5.3..10.1, door 2.9..3.9,
    # wide window -1.2..1.6, small windows -4.05..-2.75 and -7.45..-6.15.
    # Front has brick below the sills, so only the upper rows.
    lines((3.3, 0, 0), (1, 0), -10.3, 10.3,
          [(2.9, 3.9), (5.3, 10.1)],
          [(2.9, 3.9), (5.3, 10.1), (-1.2, 1.6), (-4.05, -2.75), (-7.45, -6.15)],
          low=False)
    # Back: door 8.4..9.4, windows at -5.5, -2.5, 0.5, 3.5, 6.5 (w 1.3).
    lines((-3.3, 0, 0), (-1, 0), -10.3, 10.3,
          [(8.4, 9.4)],
          [(8.4, 9.4)] + [(c - .65, c + .65) for c in (-5.5, -2.5, 0.5, 3.5, 6.5)])
    # +Y side: one window at x 0 (w 1.3). -Y side: windows at x -1.9, 1.9.
    lines((0, 10.3, 0), (0, 1), -3.3, 3.3, [], [(-.65, .65)])
    lines((0, -10.3, 0), (0, -1), -3.3, 3.3, [],
          [(-2.55, -1.25), (1.25, 2.55)])

    # Gables at y +-10.3, apex x 0, z 4.55, with siding lines up the slopes.
    for s in (-1, 1):
        m.sheet([(-3.3, s * 10.3, 2.6), (3.3, s * 10.3, 2.6), (0, s * 10.3, 4.55)],
                .12, 'siding')
        for z in (2.95, 3.25, 3.55, 3.85, 4.15, 4.35):
            xl = -3.3 + 3.3 * (z - 2.6) / 1.95 + .12
            xr = 3.3 - 3.3 * (z - 2.6) / 1.95 - .12
            if xr - xl > .3:
                m.panes((0, s * 10.36, 0), (0, s), [(xl, xr, z, z + .05, .035)], 'concrete')

    # Shingle roof, ridge along Y at x 0, z 4.55, eaves x +-3.75, y +-10.75.
    m.sheet([(3.75, -10.75, 2.55), (3.75, 10.75, 2.55), (0, 10.75, 4.55), (0, -10.75, 4.55)],
            .12, 'shingle')
    m.sheet([(-3.75, -10.75, 2.55), (-3.75, 10.75, 2.55), (0, 10.75, 4.55), (0, -10.75, 4.55)],
            .12, 'shingle')
    for sx in (3.75, -3.75):
        box(sx, 0, 2.51, .07, 21.5, .18, 'white')          # fascia
        box(sx, 0, 2.44, .06, 21.5, .08, 'white')          # gutter
    box(0, 0, 4.58, .22, 21.5, .06, 'shingle')             # ridge cap
    for s in (-1, 1):                                      # rake boards
        m.sheet([(0, s * 10.77, 4.57), (3.75, s * 10.77, 2.57), (3.75, s * 10.77, 2.41),
                 (0, s * 10.77, 4.41)], .05, 'white')
        m.sheet([(0, s * 10.77, 4.57), (-3.75, s * 10.77, 2.57), (-3.75, s * 10.77, 2.41),
                 (0, s * 10.77, 4.41)], .05, 'white')

    # Brick chimney on the front slope, cap above the roof.
    box(1.4, -2.0, 3.85, .6, .6, 1.5, 'brick')          # z 3.1..4.6
    box(1.4, -2.0, 4.64, .72, .72, .08, 'concrete')    # cap, top 4.68

    # Front (+X): garage door at the +Y end, centre y 7.7, 4.8 x 2.2.
    box(3.31, 7.7, 1.10, .02, 4.92, 2.20, 'trim')          # backing
    for i in range(4):
        box(3.345, 7.7, .275 + i * .55, .05, 4.8, .525, 'white')
    for s in (-1, 1):
        box(3.36, 7.7 + s * 2.51, 1.14, .06, .12, 2.28, 'white')
    box(3.36, 7.7, 2.26, .06, 5.14, .12, 'white')
    box(3.40, 7.7, .45, .04, .30, .06, 'trim')             # handle
    for y in (5.95, 6.95, 7.95, 8.95):                    # top-panel windows
        m.panes((3.3, 0, 0), (1, 0), [(y - .27, y + .27, 1.86, 2.14, .07)], 'trim')
        m.panes((3.3, 0, 0), (1, 0), [(y - .23, y + .23, 1.89, 2.11, .085)], 'glass')

    # Front door at y 3.4, with a step and a wall lamp beside it.
    door((3.3, 0, 0), (1, 0), 3.4)
    box(3.60, 3.4, .14, .50, 1.60, .28, 'concrete')        # step
    box(3.38, 2.55, 2.22, .12, .16, .26, 'trim')           # lamp body
    box(3.45, 2.55, 2.22, .02, .12, .16, 'glass')     # lamp face
    box(3.38, 2.55, 2.38, .14, .18, .04, 'white')          # lamp cap

    window((3.3, 0, 0), (1, 0), 0.2, 2.8, 1.05, 2.42, parts=3)   # wide window
    window((3.3, 0, 0), (1, 0), -3.4, 1.3, 1.05, 2.42)
    window((3.3, 0, 0), (1, 0), -6.8, 1.3, 1.05, 2.42)

    # Sides: one window on the garage end (+Y), two on the other (-Y).
    window((0, 10.3, 0), (0, 1), 0.0, 1.3, 1.05, 2.42)
    window((0, -10.3, 0), (0, -1), -1.9, 1.3, 1.05, 2.42)
    window((0, -10.3, 0), (0, -1), 1.9, 1.3, 1.05, 2.42)

    # Back (-X): back door at y 8.9, five windows.
    door((-3.3, 0, 0), (-1, 0), 8.9)
    box(-3.60, 8.9, .14, .50, 1.50, .28, 'concrete')       # step
    for yy in (-5.5, -2.5, 0.5, 3.5, 6.5):
        window((-3.3, 0, 0), (-1, 0), yy, 1.3, 1.05, 2.42)
