"""One-storey L-shaped house, 17.5 x 17.5 x 5, front to +X.
Main part x -8.3..3.5, y +-8.3, ridge along Y at x -2.4, z 4.9.
Garage wing x 3.5..8.3, y 0..8.3, ridge along X at y 4.15, z 4.5,
gable to the front, running back into the main roof. Eaves z 3.0,
concrete foundation .4 high, overhang .35-.4."""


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
        kx, ky = (at[0] + nx * .08, c - .32) if nx else (c - .32, at[1] + ny * .08)
        box(kx, ky, z0 + .95, .07, .07, .07, 'trim')

    # Concrete foot and siding walls, z .4..3.0.
    box(-2.4, 0, .20, 11.8, 16.6, .40, 'concrete')      # main foot
    box(5.9, 4.15, .20, 4.8, 8.3, .40, 'concrete')      # garage foot
    box(-2.4, 0, 1.70, 11.8, 16.6, 2.60, 'siding')      # main walls
    box(5.9, 4.15, 1.70, 4.8, 8.3, 2.60, 'siding')      # garage walls

    # White corner boards on the five convex corners, on both faces.
    def corner(face, at, u):
        m.panes(at, face, [(u - .12, u + .12, .40, 3.00, .055)], 'white')
    corner((-1, 0), (-8.3, 0, 0), -8.3); corner((0, -1), (0, -8.3, 0), -8.3)
    corner((-1, 0), (-8.3, 0, 0), 8.3);  corner((0, 1), (0, 8.3, 0), -8.3)
    corner((1, 0), (8.3, 0, 0), 8.3);    corner((0, 1), (0, 8.3, 0), 8.3)
    corner((1, 0), (8.3, 0, 0), 0.0);    corner((0, -1), (0, 0, 0), 8.3)
    corner((1, 0), (3.5, 0, 0), -8.3);   corner((0, -1), (0, -8.3, 0), 3.5)

    # Frieze under the eaves, z 2.88..3.0.
    m.panes((3.5, 0, 0), (1, 0), [(-8.3, 0, 2.88, 3.0, .03)], 'white')
    m.panes((8.3, 0, 0), (1, 0), [(0, 8.3, 2.88, 3.0, .03)], 'white')
    m.panes((-8.3, 0, 0), (-1, 0), [(-8.3, 8.3, 2.88, 3.0, .03)], 'white')
    m.panes((0, 8.3, 0), (0, 1), [(-8.3, 8.3, 2.88, 3.0, .03)], 'white')
    m.panes((0, -8.3, 0), (0, -1), [(-8.3, 3.5, 2.88, 3.0, .03)], 'white')
    m.panes((0, 0, 0), (0, -1), [(3.5, 8.3, 2.88, 3.0, .03)], 'white')

    # Clapboard shadow lines (concrete, so they read on sunlit siding),
    # split round every opening. Openings: (u0, u1, z0, z1).
    def lines(at, face, lo, hi, openings):
        for z in (.55, .85, 1.15, 1.45, 1.75, 2.05, 2.35):
            segs, a = [], lo
            for u0, u1, z0, z1 in sorted(openings):
                if z0 - .1 < z + .05 and z1 + .1 > z and u1 > lo and u0 < hi:
                    if u0 - .12 > a:
                        segs.append((a, min(u0 - .12, hi)))
                    a = max(a, u1 + .12)
            if a < hi:
                segs.append((a, hi))
            if segs:
                m.panes(at, face, [(x, y, z, z + .05, .035) for x, y in segs], 'concrete')
    W = (1.05, 2.45)
    lines((3.5, 0, 0), (1, 0), -8.3, 0, [(-1.45, -.25, .40, 2.45),
          (-3.7, -2.3, *W), (-6.7, -5.3, *W)])
    lines((8.3, 0, 0), (1, 0), 0, 8.3, [(1.95, 6.85, .40, 2.55)])
    lines((-8.3, 0, 0), (-1, 0), -8.3, 8.3,
          [(6.3, 7.5, .40, 2.45), (-6.85, -5.55, *W), (-3.75, -2.45, *W),
           (-.65, .65, *W), (2.35, 3.65, *W)])
    lines((0, 8.3, 0), (0, 1), -8.3, 8.3,
          [(-6.65, -5.35, *W), (-3.65, -2.35, *W), (5.25, 6.55, *W)])
    lines((0, -8.3, 0), (0, -1), -8.3, 3.5,
          [(-6.85, -5.55, *W), (-3.75, -2.45, *W), (-.75, .55, *W)])
    lines((0, 0, 0), (0, -1), 3.5, 8.3, [(5.25, 6.55, *W)])

    # Main gables at y +-8.3, apex x -2.4, z 4.9, with clapboard lines.
    for s in (-1, 1):
        m.sheet([(-8.3, s * 8.3, 3.0), (3.5, s * 8.3, 3.0), (-2.4, s * 8.3, 4.9)], .12, 'siding')
        for z in (3.3, 3.6, 3.9, 4.2, 4.5):
            xl = -8.3 + (z - 3.0) * (5.9 / 1.9) + .14
            xr = 3.5 - (z - 3.0) * (5.9 / 1.9) - .14
            if xr - xl > .3:
                m.panes((0, s * 8.37, 0), (0, s), [(xl, xr, z, z + .05, .035)], 'concrete')

    # Garage gable at the front x 8.3, apex y 4.15, z 4.5.
    m.sheet([(8.3, 0, 3.0), (8.3, 8.3, 3.0), (8.3, 4.15, 4.5)], .12, 'siding')
    for z in (3.3, 3.55, 3.8, 4.05, 4.3):
        ylo = (z - 3.0) * (4.15 / 1.5) + .14
        yhi = 8.3 - (z - 3.0) * (4.15 / 1.5) - .14
        if yhi - ylo > .3:
            m.panes((8.37, 0, 0), (1, 0), [(ylo, yhi, z, z + .05, .035)], 'concrete')

    # Main shingle roof, ridge along Y at x -2.4, z 4.9, eaves x 3.9 / -8.65.
    m.sheet([(3.9, -8.65, 3.0), (3.9, 8.65, 3.0), (-2.4, 8.65, 4.9), (-2.4, -8.65, 4.9)], .12, 'shingle')
    m.sheet([(-8.65, -8.65, 3.0), (-8.65, 8.65, 3.0), (-2.4, 8.65, 4.9), (-2.4, -8.65, 4.9)], .12, 'shingle')
    box(3.9, 0, 2.96, .07, 17.3, .18, 'white')          # front fascia
    box(-8.65, 0, 2.96, .07, 17.3, .18, 'white')        # back fascia
    box(-2.4, 0, 4.93, .22, 17.3, .06, 'shingle')       # ridge cap
    for s in (-1, 1):                                   # rake boards
        m.sheet([(-2.4, s * 8.67, 4.92), (3.9, s * 8.67, 3.02), (3.9, s * 8.67, 2.86),
                 (-2.4, s * 8.67, 4.76)], .05, 'white')
        m.sheet([(-2.4, s * 8.67, 4.92), (-8.65, s * 8.67, 3.02), (-8.65, s * 8.67, 2.86),
                 (-2.4, s * 8.67, 4.76)], .05, 'white')

    # Garage shingle roof, ridge along X at y 4.15, z 4.5. The back edge
    # is diagonal: it runs from the eave corner (3.9, y, 3.0) up to the
    # ridge, where the garage ridge meets the main roof slope.
    m.sheet([(8.7, -.4, 3.0), (8.7, 4.15, 4.5), (-1.3, 4.15, 4.5), (3.9, -.4, 3.0)], .12, 'shingle')
    m.sheet([(8.7, 8.65, 3.0), (8.7, 4.15, 4.5), (-1.3, 4.15, 4.5), (3.9, 8.65, 3.0)], .12, 'shingle')
    box(6.3, -.4, 2.96, 4.8, .07, .18, 'white')          # south fascia
    box(6.3, 8.65, 2.96, 4.8, .07, .18, 'white')         # north fascia
    box(3.7, 4.15, 4.53, 10.0, .20, .06, 'shingle')      # ridge cap
    for sy in (-.42, 8.67):                             # front rake boards
        m.sheet([(8.72, sy, 3.02), (8.72, 4.15, 4.52), (8.72, 4.15, 4.36),
                 (8.72, sy, 2.86)], .05, 'white')

    # Front (+X) of the main part: door and windows. The door is centred
    # at y -.85 (not -.1): the garage wing covers y >= 0, so a door
    # spanning -.7..0.5 would be buried half inside the garage box.
    door((3.5, 0, 0), (1, 0), -.85, w=1.2)
    window((3.5, 0, 0), (1, 0), -3, 1.4, 1.05, 2.45)
    window((3.5, 0, 0), (1, 0), -6, 1.4, 1.05, 2.45)
    box(3.8, -.85, .10, .6, 1.7, .20, 'concrete')        # one step

    # Garage front: one double door 4.9 wide in the middle at y 4.4, four rows.
    box(8.31, 4.4, 1.475, .02, 4.92, 2.17, 'trim')
    for i in range(4):
        box(8.335, 4.4, .4 + i * .5375 + .26875, .05, 4.9, .4875, 'white')
    for s in (-1, 1):
        box(8.35, 4.4 + s * 2.51, 1.475, .06, .12, 2.25, 'white')
    box(8.35, 4.4, 2.58, .06, 5.14, .12, 'white')
    box(8.37, 4.4, .85, .04, .30, .06, 'trim')
    for y in (2.6, 3.8, 5.0, 6.2):
        m.panes((8.3, 0, 0), (1, 0), [(y - .27, y + .27, 2.18, 2.47, .07)], 'trim')
        m.panes((8.3, 0, 0), (1, 0), [(y - .23, y + .23, 2.21, 2.44, .085)], 'glass')

    # Sides: three windows on +Y, three on -Y.
    for xx in (-6, -3, 5.9):
        window((0, 8.3, 0), (0, 1), xx, 1.3, 1.05, 2.45)
    for xx in (-6.2, -3.1, -.1):
        window((0, -8.3, 0), (0, -1), xx, 1.3, 1.05, 2.45)
    # Garage inner face (y 0, facing the empty notch).
    window((0, 0, 0), (0, -1), 5.9, 1.3, 1.05, 2.45)

    # Back (-X): four windows and a door.
    for yy in (-6.2, -3.1, 0.0, 3.0):
        window((-8.3, 0, 0), (-1, 0), yy, 1.3, 1.05, 2.45)
    door((-8.3, 0, 0), (-1, 0), 6.9, w=1.2)
    box(-8.6, 6.9, .10, .6, 1.6, .20, 'concrete')        # one step
