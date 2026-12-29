"""One-storey row of four homes, 20.5 x 28 x 5.6 including the roof overhang.
Walls x -9.9..9.9, y -13.65..13.65, z .4..3.0. Low roof, ridge along Y
at x = 0, z 5.5, eaves z 3.0, overhang .35, gables at the sides. Four
equal fronts 6.8 wide side by side, front brick to z 1.2, siding above."""


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # Window in panes: dark back, glass, white frame and mullions, concrete sill.
    def window(at, face, c, w, z0=1.25, z1=2.45, parts=2):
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

    # White door, one glass pane up top, white frame, dark backing so the
    # leaf reads against the white wall.
    def door(at, face, c, w=1.0, z0=.4, z1=2.35):
        nx, ny = face
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0 - .04, u1 + .04, z0 - .02, z1 + .02, .02)], 'trim')
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'white')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .75, z1 - .08, .08)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                           (u0 - .05, u0 + .05, z0, z1, .11),
                           (u1 - .05, u1 + .05, z0, z1, .11)], 'white')
        kx, ky = (at[0] + nx * .14, c - .32) if nx else (c - .32, at[1] + ny * .14)
        box(kx, ky, z0 + .95, .07, .07, .07, 'trim')

    centres = (-10.25, -3.4, 3.4, 10.25)          # four fronts, 6.8 wide
    bounds = (-13.65, -6.85, 0.0, 6.85, 13.65)

    # Concrete foot and siding walls, then the brick lower band of the front.
    box(0, 0, .2, 19.8, 27.3, .4, 'concrete')      # foot, z 0..0.4
    box(0, 0, 1.7, 19.8, 27.3, 2.6, 'siding')      # walls, z .4..3.0
    box(9.92, 0, .8, .04, 27.3, .8, 'brick')   # front brick band, z .4..1.2, doors sit proud of it

    # White corner boards on all four corners, on both faces.
    for cx, cy in ((-9.9, -13.65), (-9.9, 13.65), (9.9, -13.65), (9.9, 13.65)):
        m.panes((cx, 0, 0), (1, 0) if cx > 0 else (-1, 0),
                [(cy - .12, cy + .12, .4, 3.0, .055)], 'white')
        m.panes((0, cy, 0), (0, 1) if cy > 0 else (0, -1),
                [(cx - .12, cx + .12, .4, 3.0, .055)], 'white')

    # Frieze under the eaves.
    m.panes((9.9, 0, 0), (1, 0), [(-13.65, 13.65, 2.88, 3.0, .03)], 'white')
    m.panes((-9.9, 0, 0), (-1, 0), [(-13.65, 13.65, 2.88, 3.0, .03)], 'white')
    for cy in (-13.65, 13.65):
        m.panes((0, cy, 0), (0, 1) if cy > 0 else (0, -1),
                [(-9.9, 9.9, 2.88, 3.0, .03)], 'white')

    # Thin white boards between the homes, front and back.
    for b in bounds[1:-1]:
        m.panes((9.9, 0, 0), (1, 0), [(b - .06, b + .06, .4, 3.0, .06)], 'white')
        m.panes((-9.9, 0, 0), (-1, 0), [(b - .06, b + .06, .4, 3.0, .06)], 'white')

    # Clapboard shadow lines in 'concrete', split round the openings.
    def lines(at, face, rows):
        for z, segs in rows:
            m.panes(at, face, [(a, b, z, z + .05, .035) for a, b in segs], 'concrete')

    front_segs = []
    for lo, hi, c in zip(bounds[:-1], bounds[1:], centres):
        front_segs += [(lo, c - 2.05), (c - .95, c + .55), (c + 2.25, hi)]
    lines((9.9, 0, 0), (1, 0), [(z, front_segs) for z in (1.45, 1.75, 2.05)])
    lines((-9.9, 0, 0), (-1, 0), [(z, front_segs) for z in (1.45, 1.75, 2.05)])
    side_segs = [(-9.9, -6.65), (-5.35, -.75), (.75, 5.35), (6.65, 9.9)]
    for cy, face in ((-13.65, (0, -1)), (13.65, (0, 1))):
        lines((0, cy, 0), face, [(z, side_segs) for z in (.6, .85, 1.1, 1.45, 1.75, 2.05)])

    # Gables at y +-13.65, apex x 0, z 5.5, with siding lines up the slopes.
    for s in (-1, 1):
        m.sheet([(-9.9, s * 13.65, 3.0), (9.9, s * 13.65, 3.0), (0, s * 13.65, 5.5)], .12, 'siding')
        for z in (3.2, 3.4, 4.45, 4.75):
            half = 9.9 * (5.5 - z) / 2.5 - .15
            m.panes((0, s * 13.71, 0), (0, s), [(-half, half, z, z + .05, .035)], 'concrete')

    # Shingle roof, ridge along Y at x 0, z 5.5, eaves x +-10.25, y +-14.0.
    m.sheet([(10.25, -14, 2.98), (10.25, 14, 2.98), (0, 14, 5.5), (0, -14, 5.5)], .12, 'shingle')
    m.sheet([(-10.25, -14, 2.98), (-10.25, 14, 2.98), (0, 14, 5.5), (0, -14, 5.5)], .12, 'shingle')
    for sx in (10.25, -10.25):
        box(sx, 0, 2.94, .07, 28.0, .18, 'white')          # fascia
    box(0, 0, 5.53, .22, 28.0, .06, 'shingle')             # ridge cap, top 5.56
    for s in (-1, 1):                                      # rake boards
        m.sheet([(0, s * 14.02, 5.52), (10.25, s * 14.02, 3.0), (10.25, s * 14.02, 2.84),
                 (0, s * 14.02, 5.36)], .05, 'white')
        m.sheet([(0, s * 14.02, 5.52), (-10.25, s * 14.02, 3.0), (-10.25, s * 14.02, 2.84),
                 (0, s * 14.02, 5.36)], .05, 'white')

    # Front (+X): one door, one double window and one wall lamp per home.
    for c in centres:
        dc = c - 1.5
        door((9.9, 0, 0), (1, 0), dc)
        window((9.9, 0, 0), (1, 0), c + 1.4, 1.6)          # double window beside the door
        box(10.15, dc, 2.55, .7, 1.9, .1, 'shingle')       # small flat hood
        box(10.49, dc, 2.53, .04, 1.9, .14, 'white')       # hood front lip
        box(10.2, dc, .11, .6, 1.4, .22, 'concrete')       # one step
        box(10.02, c + 2.85, 2.35, .12, .22, .34, 'trim')  # wall lamp
        box(10.09, c + 2.85, 2.35, .03, .14, .18, 'white') # lamp face

    # Sides: three windows a side, plus a small window in each gable.
    for cy, face in ((-13.65, (0, -1)), (13.65, (0, 1))):
        for x in (-6.0, 0.0, 6.0):
            window((0, cy, 0), face, x, 1.4)
        window((0, cy, 0), face, 0.0, .9, z0=3.55, z1=4.25)

    # Back (-X): one door with a concrete patio and one window per home.
    for c in centres:
        dc = c - 1.5
        door((-9.9, 0, 0), (-1, 0), dc)
        window((-9.9, 0, 0), (-1, 0), c + 1.4, 1.6)
        box(-10.35, dc, .04, .9, 2.4, .08, 'concrete')     # patio
