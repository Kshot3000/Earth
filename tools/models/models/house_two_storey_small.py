"""Small two-storey house, 9.5 x 11 x 8 over all, front to +X.
Walls x -4.4..4.4, y -5.1..5.1, z .4..5.9. Gable roof, ridge along Y
at x 0, z 7.95, eaves z 5.9 at x +-4.75 / y +-5.5. From house_l_back
and house_two_storey_square. One body node, bevel=0, 7 materials."""


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # Window: dark back, glass, white frame/mullions, concrete sill.
    def window(at, face, c, w, z0, z1):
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

    # Door: white leaf, glass up top, white frame, trim knob.
    def door(at, face, c, w=1.05, z0=.35, z1=2.55):
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'white')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .75, z1 - .08, .06)], 'trim')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .75, z1 - .08, .08)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                           (u0 - .05, u0 + .05, z0, z1, .11),
                           (u1 - .05, u1 + .05, z0, z1, .11)], 'white')
        if face[0]:
            box(at[0] + face[0] * .08, c - .32, z0 + .95, .07, .07, .07, 'trim')
        else:
            box(c - .32, at[1] + face[1] * .08, z0 + .95, .07, .07, .07, 'trim')

    # Clapboard shadow lines in concrete, in bands clear of both window
    # bands (1.15-2.55 and 3.55-4.95). Split round the door on low rows.
    def split(lo, hi, openings):
        segs, cur = [], lo
        for a, b in sorted(openings):
            if a > cur + .05:
                segs.append((cur, a - .07))
            cur = max(cur, b + .07)
        if hi - cur > .05:
            segs.append((cur, hi))
        return segs

    def lines(at, face, lo, hi, door_c=None):
        for z in (.55, .85):
            segs = split(lo, hi, [(door_c - .55, door_c + .55)]) if door_c is not None else [(lo, hi)]
            m.panes(at, face, [(a, b, z, z + .05, .05) for a, b in segs], 'concrete')
        for z in (2.85, 3.20, 5.10, 5.45):
            m.panes(at, face, [(lo, hi, z, z + .05, .05)], 'concrete')

    # Concrete foot, siding walls, white corner boards, frieze.
    box(0, 0, .20, 8.8, 10.2, .40, 'concrete')
    box(0, 0, 3.15, 8.8, 10.2, 5.50, 'siding')
    for cx, cy in ((-4.4, -5.1), (-4.4, 5.1), (4.4, -5.1), (4.4, 5.1)):
        box(cx, cy, 3.15, .24, .24, 5.50, 'white')
    for s in (-1, 1):
        box(0, s * 5.13, 5.84, 8.8, .06, .12, 'white')
        box(s * 4.43, 0, 5.84, .06, 10.2, .12, 'white')

    lines((4.4, 0, 0), (1, 0), -5.1, 5.1, door_c=0)
    lines((-4.4, 0, 0), (-1, 0), -5.1, 5.1, door_c=0)
    lines((0, 5.1, 0), (0, 1), -4.4, 4.4)
    lines((0, -5.1, 0), (0, -1), -4.4, 4.4)

    # Gable triangles in the +/-Y walls, following the roof line.
    for s in (-1, 1):
        m.sheet([(-4.4, s * 5.1, 5.9), (4.4, s * 5.1, 5.9), (0, s * 5.1, 7.95)], .12, 'siding')
        for z in (6.25, 6.55, 6.85, 7.15, 7.45):
            xl = -4.4 + (z - 5.9) * (4.4 / 2.05) + .12
            xr = 4.4 - (z - 5.9) * (4.4 / 2.05) - .12
            if xr - xl > .3:
                m.panes((0, s * 5.16, 0), (0, s), [(xl, xr, z, z + .05, .035)], 'concrete')

    # Shingle roof, ridge along Y at x 0, z 7.95, eaves x +-4.75, y +-5.5.
    m.sheet([(4.75, -5.5, 5.9), (4.75, 5.5, 5.9), (0, 5.5, 7.95), (0, -5.5, 7.95)], .12, 'shingle')
    m.sheet([(-4.75, -5.5, 5.9), (-4.75, 5.5, 5.9), (0, 5.5, 7.95), (0, -5.5, 7.95)], .12, 'shingle')
    for sx in (4.75, -4.75):
        box(sx, 0, 5.84, .08, 11.0, .12, 'white')          # fascia
        box(sx * 1.01, 0, 5.78, .06, 11.0, .08, 'white')   # gutter
    box(0, 0, 7.98, .22, 11.1, .06, 'shingle')             # ridge cap
    for s in (-1, 1):                                      # rake boards
        m.sheet([(0, s * 5.52, 7.97), (4.75, s * 5.52, 5.92), (4.75, s * 5.52, 5.76),
                 (0, s * 5.52, 7.81)], .05, 'white')
        m.sheet([(0, s * 5.52, 7.97), (-4.75, s * 5.52, 5.92), (-4.75, s * 5.52, 5.76),
                 (0, s * 5.52, 7.81)], .05, 'white')

    # Brick chimney on the front (+X) slope, top at z 8.0.
    box(2.0, 2.5, 7.30, .6, .6, 1.4, 'brick')
    box(2.0, 2.5, 7.97, .72, .72, .06, 'concrete')

    # Front (+X): door in the middle, two windows beside it below,
    # two above. Small gabled roof over the door, lamp, steps.
    door((4.4, 0, 0), (1, 0), 0)
    for yy in (-2.9, 2.9):
        window((4.4, 0, 0), (1, 0), yy, 1.3, 1.15, 2.55)
        window((4.4, 0, 0), (1, 0), yy, 1.3, 3.55, 4.95)
    box(4.58, 0, .14, .36, 2.0, .28, 'concrete')
    box(4.87, 0, .07, .22, 1.6, .14, 'concrete')
    box(4.50, .88, 2.25, .12, .16, .32, 'trim')            # lamp beside door
    m.panes((4.56, 0, 0), (1, 0), [(0.80, 0.96, 2.12, 2.38, .09)], 'glass')
    m.panes((4.56, 0, 0), (1, 0), [(0.76, 1.00, 2.38, 2.46, .11)], 'white')
    m.sheet([(4.45, 0, 2.98), (4.98, 0, 2.98), (4.98, -.9, 2.66), (4.45, -.9, 2.66)], .06, 'shingle')
    m.sheet([(4.45, 0, 2.98), (4.98, 0, 2.98), (4.98, .9, 2.66), (4.45, .9, 2.66)], .06, 'shingle')
    m.sheet([(4.98, -.9, 2.66), (4.98, .9, 2.66), (4.98, 0, 2.98)], .06, 'white')

    # Sides (+/-Y): two windows per storey.
    for s in (-1, 1):
        for xx in (-2.3, 2.3):
            window((0, s * 5.1, 0), (0, s), xx, 1.3, 1.15, 2.55)
            window((0, s * 5.1, 0), (0, s), xx, 1.3, 3.55, 4.95)

    # Back (-X): door in the middle, two windows below, two above.
    door((-4.4, 0, 0), (-1, 0), 0)
    box(-4.58, 0, .14, .36, 2.0, .28, 'concrete')
    box(-4.87, 0, .07, .22, 1.6, .14, 'concrete')
    for yy in (-3.2, 3.2):
        window((-4.4, 0, 0), (-1, 0), yy, 1.3, 1.15, 2.55)
        window((-4.4, 0, 0), (-1, 0), yy, 1.3, 3.55, 4.95)
