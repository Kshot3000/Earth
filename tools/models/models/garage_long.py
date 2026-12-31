"""Long narrow detached garage, gable to the front (ridge along X).
Start from models/garage_two_car.py. Walls x +-6.25, y +-2.0, z .12..2.50;
roof ridge z 3.20, eaves y +-2.35 at z 2.35, overhang .35 in X.
Six materials: concrete, siding, white, trim, glass, shingle (no lamp,
so the light_front material is not needed)."""


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # Window in panes: dark back, glass, white frame, concrete sill.
    # at is a point on the wall, face the way it looks, c the centre along it.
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

    # Clapboard shadow lines split round every opening, so no line crosses
    # a window or door. excluded: list of (u0, u1) to keep clear.
    def lines(at, face, z, lo, hi, excluded):
        segs, cur = [], lo
        for a, b in sorted(excluded):
            if a > cur:
                segs.append((cur, a))
            cur = max(cur, b)
        if hi > cur:
            segs.append((cur, hi))
        m.panes(at, face, [(a, b, z, z + .05, .035) for a, b in segs], 'siding')

    # Concrete slab, then siding walls.
    box(0, 0, .06, 13.0, 4.3, .12, 'concrete')
    box(0, 0, 1.31, 12.5, 4.0, 2.38, 'siding')

    # White corner boards and frieze under the eaves.
    for sy in (-2.0, 2.0):
        m.panes((6.25, 0, 0), (1, 0), [(sy - .12, sy + .12, .12, 2.50, .055)], 'white')
        m.panes((-6.25, 0, 0), (-1, 0), [(sy - .12, sy + .12, .12, 2.50, .055)], 'white')
    for sx in (-6.25, 6.25):
        m.panes((0, 2.0, 0), (0, 1), [(sx - .12, sx + .12, .12, 2.50, .055)], 'white')
        m.panes((0, -2.0, 0), (0, -1), [(sx - .12, sx + .12, .12, 2.50, .055)], 'white')
    m.panes((6.25, 0, 0), (1, 0), [(-2.0, 2.0, 2.38, 2.50, .03)], 'white')
    m.panes((-6.25, 0, 0), (-1, 0), [(-2.0, 2.0, 2.38, 2.50, .03)], 'white')
    m.panes((0, 2.0, 0), (0, 1), [(-6.25, 6.25, 2.38, 2.50, .03)], 'white')
    m.panes((0, -2.0, 0), (0, -1), [(-6.25, 6.25, 2.38, 2.50, .03)], 'white')

    # Clapboard lines. Front: overhead door y -1.35..1.35, z .12..2.22.
    for z in (2.30, 2.42):
        lines((6.25, 0, 0), (1, 0), z, -2.0, 2.0, [])
    # Back: window y -.55..55, z 1.1..2.1.
    for z in (.45, .65, .85, .95, 2.30, 2.42):
        lines((-6.25, 0, 0), (-1, 0), z, -2.0, 2.0, [])
    for z in (1.25, 1.55, 1.85):
        lines((-6.25, 0, 0), (-1, 0), z, -2.0, 2.0, [(-.55, .55)])
    # Left side (+Y): door x -4.65..-3.75, windows x -1.45..-0.55 and 1.75..2.65.
    for z in (.45, .65, .85, .95):
        lines((0, 2.0, 0), (0, 1), z, -6.25, 6.25, [(-4.65, -3.75)])
    for z in (1.25, 1.55, 1.85):
        lines((0, 2.0, 0), (0, 1), z, -6.25, 6.25,
              [(-4.65, -3.75), (-1.45, -.55), (1.75, 2.65)])
    for z in (2.30, 2.42):
        lines((0, 2.0, 0), (0, 1), z, -6.25, 6.25, [])
    # Right side (-Y): windows at the same x as on the left.
    for z in (.45, .65, .85, .95, 2.30, 2.42):
        lines((0, -2.0, 0), (0, -1), z, -6.25, 6.25, [])
    for z in (1.25, 1.55, 1.85):
        lines((0, -2.0, 0), (0, -1), z, -6.25, 6.25, [(-1.45, -.55), (1.75, 2.65)])

    # Gable triangles in siding, ridge along X, apex z 3.18.
    for gx in (6.25, -6.25):
        m.sheet([(gx, -2.0, 2.50), (gx, 2.0, 2.50), (gx, 0, 3.18)], .12, 'siding')
        face = (1, 0) if gx > 0 else (-1, 0)
        off = .06 if gx > 0 else -.06
        for z, excl in ((2.75, [(-.25, .25)] if gx > 0 else []),
                        (2.95, [(-.25, .25)] if gx > 0 else [])):
            hw = 2.0 * (3.18 - z) / .68 - .06
            lines((gx + off, 0, 0), face, z, -hw, hw, excl)

    # Shingle roof, eaves y +-2.35 at z 2.35, ridge z 3.20, .35 overhang in X.
    for s in (-1, 1):
        m.sheet([(-6.6, s * 2.35, 2.35), (6.6, s * 2.35, 2.35),
                 (6.6, 0, 3.20), (-6.6, 0, 3.20)], .12, 'shingle')
        box(0, s * 2.35, 2.31, 13.2, .07, .18, 'white')          # fascia
    box(0, 0, 3.21, 13.24, .20, .05, 'shingle')                   # ridge cap
    for gx in (6.62, -6.62):                                     # rake boards
        for s in (-1, 1):
            m.sheet([(gx, 0, 3.24), (gx, s * 2.37, 2.39),
                     (gx, s * 2.37, 2.26), (gx, 0, 3.10)], .05, 'white')

    # Front (+X): one sectional door 2.7 x 2.1, four panel rows, dark
    # backing showing in the thin gaps between the panels.
    box(6.26, 0, 1.17, .02, 2.72, 2.12, 'trim')
    for i in range(4):
        box(6.28, 0, .12 + i * .525 + .2375, .05, 2.7, .475, 'white')
    for s in (-1, 1):
        box(6.30, s * 1.41, 1.17, .06, .12, 2.25, 'white')      # frame jambs
    box(6.30, 0, 2.30, .06, 2.94, .12, 'white')                  # frame head
    box(6.32, 0, .10, .06, 2.94, .08, 'trim')                    # threshold
    # Four small windows in the top panel.
    for y in (-.975, -.325, .325, .975):
        box(6.315, y, 1.93, .02, .42, .26, 'trim')
        box(6.33, y, 1.93, .02, .38, .22, 'glass')
    for y in (-.65, 0, .65):
        box(6.33, y, 1.93, .05, .04, .28, 'white')               # mullions
    box(6.33, 0, .45, .04, .30, .06, 'trim')                     # handle
    window((6.32, 0, 0), (1, 0), 0, .5, 2.62, 3.02)              # gable window, on the outer face of the gable sheet

    # Left side (+Y): side door near the back and two small windows.
    side_door((0, 2.0, 0), (0, 1), -4.2)
    window((0, 2.0, 0), (0, 1), -1.0, .9, 1.15, 2.05)
    window((0, 2.0, 0), (0, 1), 2.2, .9, 1.15, 2.05)
    # Right side (-Y): two small windows. Back (-X): one window.
    window((0, -2.0, 0), (0, -1), -1.0, .9, 1.15, 2.05)
    window((0, -2.0, 0), (0, -1), 2.2, .9, 1.15, 2.05)
    window((-6.25, 0, 0), (-1, 0), 0, 1.1, 1.1, 2.1)

    # Downpipe at the front-left corner, clear of the corner board.
    box(6.05, 2.03, 1.21, .07, .07, 2.18, 'white')
    box(6.05, 2.20, 2.31, .07, .36, .07, 'white')   # elbow out to the fascia
    box(6.05, 2.05, .10, .07, .18, .07, 'white')
