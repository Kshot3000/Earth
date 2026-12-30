"""Two-storey square house, 15 x 16.5 x 8.4, front to +X.
Walls x -7.15..7.15, y -7.9..7.9, z .4..5.9. Hipped roof, eaves z 5.9,
ridge along Y at z 8.3. Front lower storey brick, rest siding. One body
node, bevel=0. From house_two_storey_wide, garage left out."""


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # Window: dark back, glass, white frame/mullions, concrete sill.
    # Shutters in trim either side, only where asked for.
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

    # Front door: white leaf, glass up top, white frame, knob.
    def door(at, face, c, w=1.05, z0=.35, z1=2.55):
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'white')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .72, z1 - .08, .08)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                           (u0 - .05, u0 + .05, z0, z1, .11),
                           (u1 - .05, u1 + .05, z0, z1, .11)], 'white')
        if face[0]:
            box(at[0] + face[0] * .08, c - .32, z0 + .95, .07, .07, .07, 'trim')
        else:
            box(c - .32, at[1] + face[1] * .08, z0 + .95, .07, .07, .07, 'trim')

    # Sliding glass door at the back.
    def sliding(at, face, c, w=2.4, z0=.35, z1=2.42):
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .02)], 'trim')
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                           (u0 - .05, u1 + .05, z0 - .05, z0 + .05, .11),
                           (u0 - .05, u0 + .05, z0, z1, .11),
                           (u1 - .05, u1 + .05, z0, z1, .11),
                           (c - .055, c + .055, z0, z1, .11)], 'white')
        m.panes(at, face, [(u0 - .14, u1 + .14, z0 - .14, z0, .15)], 'concrete')

    # ---- foundations and walls
    box(0, 0, .20, 14.3, 15.8, .40, 'concrete')      # concrete foot .4 high
    box(0, 0, 3.15, 14.3, 15.8, 5.50, 'siding')      # walls z .4..5.9
    # Brick lower storey on the front face only, up to z 2.75.
    box(7.17, 0, 1.575, .04, 15.8, 2.35, 'brick')

    # White corner boards.
    for cx, cy in ((-7.15, -7.9), (-7.15, 7.9), (7.15, -7.9), (7.15, 7.9)):
        box(cx, cy, 3.15, .24, .24, 5.50, 'white')

    # Frieze under the eaves.
    for s in (-1, 1):
        box(0, s * 7.93, 5.84, 14.3, .06, .12, 'white')
        box(s * 7.18, 0, 5.84, .06, 15.8, .12, 'white')

    # Clapboard shadow lines in concrete, in bands clear of both window
    # bands (1.15-2.55 and 3.55-4.95). No low line on the front brick.
    def lines(at, face, z, segs):
        m.panes(at, face, [(a, b, z, z + .07, .05) for a, b in segs], 'concrete')

    for z in (2.85, 3.20, 5.10, 5.45):
        lines((7.15, 0, 0), (1, 0), z, [(-7.9, 7.9)])
    for at, face in (((-7.15, 0, 0), (-1, 0)), ((0, -7.9, 0), (0, -1)),
                     ((0, 7.9, 0), (0, 1))):
        for z in (.65, 2.85, 3.20, 5.10, 5.45):
            lines(at, face, z, [(-7.9, 7.9) if face[0] else (-7.15, 7.15)])

    # ---- hipped shingle roof: eaves z 5.88 at x +-7.5, y +-8.25;
    # short ridge along Y (x = 0), y -.75..75, at z 8.32.
    m.sheet([(7.5, -8.25, 5.88), (7.5, 8.25, 5.88), (0, .75, 8.32), (0, -.75, 8.32)], .12, 'shingle')
    m.sheet([(-7.5, 8.25, 5.88), (-7.5, -8.25, 5.88), (0, -.75, 8.32), (0, .75, 8.32)], .12, 'shingle')
    m.sheet([(7.5, 8.25, 5.88), (-7.5, 8.25, 5.88), (0, .75, 8.32), (0, -.75, 8.32)], .12, 'shingle')
    m.sheet([(-7.5, -8.25, 5.88), (7.5, -8.25, 5.88), (0, -.75, 8.32), (0, .75, 8.32)], .12, 'shingle')
    box(0, 0, 8.36, .28, 1.80, .08, 'shingle')       # ridge cap
    # White hip flashing along the four hip edges.
    def hip(p, q):
        # Thin strip .12 wide in plan, centred on the hip line p->q.
        dx, dy = q[0] - p[0], q[1] - p[1]
        L = (dx * dx + dy * dy) ** .5
        ox, oy = -dy / L * .06, dx / L * .06
        m.sheet([(p[0] + ox, p[1] + oy, p[2] + .03), (q[0] + ox, q[1] + oy, q[2] + .03),
                 (q[0] - ox, q[1] - oy, q[2] + .03), (p[0] - ox, p[1] - oy, p[2] + .03)], .05, 'white')
    hip((7.5, 8.25, 5.88), (0, .75, 8.32))
    hip((-7.5, 8.25, 5.88), (0, .75, 8.32))
    hip((-7.5, -8.25, 5.88), (0, -.75, 8.32))
    hip((7.5, -8.25, 5.88), (0, -.75, 8.32))
    for s in (-1, 1):                                # eaves boards + gutters
        box(s * 7.52, 0, 5.84, .08, 16.5, .12, 'white')
        box(s * 7.58, 0, 5.78, .06, 16.5, .08, 'white')
        box(0, s * 8.27, 5.84, 15.0, .08, .12, 'white')
        box(0, s * 8.33, 5.78, 15.0, .06, .08, 'white')

    # ---- front (+X): door in the middle, two double windows each side,
    # five upstairs. Brick below, so low openings sit proud of it.
    door((7.19, 0, 0), (1, 0), 0)
    for sy in (-.82, .82):                           # flat white pilasters
        box(7.32, sy, 1.50, .12, .22, 2.30, 'white')
    box(7.56, 0, 2.80, .56, 2.30, .10, 'white')       # flat hood
    box(7.58, 0, 2.89, .60, 2.34, .04, 'shingle')
    box(7.50, 0, .14, .44, 2.30, .28, 'concrete')     # entry landing
    box(7.82, 0, .07, .22, 1.90, .14, 'concrete')     # front step
    for yy in (-6.2, -3.3, 3.3, 6.2):
        window((7.19, 0, 0), (1, 0), yy, 1.3, 1.15, 2.55, shutters=True)
    for yy in (-6.2, -3.1, 0, 3.1, 6.2):
        window((7.15, 0, 0), (1, 0), yy, 1.3, 3.55, 4.95, shutters=True)

    # ---- sides (+/-Y): two windows per storey.
    for s in (-1, 1):
        for xx in (-3.4, 3.4):
            window((0, s * 7.9, 0), (0, s), xx, 1.3, 1.15, 2.55)
            window((0, s * 7.9, 0), (0, s), xx, 1.3, 3.55, 4.95)

    # ---- back (-X): sliding door, two below, four above.
    sliding((-7.15, 0, 0), (-1, 0), 0)
    for yy in (-4.3, 4.3):
        window((-7.15, 0, 0), (-1, 0), yy, 1.3, 1.15, 2.55)
    for yy in (-5.6, -2.4, 2.4, 5.6):
        window((-7.15, 0, 0), (-1, 0), yy, 1.3, 3.55, 4.95)
