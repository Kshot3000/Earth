"""Very small one-storey cottage, 8 x 8.5 x 4.8, front to +X.
Walls x -3.65..3.65, y -3.9..3.9, z .4..3.0, ridge along Y at z 4.6.
Based on cottage_wide, chimney and hood left out."""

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
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .75, z1 - .08, .06)], 'trim')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .75, z1 - .08, .08)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                           (u0 - .05, u0 + .05, z0, z1, .11),
                           (u1 - .05, u1 + .05, z0, z1, .11)], 'white')
        kx, ky = (at[0] + nx * .08, c - .32) if nx else (c - .32, at[1] + ny * .08)
        box(kx, ky, z0 + .95, .07, .07, .07, 'trim')

    # Concrete foot .4 high and siding walls, z .4..3.0.
    box(0, 0, .20, 7.3, 7.8, .40, 'concrete')          # foot, z 0..0.40
    box(0, 0, 1.70, 7.3, 7.8, 2.60, 'siding')          # walls, z .4..3.0

    # White corner boards on all four corners, on both faces.
    for cx, cy in ((-3.65, -3.9), (-3.65, 3.9), (3.65, -3.9), (3.65, 3.9)):
        m.panes((cx, 0, 0), (1, 0) if cx > 0 else (-1, 0),
                [(cy - .12, cy + .12, .40, 3.00, .055)], 'white')
        m.panes((0, cy, 0), (0, 1) if cy > 0 else (0, -1),
                [(cx - .12, cx + .12, .40, 3.00, .055)], 'white')

    # Frieze under the eaves.
    m.panes((3.65, 0, 0), (1, 0), [(-3.9, 3.9, 2.88, 3.00, .03)], 'white')
    m.panes((-3.65, 0, 0), (-1, 0), [(-3.9, 3.9, 2.88, 3.00, .03)], 'white')
    for cy in (-3.9, 3.9):
        m.panes((0, cy, 0), (0, 1) if cy > 0 else (0, -1),
                [(-3.65, 3.65, 2.88, 3.00, .03)], 'white')

    # Clapboard shadow lines, split round the openings.
    # Low rows (below the sills) only split round the doors.
    # Front: door -1.4..-0.4, windows -3.25..-2.35 and 1.25..2.55.
    def lines(at, face, low_segs, high_segs):
        for z in (.55, .75, .95):
            m.panes(at, face, [(a, b, z, z + .05, .035) for a, b in low_segs], 'concrete')
        for z in (1.25, 1.55, 1.85, 2.15):
            m.panes(at, face, [(a, b, z, z + .05, .035) for a, b in high_segs], 'concrete')
    lines((3.65, 0, 0), (1, 0),
          [(-3.9, -1.4), (-0.4, 3.9)],
          [(-3.9, -3.25), (-2.35, -1.4), (-0.4, 1.25), (2.55, 3.9)])
    # Back: door -0.5..0.5, windows -3.0..-1.8 and 1.8..3.0.
    lines((-3.65, 0, 0), (-1, 0),
          [(-3.9, -0.5), (0.5, 3.9)],
          [(-3.9, -3.0), (-1.8, -0.5), (0.5, 1.8), (3.0, 3.9)])
    # Sides: windows -2.8..-1.6 and 1.6..2.8.
    for cy in (-3.9, 3.9):
        lines((0, cy, 0), (0, 1) if cy > 0 else (0, -1),
              [(-3.65, 3.65)],
              [(-3.65, -2.8), (-1.6, 1.6), (2.8, 3.65)])

    # Gables at y +-3.9, apex x 0, z 4.6, with concrete lines up the slopes.
    for s in (-1, 1):
        m.sheet([(-3.65, s * 3.9, 3.0), (3.65, s * 3.9, 3.0), (0, s * 3.9, 4.6)], .12, 'siding')
        for z in (3.3, 3.6, 3.9, 4.2, 4.45):
            xl = -3.65 + 2.28125 * (z - 3.0) + .12
            xr = -xl
            if xr - xl > .3:
                m.panes((0, s * 3.96, 0), (0, s), [(xl, xr, z, z + .05, .035)], 'concrete')

    # Shingle roof, ridge along Y at x 0, z 4.6, eaves x +-4.0, y +-4.25.
    m.sheet([(4.0, -4.25, 2.95), (4.0, 4.25, 2.95), (0, 4.25, 4.6), (0, -4.25, 4.6)], .12, 'shingle')
    m.sheet([(-4.0, -4.25, 2.95), (-4.0, 4.25, 2.95), (0, 4.25, 4.6), (0, -4.25, 4.6)], .12, 'shingle')
    for sx in (4.0, -4.0):
        box(sx, 0, 2.91, .07, 8.5, .18, 'white')          # fascia
    box(0, 0, 4.63, .22, 8.5, .06, 'shingle')             # ridge cap
    for s in (-1, 1):                                      # rake boards
        m.sheet([(0, s * 4.27, 4.62), (4.0, s * 4.27, 3.00), (4.0, s * 4.27, 2.84),
                 (0, s * 4.27, 4.44)], .05, 'white')
        m.sheet([(0, s * 4.27, 4.62), (-4.0, s * 4.27, 3.00), (-4.0, s * 4.27, 2.84),
                 (0, s * 4.27, 4.44)], .05, 'white')

    # Front (+X): door at y -0.9 with one step, window at 1.9, small window at -2.8.
    door((3.65, 0, 0), (1, 0), -0.9)
    box(3.95, -0.9, .18, .30, 1.5, .36, 'concrete')       # one step
    window((3.65, 0, 0), (1, 0), 1.9, 1.3, 1.02, 2.42)
    window((3.65, 0, 0), (1, 0), -2.8, .9, 1.02, 2.42)

    # Sides: two windows each.
    for cy in (-3.9, 3.9):
        for xx in (-2.2, 2.2):
            window((0, cy, 0), (0, 1) if cy > 0 else (0, -1), xx, 1.2, 1.02, 2.42)

    # Back (-X): door in the middle with one step, two windows.
    door((-3.65, 0, 0), (-1, 0), 0)
    box(-3.95, 0, .18, .30, 1.5, .36, 'concrete')         # back step
    for yy in (-2.4, 2.4):
        window((-3.65, 0, 0), (-1, 0), yy, 1.2, 1.02, 2.42)
