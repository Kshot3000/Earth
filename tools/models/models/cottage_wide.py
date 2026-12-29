"""Small one-storey cottage, 8.5 x 13 x 5, front to +X.
Walls x -3.9..3.9, y -6.15..6.15, z .4..3.0, ridge along Y at z 4.7.
Based on ranch_wide, garage left out."""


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
    def door(at, face, c, w=1.0, z0=.40, z1=2.35):
        nx, ny = face
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'white')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .75, z1 - .08, .08)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                           (u0 - .05, u0 + .05, z0, z1, .11),
                           (u1 - .05, u1 + .05, z0, z1, .11)], 'white')
        kx, ky = (at[0] + nx * .14, c - .32) if nx else (c - .32, at[1] + ny * .14)
        box(kx, ky, z0 + .95, .07, .07, .07, 'trim')

    # Concrete foot .4 high and siding walls, z .4..3.0.
    box(0, 0, .20, 7.8, 12.3, .40, 'concrete')          # foot, z 0..0.40
    box(0, 0, 1.70, 7.8, 12.3, 2.60, 'siding')          # walls, z .4..3.0

    # White corner boards on all four corners, on both faces.
    for cx, cy in ((-3.9, -6.15), (-3.9, 6.15), (3.9, -6.15), (3.9, 6.15)):
        m.panes((cx, 0, 0), (1, 0) if cx > 0 else (-1, 0),
                [(cy - .12, cy + .12, .40, 3.00, .055)], 'white')
        m.panes((0, cy, 0), (0, 1) if cy > 0 else (0, -1),
                [(cx - .12, cx + .12, .40, 3.00, .055)], 'white')

    # Frieze under the eaves.
    m.panes((3.9, 0, 0), (1, 0), [(-6.15, 6.15, 2.88, 3.00, .03)], 'white')
    m.panes((-3.9, 0, 0), (-1, 0), [(-6.15, 6.15, 2.88, 3.00, .03)], 'white')
    for cy in (-6.15, 6.15):
        m.panes((0, cy, 0), (0, 1) if cy > 0 else (0, -1),
                [(-3.9, 3.9, 2.88, 3.00, .03)], 'white')

    # Clapboard shadow lines, split round the openings.
    def lines(at, face, rows):
        for z, segs in rows:
            m.panes(at, face, [(a, b, z, z + .05, .035) for a, b in segs], 'siding')
    # Front: door -1.5..-0.5, windows at 3.2 (2.55..3.85) and -4 (-4.65..-3.35).
    front_segs = [(-6.15, -4.65), (-3.35, -1.5), (-0.5, 2.55), (3.85, 6.15)]
    lines((3.9, 0, 0), (1, 0),
          [(z, front_segs) for z in (.55, .75, .95)] +
          [(z, front_segs) for z in (1.25, 1.55, 1.85, 2.15)])
    # Back: door -0.5..0.5, windows at +-2.6 and +-4.8.
    back_segs = [(-6.15, -5.45), (-4.15, -3.25), (-1.95, -0.5),
                 (0.5, 1.95), (3.25, 4.15), (5.45, 6.15)]
    lines((-3.9, 0, 0), (-1, 0),
          [(z, back_segs) for z in (.55, .75, .95)] +
          [(z, back_segs) for z in (1.25, 1.55, 1.85, 2.15)])
    # Sides: windows at x -2.3 (-2.95..-1.65) and 2.3 (1.65..2.95).
    side_segs = [(-3.9, -2.95), (-1.65, 1.65), (2.95, 3.9)]
    for cy in (-6.15, 6.15):
        lines((0, cy, 0), (0, 1) if cy > 0 else (0, -1),
              [(z, side_segs) for z in (.55, .75, .95)] +
              [(z, side_segs) for z in (1.25, 1.55, 1.85, 2.15)])

    # Gables at y +-6.15, apex x 0, z 4.7, with siding lines up the slopes.
    for s in (-1, 1):
        m.sheet([(-3.9, s * 6.15, 3.0), (3.9, s * 6.15, 3.0), (0, s * 6.15, 4.7)], .12, 'siding')
        for z in (3.3, 3.6, 3.9, 4.2, 4.45):
            xl = -3.9 + 2.294 * (z - 3.0) + .12
            xr = -xl
            if xr - xl > .3:
                m.panes((0, s * 6.21, 0), (0, s), [(xl, xr, z, z + .05, .035)], 'concrete')

    # Shingle roof, ridge along Y at x 0, z 4.7, eaves x +-4.25, y +-6.5.
    m.sheet([(4.25, -6.5, 2.98), (4.25, 6.5, 2.98), (0, 6.5, 4.7), (0, -6.5, 4.7)], .12, 'shingle')
    m.sheet([(-4.25, -6.5, 2.98), (-4.25, 6.5, 2.98), (0, 6.5, 4.7), (0, -6.5, 4.7)], .12, 'shingle')
    for sx in (4.25, -4.25):
        box(sx, 0, 2.94, .07, 13.0, .18, 'white')          # fascia
    box(0, 0, 4.73, .22, 13.0, .06, 'shingle')             # ridge cap
    for s in (-1, 1):                                      # rake boards
        m.sheet([(0, s * 6.52, 4.72), (4.25, s * 6.52, 3.00), (4.25, s * 6.52, 2.84),
                 (0, s * 6.52, 4.56)], .05, 'white')
        m.sheet([(0, s * 6.52, 4.72), (-4.25, s * 6.52, 3.00), (-4.25, s * 6.52, 2.84),
                 (0, s * 6.52, 4.56)], .05, 'white')

    # Brick chimney on the -X slope, cap top at z 5.0.
    box(-2.0, -2.0, 3.71, .6, .9, 2.42, 'brick')          # z 2.5..4.92
    box(-2.0, -2.0, 4.96, .72, 1.02, .08, 'concrete')    # cap, top 5.00

    # Front (+X): door at y -1 under a flat hood, two windows.
    door((3.9, 0, 0), (1, 0), -1)
    box(4.12, -1, 2.52, .55, 1.9, .10, 'shingle')         # flat hood, dark top
    for sy in (-.78, .78):                                # two thin posts
        box(4.34, -1 + sy, 1.42, .11, .11, 2.04, 'white')
    box(4.05, -1, .27, .30, 1.7, .14, 'concrete')         # landing step
    box(4.28, -1, .12, .30, 1.5, .24, 'concrete')         # front step
    window((3.9, 0, 0), (1, 0), 3.2, 1.3, 1.02, 2.42)
    window((3.9, 0, 0), (1, 0), -4, 1.3, 1.02, 2.42)

    # Sides: two windows each.
    for cy in (-6.15, 6.15):
        for xx in (-2.3, 2.3):
            window((0, cy, 0), (0, 1) if cy > 0 else (0, -1), xx, 1.3, 1.02, 2.42)

    # Back (-X): door in the middle, four windows.
    door((-3.9, 0, 0), (-1, 0), 0)
    box(-4.15, 0, .12, .30, 1.5, .24, 'concrete')         # back step
    for yy in (-4.8, -2.6, 2.6, 4.8):
        window((-3.9, 0, 0), (-1, 0), yy, 1.3, 1.02, 2.42)
