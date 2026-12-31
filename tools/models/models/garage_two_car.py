"""Detached two-car garage, gable to the front (ridge along X)."""


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # Window / door in panes: dark back, glass, white frame, concrete sill.
    # at is a point on the wall, face the way it looks, c the centre along the wall.
    def window(at, face, c, w, z0, z1):
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .025)], 'trim')
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'glass')
        bars = [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                (u0 - .05, u1 + .05, z0 - .05, z0 + .05, .11),
                (u0 - .05, u0 + .05, z0, z1, .11),
                (u1 - .05, u1 + .05, z0, z1, .11),
                (c - .055, c + .055, z0, z1, .11)]
        m.panes(at, face, bars, 'white')
        m.panes(at, face, [(u0 - .14, u1 + .14, z0 - .14, z0, .15)], 'concrete')

    def side_door(at, face, c, w=.9, z0=.12, z1=2.07):
        nx, ny = face
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'white')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .70, z1 - .08, .065)], 'trim')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .70, z1 - .08, .08)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                           (u0 - .05, u0 + .05, z0, z1, .11),
                           (u1 - .05, u1 + .05, z0, z1, .11)], 'white')
        kx, ky = (at[0] + nx * .14, c - .32) if nx else (c - .32, at[1] + ny * .14)
        box(kx, ky, z0 + .95, .07, .07, .07, 'trim')

    # Concrete apron, then siding walls x +-3.0, y +-2.9, z .12..2.74.
    box(.15, 0, .06, 7.0, 6.9, .12, 'concrete')
    box(0, 0, 1.43, 6.0, 5.8, 2.62, 'siding')

    # White corner boards and frieze, as panes on the wall faces.
    for sy in (-2.9, 2.9):
        m.panes((3.0, 0, 0), (1, 0), [(sy - .12, sy + .12, .12, 2.74, .055)], 'white')
        m.panes((-3.0, 0, 0), (-1, 0), [(sy - .12, sy + .12, .12, 2.74, .055)], 'white')
    for sx in (-3.0, 3.0):
        m.panes((0, 2.9, 0), (0, 1), [(sx - .12, sx + .12, .12, 2.74, .055)], 'white')
        m.panes((0, -2.9, 0), (0, -1), [(sx - .12, sx + .12, .12, 2.74, .055)], 'white')
    m.panes((3.0, 0, 0), (1, 0), [(-2.9, 2.9, 2.62, 2.74, .03)], 'white')
    m.panes((-3.0, 0, 0), (-1, 0), [(-2.9, 2.9, 2.62, 2.74, .03)], 'white')
    m.panes((0, 2.9, 0), (0, 1), [(-3.0, 3.0, 2.62, 2.74, .03)], 'white')
    m.panes((0, -2.9, 0), (0, -1), [(-3.0, 3.0, 2.62, 2.74, .03)], 'white')

    # Clapboard shadow lines, kept clear of openings: low rows everywhere,
    # upper rows only above the front door and split round side openings.
    for z in (2.40, 2.55):
        m.panes((3.0, 0, 0), (1, 0), [(-2.9, 2.9, z, z + .05, .035)], 'siding')
    for z in (.45, .65, .85, .95, 2.35, 2.52):
        m.panes((-3.0, 0, 0), (-1, 0), [(-2.9, 2.9, z, z + .05, .035)], 'siding')
    for z in (.45, .65, .85, .95):
        m.panes((0, 2.9, 0), (0, 1), [(-3.0, 3.0, z, z + .05, .035)], 'siding')
        m.panes((0, -2.9, 0), (0, -1), [(-3.0, 3.0, z, z + .05, .035)], 'siding')
    for z in (1.25, 1.55, 1.85, 2.15):
        # Left (+Y): side door u -2.35..-1.45, window u 0.85..1.95.
        m.panes((0, 2.9, 0), (0, 1),
                [(-3.0, -2.35, z, z + .05, .035), (-1.45, .85, z, z + .05, .035), (1.95, 3.0, z, z + .05, .035)],
                'siding')
        # Right (-Y): window u 0.85..1.95 only.
        m.panes((0, -2.9, 0), (0, -1),
                [(-3.0, .85, z, z + .05, .035), (1.95, 3.0, z, z + .05, .035)], 'siding')
    for z in (2.35, 2.52):
        m.panes((0, 2.9, 0), (0, 1), [(-3.0, 3.0, z, z + .05, .035)], 'siding')
        m.panes((0, -2.9, 0), (0, -1), [(-3.0, 3.0, z, z + .05, .035)], 'siding')

    # Gable triangles in siding, ridge along X, apex z 4.02.
    for gx in (3.0, -3.0):
        m.sheet([(gx, -2.9, 2.74), (gx, 2.9, 2.74), (gx, 0, 4.02)], .12, 'siding')
        face = (1, 0) if gx > 0 else (-1, 0)
        for z in (2.95, 3.15, 3.35, 3.55, 3.75):
            hw = 2.9 * (4.02 - z) / 1.28 - .07
            if hw > .25:
                m.panes((gx + (.06 if gx > 0 else -.06), 0, 0), face, [(-hw, hw, z, z + .05, .035)], 'siding')

    # Shingle roof, eaves y +-3.35 at z 2.55, ridge z 4.10.
    for s in (-1, 1):
        m.sheet([(-3.35, s * 3.35, 2.55), (3.35, s * 3.35, 2.55),
                 (3.35, 0, 4.10), (-3.35, 0, 4.10)], .12, 'shingle')
        box(0, s * 3.35, 2.51, 6.7, .07, .18, 'white')          # fascia
    box(0, 0, 4.115, 6.74, .20, .05, 'shingle')                   # ridge cap
    for gx in (3.37, -3.37):                                    # rake boards
        for s in (-1, 1):
            m.sheet([(gx, 0, 4.14), (gx, s * 3.37, 2.59), (gx, s * 3.37, 2.45), (gx, 0, 3.98)], .05, 'white')

    # Front (+X): ONE wide sectional door 4.9 x 2.15, four panel rows.
    box(3.01, 0, 1.195, .02, 4.92, 2.17, 'trim')                 # dark backing
    for i in range(4):
        box(3.035, 0, .12 + i * .5375 + .26875, .05, 4.9, .4875, 'white')
    for s in (-1, 1):
        box(3.05, s * 2.51, 1.195, .06, .12, 2.25, 'white')      # frame jambs
    box(3.05, 0, 2.35, .06, 5.14, .12, 'white')                  # frame head
    box(3.09, 0, .45, .04, .30, .06, 'trim')                     # handle
    # Row of small windows in the top panel.
    for y in (-2.0, -1.2, -.4, .4, 1.2, 2.0):
        m.panes((3.0, 0, 0), (1, 0), [(y - .27, y + .27, 1.86, 2.14, .07)], 'trim')
        m.panes((3.0, 0, 0), (1, 0), [(y - .23, y + .23, 1.89, 2.11, .085)], 'glass')
    m.panes((3.0, 0, 0), (1, 0),
            [(-1.6, -1.54, 1.86, 2.14, .09), (-.8, -.74, 1.86, 2.14, .09),
             (-.06, 0, 1.86, 2.14, .09), (.74, .8, 1.86, 2.14, .09), (1.54, 1.6, 1.86, 2.14, .09)],
            'white')
    window((3.10, 0, 0), (1, 0), 0, .7, 3.05, 3.55)                 # gable window

    # Left side (+Y): side door near the back, one window.
    side_door((0, 2.9, 0), (0, 1), -1.9)
    window((0, 2.9, 0), (0, 1), 1.4, 1.1, 1.1, 2.1)
    # Right side (-Y): one window. Back (-X): one window.
    window((0, -2.9, 0), (0, -1), 1.4, 1.1, 1.1, 2.1)
    window((-3.0, 0, 0), (-1, 0), 0, 1.1, 1.1, 2.1)

    # Downpipe at the front-left corner, clear of the corner board.
    box(2.6, 2.93, 1.315, .07, .07, 2.39, 'white')
    box(2.6, 3.15, 2.51, .07, .46, .07, 'white')   # elbow out to the fascia
    box(2.6, 3.0, .10, .07, .20, .07, 'white')
