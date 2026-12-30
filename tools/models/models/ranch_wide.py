"""Long one-storey ranch, c.1962, 11 x 20 x 4.9 including the overhang.
Plain long shape: walls x -5..5, y -9.5..9.5, one roof with the ridge
along Y at x = 0, eaves z 2.6, overhang .45, ridge z 4.6, gable triangles
in the side walls. Front (+X) to the street, garage in the LEFT (+Y) end."""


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

    # Plain door (no glass), for the back door into the garage.
    def plain_door(at, face, c, w=1.0, z0=.30, z1=2.10):
        nx, ny = face
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'white')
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

    # Concrete foot and siding walls, then the brick lower third of the front.
    box(0, 0, .15, 10.0, 19.0, .30, 'concrete')          # foot, z 0..0.30
    box(0, 0, 1.45, 10.0, 19.0, 2.30, 'siding')          # walls, z .3..2.6
    for a, b in ((-9.5, 1.05), (2.15, 4.05), (9.15, 9.5)):   # brick front, z .30..1.02, never behind a door
        box(5.02, (a + b) / 2, .66, .04, b - a, .72, 'brick')

    # White corner boards on all four corners, on both faces.
    for cx, cy in ((-5, -9.5), (-5, 9.5), (5, -9.5), (5, 9.5)):
        m.panes((cx, 0, 0), (1, 0) if cx > 0 else (-1, 0),
                [(cy - .12, cy + .12, .30, 2.60, .055)], 'white')
        m.panes((0, cy, 0), (0, 1) if cy > 0 else (0, -1),
                [(cx - .12, cx + .12, .30, 2.60, .055)], 'white')

    # Frieze under the eaves.
    m.panes((5, 0, 0), (1, 0), [(-9.5, 9.5, 2.48, 2.60, .03)], 'white')
    m.panes((-5, 0, 0), (-1, 0), [(-9.5, 9.5, 2.48, 2.60, .03)], 'white')
    for cy in (-9.5, 9.5):
        m.panes((0, cy, 0), (0, 1) if cy > 0 else (0, -1),
                [(-5, 5, 2.48, 2.60, .03)], 'white')

    # Clapboard shadow lines, split round the openings.
    def lines(at, face, rows):
        for z, segs in rows:
            m.panes(at, face, [(a, b, z, z + .05, .035) for a, b in segs], 'siding')
    # Front: solid brick below the sills, siding rows above them.
    lines((5, 0, 0), (1, 0),
          [(z, [(-9.5, -8.45), (-7.35, -6.05), (-4.75, -3.4), (-.6, 1.1), (2.1, 4.2), (9.0, 9.5)])
           for z in (1.25, 1.55, 1.85)] +
          [(2.15, [(-9.5, -8.45), (-7.35, -6.05), (-4.75, -3.4), (-.6, 1.1)])])
    # Back: sliding door 1.3..3.7, door 6.0..7.0, windows at -1.0, -3.4, -5.8, -8.2.
    lines((-5, 0, 0), (-1, 0),
          [(z, [(-9.5, 1.3), (3.7, 6.0), (7.0, 9.5)]) for z in (.45, .65, .85)] +
          [(z, [(-9.5, -8.85), (-7.55, -6.45), (-5.15, -4.05), (-2.75, -1.65),
                (-.35, 1.3), (3.7, 6.0), (7.0, 9.5)]) for z in (1.25, 1.55, 1.85, 2.15)])
    # +Y side (garage end): one window at x -1.0.
    lines((0, 9.5, 0), (0, 1),
          [(z, [(-5, 5)]) for z in (.45, .65, .85)] +
          [(z, [(-5, -1.65), (-.35, 5)]) for z in (1.25, 1.55, 1.85, 2.15)])
    # -Y side: two windows at x -2.5 and 2.0.
    lines((0, -9.5, 0), (0, -1),
          [(z, [(-5, 5)]) for z in (.45, .65, .85)] +
          [(z, [(-5, -3.15), (-1.85, 1.35), (2.65, 5)]) for z in (1.25, 1.55, 1.85, 2.15)])

    # Gables at y +-9.5, apex x 0, z 4.6, with siding lines up the slopes.
    for s in (-1, 1):
        m.sheet([(-5, s * 9.5, 2.6), (5, s * 9.5, 2.6), (0, s * 9.5, 4.6)], .12, 'siding')
        for z in (2.95, 3.25, 3.55, 3.85, 4.15, 4.35):
            xl = -5 + 2.5 * (z - 2.6) + .12
            xr = 5 - 2.5 * (z - 2.6) - .12
            if xr - xl > .3:
                m.panes((0, s * 9.56, 0), (0, s), [(xl, xr, z, z + .05, .035)], 'siding')

    # Shingle roof, ridge along Y at x 0, z 4.6, eaves x +-5.45, y +-10.
    m.sheet([(5.45, -10, 2.58), (5.45, 10, 2.58), (0, 10, 4.6), (0, -10, 4.6)], .12, 'shingle')
    m.sheet([(-5.45, -10, 2.58), (-5.45, 10, 2.58), (0, 10, 4.6), (0, -10, 4.6)], .12, 'shingle')
    for sx in (5.45, -5.45):
        box(sx, 0, 2.54, .07, 20.0, .18, 'white')          # fascia
    box(0, 0, 4.63, .22, 20.0, .06, 'shingle')             # ridge cap
    for s in (-1, 1):                                      # rake boards
        m.sheet([(0, s * 10.02, 4.62), (5.45, s * 10.02, 2.60), (5.45, s * 10.02, 2.44),
                 (0, s * 10.02, 4.46)], .05, 'white')
        m.sheet([(0, s * 10.02, 4.62), (-5.45, s * 10.02, 2.60), (-5.45, s * 10.02, 2.44),
                 (0, s * 10.02, 4.46)], .05, 'white')

    # Wide low brick chimney just behind the ridge, at y -1.
    box(-1.15, -1.0, 3.4, .6, 1.2, 2.8, 'brick')          # z 2.0..4.8
    box(-1.15, -1.0, 4.84, .72, 1.32, .08, 'concrete')    # cap, top 4.88

    # Front (+X): garage door, front door with porch, big window, two normal windows.
    box(5.01, 6.6, 1.195, .02, 4.92, 2.17, 'trim')          # garage door backing
    for i in range(4):
        box(5.035, 6.6, .12 + i * .5375 + .26875, .05, 4.8, .4875, 'white')
    for s in (-1, 1):
        box(5.05, 6.6 + s * 2.51, 1.195, .06, .12, 2.25, 'white')
    box(5.05, 6.6, 2.35, .06, 5.14, .12, 'white')
    box(5.075, 6.6, .45, .04, .30, .06, 'trim')
    for y in (4.9, 5.9, 6.9, 7.9):                          # top-panel windows
        m.panes((5.0, 0, 0), (1, 0), [(y - .27, y + .27, 1.86, 2.14, .07)], 'trim')
        m.panes((5.0, 0, 0), (1, 0), [(y - .23, y + .23, 1.89, 2.11, .085)], 'glass')

    door((5, 0, 0), (1, 0), 1.6)
    box(5.55, 1.6, 2.50, 1.10, 1.9, .10, 'white')           # porch slab
    for sy in (-.78, .78):                                  # two thin posts
        box(6.05, 1.6 + sy, 1.25, .11, .11, 2.50, 'white')  # feet on the step/ground, z 0..2.50
    box(5.55, 1.6, .07, 1.10, 1.9, .14, 'concrete')        # step, wall x 5.0 to under the posts x 6.10

    window((5, 0, 0), (1, 0), -2.0, 2.8, 1.02, 2.42, parts=3)   # 2.8 x 1.4
    window((5, 0, 0), (1, 0), -5.4, 1.3, 1.02, 2.42)
    window((5, 0, 0), (1, 0), -7.9, 1.3, 1.02, 2.42)

    # Sides: one window at the garage end (+Y), two at the other (-Y).
    window((0, 9.5, 0), (0, 1), -1.0, 1.3, 1.02, 2.42)
    window((0, -9.5, 0), (0, -1), -2.5, 1.3, 1.02, 2.42)
    window((0, -9.5, 0), (0, -1), 2.0, 1.3, 1.02, 2.42)

    # Back (-X): sliding glass door, four windows, plain door into the garage.
    sliding((-5, 0, 0), (-1, 0), 2.5)
    for yy in (-1.0, -3.4, -5.8, -8.2):
        window((-5, 0, 0), (-1, 0), yy, 1.3, 1.02, 2.42)
    plain_door((-5, 0, 0), (-1, 0), 6.5)
