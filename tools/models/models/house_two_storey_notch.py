"""Two-storey house, 17 x 21 x 8.4, front to +X. One front corner missing:
x > 5.1 and y < 0 is empty. Back block x -8.15..5.1, y +-10.15; forward
wing x 5.1..8.15, y 0..10.15 with a double garage door below and two
windows above under its own gable to the street. Main roof ridge along
Y at x -1.5, z 8.3. From house_l_back and house_two_storey_square."""


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # Window: dark back, glass, white frame/mullions, concrete sill.
    def window(at, face, c, w, z0, z1, shutters=False):
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .02)], 'trim')
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'glass')
        bars = [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                (u0 - .05, u1 + .05, z0 - .05, z0 + .05, .11),
                (u0 - .05, u0 + .05, z0, z1, .11),
                (u1 - .05, u1 + .05, z0, z1, .11),
                (c - .055, c + .055, z0, z1, .11)]
        m.panes(at, face, bars, 'white')
        m.panes(at, face, [(u0 - .14, u1 + .14, z0 - .14, z0, .15)], 'concrete')
        if shutters:
            m.panes(at, face, [(u0 - .34, u0 - .07, z0, z1, .09),
                               (u1 + .07, u1 + .34, z0, z1, .09)], 'trim')

    # Door: white leaf, glass up top, white frame, knob.
    def door(at, face, c, w=1.05, z0=.4, z1=2.55):
        nx, ny = face
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'white')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .72, z1 - .08, .08)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                           (u0 - .05, u0 + .05, z0, z1, .11),
                           (u1 - .05, u1 + .05, z0, z1, .11)], 'white')
        kx, ky = (at[0] + nx * .14, c - .32) if nx else (c - .32, at[1] + ny * .14)
        box(kx, ky, z0 + .95, .07, .07, .07, 'trim')

    # Sliding glass door at the back.
    def sliding(at, face, c, w=2.4, z0=.4, z1=2.42):
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .02)], 'trim')
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                           (u0 - .05, u1 + .05, z0 - .05, z0 + .05, .11),
                           (u0 - .05, u0 + .05, z0, z1, .11),
                           (u1 - .05, u1 + .05, z0, z1, .11),
                           (c - .055, c + .055, z0, z1, .11)], 'white')
        m.panes(at, face, [(u0 - .14, u1 + .14, z0 - .14, z0, .15)], 'concrete')

    # Double garage door: white, four panel rows, glass row on top.
    def garage(at, face, c, w=4.8, z0=.4, z1=2.6):
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'white')
        for z in (1.0, 1.6, 2.2):
            m.panes(at, face, [(u0, u1, z - .02, z + .02, .08)], 'trim')
        for k in range(4):                                # four top lights
            a = u0 + .18 + k * (w - .36) / 4
            m.panes(at, face, [(a, a + (w - .36) / 4 - .18, 2.28, 2.54, .08)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                           (u0 - .05, u0 + .05, z0, z1, .11),
                           (u1 - .05, u1 + .05, z0, z1, .11)], 'white')
        kx, ky = (at[0] + face[0] * .14, c) if face[0] else (c, at[1] + face[1] * .14)
        box(kx, ky, 1.35, .07, .18, .06, 'trim')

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

    def lines(at, face, lo, hi, low, upper):
        for z in (.65, .95):
            m.panes(at, face, [(a, b, z, z + .05, .035) for a, b in split(lo, hi, low)], 'concrete')
        for z in (2.85, 3.20, 5.10, 5.45):
            m.panes(at, face, [(a, b, z, z + .05, .035) for a, b in split(lo, hi, upper)], 'concrete')

    def wins(centres, w=1.3):
        return [(c - w / 2, c + w / 2) for c in centres]

    def door_op(c, w=1.05):
        return [(c - w / 2, c + w / 2)]

    # ---- foundations and walls: z .4..5.9, siding.
    box(-1.525, 0, .20, 13.25, 20.3, .40, 'concrete')      # back block
    box(6.625, 5.075, .20, 3.05, 10.15, .40, 'concrete')   # forward wing
    box(-1.525, 0, 3.15, 13.25, 20.3, 5.50, 'siding')
    box(6.625, 5.075, 3.15, 3.05, 10.15, 5.50, 'siding')
    # Brick lower storey on both front faces, up to z 2.75.
    box(5.10, -5.075, 1.575, .03, 10.15, 2.35, 'brick')
    box(8.15, 5.075, 1.575, .03, 10.15, 2.35, 'brick')

    # White corner boards on every exposed corner, both faces.
    def corner(at, face, u):
        m.panes(at, face, [(u - .12, u + .12, .40, 5.90, .055)], 'white')

    corner((-8.15, 0, 0), (-1, 0), -10.15); corner((0, -10.15, 0), (0, -1), -8.15)
    corner((-8.15, 0, 0), (-1, 0), 10.15); corner((0, 10.15, 0), (0, 1), -8.15)
    corner((5.1, 0, 0), (1, 0), -10.15); corner((0, -10.15, 0), (0, -1), 5.1)
    corner((5.1, 0, 0), (1, 0), 0.0); corner((0, 0, 0), (0, -1), 5.1)
    corner((8.15, 0, 0), (1, 0), 0.0); corner((0, 0, 0), (0, -1), 8.15)
    corner((8.15, 0, 0), (1, 0), 10.15); corner((0, 10.15, 0), (0, 1), 8.15)

    # Frieze under the eaves on every exposed face.
    m.panes((5.1, 0, 0), (1, 0), [(-10.15, 0.0, 5.78, 5.90, .03)], 'white')
    m.panes((8.15, 0, 0), (1, 0), [(0.0, 10.15, 5.78, 5.90, .03)], 'white')
    m.panes((-8.15, 0, 0), (-1, 0), [(-10.15, 10.15, 5.78, 5.90, .03)], 'white')
    m.panes((0, 10.15, 0), (0, 1), [(-8.15, 8.15, 5.78, 5.90, .03)], 'white')
    m.panes((0, -10.15, 0), (0, -1), [(-8.15, 5.1, 5.78, 5.90, .03)], 'white')
    m.panes((0, 0, 0), (0, -1), [(5.1, 8.15, 5.78, 5.90, .03)], 'white')

    # Clapboard lines, split round doors/garage (low) and windows (upper).
    lines((5.1, 0, 0), (1, 0), -10.15, 0.0,
          wins((-9.0, -1.2)) + door_op(-5.07), wins((-9.0, -5.07, -1.2)))
    lines((8.15, 0, 0), (1, 0), 0.0, 10.15,
          [(5.1 - 2.4, 5.1 + 2.4)], wins((2.6, 7.6)))
    lines((-8.15, 0, 0), (-1, 0), -10.15, 10.15,
          wins((-8.8, -0.5, 4.5)) + door_op(8.8), wins((-8.8, -4.5, -0.5, 4.5, 8.8)))
    lines((0, 10.15, 0), (0, 1), -8.15, 8.15,
          wins((-6.5, -2.5, 1.5, 6.6)), wins((-6.5, -2.5, 1.5, 6.6)))
    lines((0, -10.15, 0), (0, -1), -8.15, 5.1,
          wins((-6.5, -2.5, 1.5)), wins((-6.5, -2.5, 1.5, 4.2)))
    lines((0, 0, 0), (0, -1), 5.1, 8.15,
          wins((6.6,)), wins((6.6,)))

    # ---- main roof: ridge along Y at x -1.5, z 8.3, eaves z 5.9.
    # Front slope runs the full width and meets the wing roof in a
    # valley; the wing ridge tip stops just under this slope.
    m.sheet([(5.45, -10.5, 5.9), (5.45, 10.5, 5.9), (-1.5, 10.5, 8.3), (-1.5, -10.5, 8.3)], .12, 'shingle')
    m.sheet([(-8.5, -10.5, 5.9), (-8.5, 10.5, 5.9), (-1.5, 10.5, 8.3), (-1.5, -10.5, 8.3)], .12, 'shingle')
    for s in (-1, 1):                                    # gable walls, y +-10.15
        m.sheet([(-8.15, s * 10.15, 5.9), (5.1, s * 10.15, 5.9), (-1.5, s * 10.15, 8.3)], .12, 'siding')
        for z in (6.35, 6.75, 7.15, 7.55):
            xl = -8.15 + (z - 5.9) * (6.65 / 2.4) + .12
            xr = 5.1 - (z - 5.9) * (6.65 / 2.4) - .12
            if xr - xl > .3:
                m.panes((0, s * 10.21, 0), (0, s), [(xl, xr, z, z + .05, .035)], 'concrete')
    box(-1.5, 0, 8.34, .28, 21.0, .08, 'shingle')          # ridge cap
    box(5.47, -5.25, 5.84, .08, 10.5, .12, 'white')        # front eaves board
    box(-8.52, 0, 5.84, .08, 21.0, .12, 'white')           # back eaves board
    # Rake boards along the gable roof edges.
    for s in (-1, 1):
        m.sheet([(-1.5, s * 10.52, 8.32), (5.45, s * 10.52, 5.92), (5.45, s * 10.52, 5.76), (-1.5, s * 10.52, 8.16)], .05, 'white')
        m.sheet([(-1.5, s * 10.52, 8.32), (-8.5, s * 10.52, 5.92), (-8.5, s * 10.52, 5.76), (-1.5, s * 10.52, 8.16)], .05, 'white')

    # ---- forward wing roof: gable to the street, ridge along X at
    # y 5.075, z 7.7. Eaves end at the main roof eave line x 5.45;
    # only the ridge runs further back (to x 0.2, inside the main slope).
    m.sheet([(8.5, -0.4, 5.9), (5.45, -0.4, 5.9), (0.2, 5.075, 7.7), (8.5, 5.075, 7.7)], .12, 'shingle')
    m.sheet([(8.5, 10.5, 5.9), (5.45, 10.5, 5.9), (0.2, 5.075, 7.7), (8.5, 5.075, 7.7)], .12, 'shingle')
    m.sheet([(8.15, 0.0, 5.9), (8.15, 10.15, 5.9), (8.15, 5.075, 7.7)], .12, 'siding')   # front gable
    for z in (6.35, 6.65, 6.95):
        yl = 0.0 + (z - 5.9) * (5.075 / 1.8) + .12
        yr = 10.15 - (z - 5.9) * (5.075 / 1.8) - .12
        if yr - yl > .3:
            m.panes((8.21, 0, 0), (1, 0), [(yl, yr, z, z + .05, .035)], 'concrete')
    box(4.35, 5.075, 7.74, 8.3, .22, .08, 'shingle')       # ridge cap
    box(6.48, -0.42, 5.84, 3.1, .08, .12, 'white')         # side eaves boards
    box(6.48, 10.52, 5.84, 3.1, .08, .12, 'white')
    m.sheet([(8.52, 5.075, 7.72), (8.52, -0.42, 5.92), (8.52, -0.42, 5.76), (8.52, 5.075, 7.56)], .05, 'white')
    m.sheet([(8.52, 5.075, 7.72), (8.52, 10.52, 5.92), (8.52, 10.52, 5.76), (8.52, 5.075, 7.56)], .05, 'white')

    # Brick chimney on the back slope of the main roof.
    box(-4.0, -4.0, 7.5, .65, .65, 1.7, 'brick')
    box(-4.0, -4.0, 8.38, .77, .77, .08, 'concrete')

    # ---- recessed front (+X at 5.1): entrance, two steps, porch roof.
    door((5.1, 0, 0), (1, 0), -5.07)
    box(5.36, -5.07, .14, .5, 1.7, .28, 'concrete')        # landing
    box(5.72, -5.07, .07, .24, 1.35, .14, 'concrete')      # second step
    for yy in (-5.55, -4.59):                             # porch posts
        box(5.55, yy, 1.62, .14, .14, 2.44, 'white')
    m.sheet([(5.1, -5.85, 2.9), (5.85, -5.85, 2.9), (5.85, -4.29, 2.9), (5.1, -4.29, 2.9)], .08, 'shingle')
    box(5.47, -5.55, .14, .07, .07, .07, 'trim')           # door lamp
    for yy in (-9.0, -1.2):
        window((5.1, 0, 0), (1, 0), yy, 1.3, 1.15, 2.55, shutters=True)
    for yy in (-9.0, -5.07, -1.2):
        window((5.1, 0, 0), (1, 0), yy, 1.3, 3.55, 4.95, shutters=True)

    # ---- forward wing front (+X at 8.15): garage door, two windows above.
    garage((8.15, 0, 0), (1, 0), 5.1)
    for yy in (2.6, 7.6):
        window((8.15, 0, 0), (1, 0), yy, 1.3, 3.55, 4.95)
    window((8.15, 0, 0), (1, 0), 5.1, 1.0, 6.25, 6.90)      # gable attic window

    # ---- +Y side: four windows per storey, x -6.5..6.6.
    for xx in (-6.5, -2.5, 1.5, 6.6):
        window((0, 10.15, 0), (0, 1), xx, 1.3, 1.15, 2.55)
        window((0, 10.15, 0), (0, 1), xx, 1.3, 3.55, 4.95)

    # ---- -Y side: three windows per storey, plus a fourth upstairs.
    for xx in (-6.5, -2.5, 1.5):
        window((0, -10.15, 0), (0, -1), xx, 1.3, 1.15, 2.55)
        window((0, -10.15, 0), (0, -1), xx, 1.3, 3.55, 4.95)
    window((0, -10.15, 0), (0, -1), 4.2, 1.3, 3.55, 4.95)

    # ---- back (-X): sliding door, door, windows.
    sliding((-8.15, 0, 0), (-1, 0), -4.5)
    for yy in (-8.8, -0.5, 4.5):
        window((-8.15, 0, 0), (-1, 0), yy, 1.3, 1.15, 2.55)
    door((-8.15, 0, 0), (-1, 0), 8.8)
    box(-8.38, 8.8, .14, .44, 1.5, .28, 'concrete')
    for yy in (-8.8, -4.5, -0.5, 4.5, 8.8):
        window((-8.15, 0, 0), (-1, 0), yy, 1.3, 3.55, 4.95)

    # ---- notch face of the wing (y = 0, x 5.1..8.15): one window per storey.
    window((0, 0, 0), (0, -1), 6.6, 1.3, 1.15, 2.55)
    window((0, 0, 0), (0, -1), 6.6, 1.3, 3.55, 4.95)
