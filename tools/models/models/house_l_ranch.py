"""One-storey L-shaped house with attached garage, c.1970, 16 x 16 x 4.9.
Main part x -7.6..1.0, y +-7.6, ridge along Y at x -3.3. Garage wing
x 1.0..7.6, y 1.0..7.6 (+Y half), ridge along X at y 4.3, gable to the
front. Eaves z 2.6, overhang .4. Front (+X) to the street."""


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
    def door(at, face, c, w=1.0, z0=.30, z1=2.35):
        nx, ny = face
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'white')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .75, z1 - .08, .08)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                           (u0 - .05, u0 + .05, z0, z1, .11),
                           (u1 - .05, u1 + .05, z0, z1, .11)], 'white')
        kx, ky = (at[0] + nx * .14, c - .32) if nx else (c - .32, at[1] + ny * .14)
        box(kx, ky, z0 + .95, .07, .07, .07, 'trim')

    # Sliding glass door at the back.
    def sliding(at, face, c, w=2.4, z0=.30, z1=2.42):
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .02)], 'trim')
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                           (u0 - .05, u1 + .05, z0 - .05, z0 + .05, .11),
                           (u0 - .05, u0 + .05, z0, z1, .11),
                           (u1 - .05, u1 + .05, z0, z1, .11),
                           (c - .055, c + .055, z0, z1, .11)], 'white')
        m.panes(at, face, [(u0 - .14, u1 + .14, z0 - .14, z0, .15)], 'concrete')

    # Concrete foot and siding walls.
    box(-3.3, 0, .15, 8.6, 15.2, .30, 'concrete')          # main
    box(4.3, 4.3, .15, 6.6, 6.6, .30, 'concrete')          # garage
    box(-3.3, 0, 1.45, 8.6, 15.2, 2.30, 'siding')          # main walls z .3..2.6
    box(4.3, 4.3, 1.45, 6.6, 6.6, 2.30, 'siding')          # garage walls

    # Brick lower third of the front faces (up to the sills at z 1.02).
    # Recessed (outer face 4 cm proud of the wall) so doors and panels sit on it.
    box(1.02, -3.3, .66, .04, 8.6, .72, 'brick')           # main front, y -7.6..1.0
    for y in (1.36, 7.24):
        box(7.62, y, .66, .04, .72, .72, 'brick')          # garage front, beside the door

    # White corner boards on the convex corners, on both faces.
    for cx, cy in ((-7.6, -7.6), (-7.6, 7.6), (7.6, 7.6), (7.6, 1.0), (1.0, -7.6)):
        if cx in (-7.6, 7.6):   # front/back faces run along Y
            for fx, f in ((cx, (1, 0) if cx > 0 else (-1, 0)),):
                m.panes((fx, 0, 0), f, [(cy - .12, cy + .12, .30, 2.60, .055)], 'white')
        if cy in (-7.6, 7.6):   # long sides run along X
            m.panes((0, cy, 0), (0, 1) if cy > 0 else (0, -1),
                    [(cx - .12, cx + .12, .30, 2.60, .055)], 'white')
        if cy == 1.0:           # garage inner face runs along X
            m.panes((0, 1.0, 0), (0, -1), [(cx - .12, cx + .12, .30, 2.60, .055)], 'white')

    # Frieze under the eaves.
    m.panes((1.0, 0, 0), (1, 0), [(-7.6, 1.0, 2.48, 2.60, .03)], 'white')
    m.panes((-7.6, 0, 0), (-1, 0), [(-7.6, 7.6, 2.48, 2.60, .03)], 'white')
    m.panes((7.6, 0, 0), (1, 0), [(1.0, 7.6, 2.48, 2.60, .03)], 'white')
    for cy in (-7.6, 7.6):
        m.panes((0, cy, 0), (0, 1) if cy > 0 else (0, -1),
                [(-7.6, 7.6 if cy > 0 else 1.0, 2.48, 2.60, .03)], 'white')
    m.panes((0, 1.0, 0), (0, -1), [(1.0, 7.6, 2.48, 2.60, .03)], 'white')

    # Clapboard shadow lines, split round the openings.
    def lines(at, face, rows):
        for z, segs in rows:
            m.panes(at, face, [(a, b, z, z + .05, .035) for a, b in segs], 'siding')
    lines((1.0, 0, 0), (1, 0), [(z, [(-7.6, -6.7), (-5.1, -4.75), (-1.85, -1.6), (-.4, 1.0)]) for z in (1.25, 1.55, 1.85, 2.15)])
    lines((7.6, 0, 0), (1, 0), [(2.35, [(1.0, 7.6)])])
    lines((-7.6, 0, 0), (-1, 0),
          [(.45, [(-7.6, 4.0)]), (.65, [(-7.6, 4.0)]), (.85, [(-7.6, 4.0)]),
           (1.25, [(-7.6, -5.65), (-4.35, -3.15), (-1.85, -.65), (.65, 4.0), (6.5, 7.6)]),
           (1.55, [(-7.6, -5.65), (-4.35, -3.15), (-1.85, -.65), (.65, 4.0), (6.5, 7.6)]),
           (1.85, [(-7.6, -5.65), (-4.35, -3.15), (-1.85, -.65), (.65, 4.0), (6.5, 7.6)]),
           (2.15, [(-7.6, -5.65), (-4.35, -3.15), (-1.85, -.65), (.65, 4.0), (6.5, 7.6)])])
    # +Y side: windows at x -5.0 (main) and 4.3 (garage).
    lines((0, 7.6, 0), (0, 1),
          [(.45, [(-7.6, 7.6)]), (.65, [(-7.6, 7.6)]), (.85, [(-7.6, 7.6)]),
           (1.25, [(-7.6, -5.65), (-4.35, 3.65), (4.95, 7.6)]),
           (1.55, [(-7.6, -5.65), (-4.35, 3.65), (4.95, 7.6)]),
           (1.85, [(-7.6, -5.65), (-4.35, 3.65), (4.95, 7.6)]),
           (2.15, [(-7.6, -5.65), (-4.35, 3.65), (4.95, 7.6)])])
    # -Y side: windows at x -5.0 and -1.5. Wall only runs to x 1.0.
    lines((0, -7.6, 0), (0, -1),
          [(.45, [(-7.6, 1.0)]), (.65, [(-7.6, 1.0)]), (.85, [(-7.6, 1.0)]),
           (1.25, [(-7.6, -5.65), (-4.35, -2.15), (-.85, 1.0)]),
           (1.55, [(-7.6, -5.65), (-4.35, -2.15), (-.85, 1.0)]),
           (1.85, [(-7.6, -5.65), (-4.35, -2.15), (-.85, 1.0)]),
           (2.15, [(-7.6, -5.65), (-4.35, -2.15), (-.85, 1.0)])])
    # Garage inner face y 1.0: window at x 4.3.
    lines((0, 1.0, 0), (0, -1),
          [(.45, [(1.0, 7.6)]), (.65, [(1.0, 7.6)]), (.85, [(1.0, 7.6)]),
           (1.25, [(1.0, 3.65), (4.95, 7.6)]), (1.55, [(1.0, 3.65), (4.95, 7.6)]),
           (1.85, [(1.0, 3.65), (4.95, 7.6)]), (2.15, [(1.0, 3.65), (4.95, 7.6)])])

    # Main gables at y +-7.6, apex x -3.3, z 4.75.
    for s in (-1, 1):
        m.sheet([(-7.6, s * 7.6, 2.6), (1.0, s * 7.6, 2.6), (-3.3, s * 7.6, 4.75)], .12, 'siding')
        for z in (2.95, 3.25, 3.55, 3.85, 4.15, 4.45):
            xl = -7.6 + 2 * (z - 2.6) + .12
            xr = 1.0 - 2 * (z - 2.6) - .12
            if xr - xl > .3:
                m.panes((0, s * 7.67, 0), (0, s), [(xl, xr, z, z + .05, .035)], 'siding')

    # Garage gable at the front x 7.6, apex y 4.3, z 4.3.
    m.sheet([(7.6, 1.0, 2.6), (7.6, 7.6, 2.6), (7.6, 4.3, 4.3)], .12, 'siding')
    for z in (2.9, 3.15, 3.4, 3.65, 3.9):
        ylo = 1.0 + (z - 2.6) * (3.3 / 1.7) + .12
        yhi = 7.6 - (z - 2.6) * (3.3 / 1.7) - .12
        if yhi - ylo > .3:
            m.panes((7.67, 0, 0), (1, 0), [(ylo, yhi, z, z + .05, .035)], 'siding')

    # Main shingle roof, ridge along Y at x -3.3, z 4.75, eaves x -8.0 / 1.4.
    m.sheet([(1.4, -8.0, 2.58), (1.4, 8.0, 2.58), (-3.3, 8.0, 4.75), (-3.3, -8.0, 4.75)], .12, 'shingle')
    m.sheet([(-8.0, -8.0, 2.58), (-8.0, 8.0, 2.58), (-3.3, 8.0, 4.75), (-3.3, -8.0, 4.75)], .12, 'shingle')
    for sx in (1.4, -8.0):
        box(sx, 0, 2.54, .07, 16.0, .18, 'white')          # fascia
    box(-3.3, 0, 4.78, .22, 16.0, .06, 'shingle')          # ridge cap
    for s in (-1, 1):                                      # rake boards
        m.sheet([(-3.3, s * 8.02, 4.77), (1.4, s * 8.02, 2.60), (1.4, s * 8.02, 2.44),
                 (-3.3, s * 8.02, 4.61)], .05, 'white')
        m.sheet([(-3.3, s * 8.02, 4.77), (-8.0, s * 8.02, 2.60), (-8.0, s * 8.02, 2.44),
                 (-3.3, s * 8.02, 4.61)], .05, 'white')

    # Garage shingle roof, ridge along X at y 4.3, z 4.3. Back end at x -2.3
    # meets the main roof slope, so there is no gap and no hole.
    m.sheet([(1.35, 8.0, 2.58), (8.0, 8.0, 2.58), (8.0, 4.3, 4.3), (-2.3, 4.3, 4.3)], .12, 'shingle')
    m.sheet([(1.35, 0.6, 2.58), (8.0, 0.6, 2.58), (8.0, 4.3, 4.3), (-2.3, 4.3, 4.3)], .12, 'shingle')
    for sy in (8.0, 0.6):
        box(4.5, sy, 2.54, 7.0, .07, .18, 'white')         # fascia, front part only
    box(2.85, 4.3, 4.33, 10.3, .20, .06, 'shingle')        # ridge cap
    for s, sy in ((1, 8.02), (-1, 0.58)):                 # front rake boards
        m.sheet([(8.02, sy, 2.60), (8.02, 4.3, 4.34), (8.02, 4.3, 4.18), (8.02, sy, 2.44)], .05, 'white')

    # Small brick chimney on the back slope, a little higher than the ridge.
    box(-4.3, -2.0, 4.30, .65, .65, 1.50, 'brick')
    box(-4.3, -2.0, 5.08, .77, .77, .08, 'concrete')

    # Front (+X) of the main part: door, big window, normal window.
    door((1.0, 0, 0), (1, 0), -1.0)
    window((1.0, 0, 0), (1, 0), -3.3, 2.6, 1.02, 2.42, parts=3)   # 2.6 x 1.4
    window((1.0, 0, 0), (1, 0), -5.9, 1.3, 1.02, 2.42)
    # Small covered porch over the front door, on two thin posts.
    box(1.55, -1.0, 2.44, 1.10, 1.80, .10, 'white')
    box(1.55, -1.0, 2.50, 1.16, 1.86, .04, 'shingle')
    for sy in (-.78, .78):
        box(2.05, -1.0 + sy, 1.26, .09, .09, 2.30, 'white')
    box(1.55, -1.0, .14, 1.12, 1.90, .28, 'concrete')
    box(2.30, -1.0, .07, .32, 1.40, .14, 'concrete')

    # Garage front: one wide door 4.8 x 2.15, four panel rows.
    box(7.61, 4.3, 1.195, .02, 4.92, 2.17, 'trim')
    for i in range(4):
        box(7.635, 4.3, .12 + i * .5375 + .26875, .05, 4.8, .4875, 'white')
    for s in (-1, 1):
        box(7.65, 4.3 + s * 2.51, 1.195, .06, .12, 2.25, 'white')
    box(7.65, 4.3, 2.35, .06, 5.14, .12, 'white')
    box(7.69, 4.3, .45, .04, .30, .06, 'trim')
    for y in (2.5, 3.7, 4.9, 6.1):
        m.panes((7.6, 0, 0), (1, 0), [(y - .27, y + .27, 1.86, 2.14, .07)], 'trim')
        m.panes((7.6, 0, 0), (1, 0), [(y - .23, y + .23, 1.89, 2.11, .085)], 'glass')

    # Sides: two windows on each long side.
    for s, xs in ((1, (-5.0, 4.3)), (-1, (-5.0, -1.5))):
        for xx in xs:
            window((0, s * 7.6, 0), (0, s), xx, 1.3, 1.02, 2.42)
    # Garage inner face.
    window((0, 1.0, 0), (0, -1), 4.3, 1.3, 1.10, 2.10)

    # Back (-X): three windows and a sliding glass door.
    for yy in (-5.0, -2.5, 0.0):
        window((-7.6, 0, 0), (-1, 0), yy, 1.3, 1.02, 2.42)
    sliding((-7.6, 0, 0), (-1, 0), 5.2)
