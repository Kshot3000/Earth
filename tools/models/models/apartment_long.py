"""Long two-storey apartment block, front to +X.

23 x 59.5 x 8.2 m. Brick below (z 0..3.4), boards above (siding, set
10 cm back from the brick face, z 3.4..6.9) under a gabled shingle
roof, ridge cap at the full 8.2. Two entrances at y = +/-14.9, each a
glass door with side glass under a flat concrete canopy, a tall
stairwell window over it. Small balconies upstairs, four at the front
and two at the back. The long front is varied: window widths and
heights change along it, some upstairs windows get shutters, and
white battens mark the bays on the boarded storey. Plain doors and
windows at the back, three windows a storey on each end, gable vents.
Front balconies and canopies reach x = 11.5, back steps and balconies
x = -11.5, the plinth y = +/-29.75.
"""


def build(m):
    # ---- plinth, brick ground storey, boarded upper storey.
    m.box(-0.3, 0, 0.07, 22.0, 59.5, 0.14, 'concrete', bevel=0)      # plinth
    m.box(-0.3, 0, 1.7, 21.2, 59.2, 3.4, 'brick', bevel=0)           # x -10.9..10.3
    m.box(-0.35, 0, 5.15, 21.1, 59.2, 3.5, 'siding', bevel=0)        # x -10.9..10.2
    # Concrete band at the floor line, proud of every wall.
    m.box(10.32, 0, 3.42, 0.14, 59.2, 0.18, 'concrete', bevel=0)
    m.box(-10.92, 0, 3.42, 0.14, 59.2, 0.18, 'concrete', bevel=0)
    for s in (1, -1):
        m.box(-0.3, s * 29.62, 3.42, 21.2, 0.14, 0.18, 'concrete', bevel=0)
        # White corner boards on the boarded storey.
        m.box(10.22, s * 29.52, 5.15, 0.12, 0.20, 3.5, 'white', bevel=0)
        m.box(-10.92, s * 29.52, 5.15, 0.12, 0.20, 3.5, 'white', bevel=0)
    # White battens between the bays, front and back of the upper storey.
    for y in (-25.9, -20.9, -12.9, -5.6, -1.9, 2.0, 5.7, 12.9, 18.7, 21.2, 26.1):
        m.box(10.23, y, 5.15, 0.08, 0.16, 3.34, 'white', bevel=0)
    for y in (-25.9, -20.9, -12.9, -5.6, 0.0, 5.6, 12.9, 20.9, 25.9):
        m.box(-10.93, y, 5.15, 0.08, 0.16, 3.34, 'white', bevel=0)

    # ---- gabled roof: shingle sheets, white fascias, trim ridge cap.
    for eave_x in (10.75, -11.35):
        m.sheet([(eave_x, -29.7, 6.82), (eave_x, 29.7, 6.82),
                 (-0.3, 29.7, 8.08), (-0.3, -29.7, 8.08)], 0.12, 'shingle')
        m.box(eave_x - 0.03, 0, 6.70, 0.10, 59.4, 0.24, 'white', bevel=0)
    m.box(-0.3, 0, 8.14, 0.50, 59.4, 0.12, 'trim', bevel=0)          # ridge, top 8.2
    for s in (1, -1):                                                # gable ends
        m.sheet([(10.2, s * 29.6, 6.9), (-10.9, s * 29.6, 6.9),
                 (-0.3, s * 29.6, 8.08)], 0.10, 'siding')
        m.panes((0, s * 29.65, 0), (0, s), [(-0.95, 0.35, 7.12, 7.68, 0.03)], 'trim')
        m.panes((0, s * 29.65, 0), (0, s),
                [(-0.95, 0.35, 7.26, 7.32, 0.04), (-0.95, 0.35, 7.44, 7.50, 0.04)], 'white')
    for x, y in ((2.5, -18.0), (2.5, 0.0), (2.5, 18.0), (-3.1, -9.0), (-3.1, 9.0)):
        m.box(x, y, 7.82, 0.5, 0.5, 0.5, 'trim', bevel=0)            # roof vents

    # ---- window / glass-unit helpers (depths <= .04, so panes() stays flat).
    def glass_unit(at, face, u, w, z0, z1, rails=()):
        a, b = u - w / 2, u + w / 2
        m.panes(at, face, [(a, b, z0, z1, 0.015)], 'trim')
        m.panes(at, face, [(a, b, z0, z1, 0.03)], 'glass')
        frame = [(a - 0.05, a + 0.05, z0, z1, 0.04), (b - 0.05, b + 0.05, z0, z1, 0.04),
                 (a, b, z1 - 0.10, z1, 0.04), (a, b, z0, z0 + 0.10, 0.04),
                 (u - 0.04, u + 0.04, z0, z1, 0.04)]
        for rail in rails:
            frame.append((a, b, rail, rail + 0.10, 0.04))
        m.panes(at, face, frame, 'white')

    def win(at, face, u, w, z0, z1, shutters=False):
        rails = ((z0 + z1) / 2 - 0.05,) if z1 - z0 > 1.6 else ()
        glass_unit(at, face, u, w, z0, z1, rails)
        if shutters:
            for s in (1, -1):
                c = u + s * (w / 2 + 0.28)
                m.panes(at, face, [(c - 0.22, c + 0.22, z0, z1, 0.025)], 'trim')
                m.panes(at, face, [(c - 0.22, c + 0.22, (z0 + z1) / 2 - 0.03,
                                    (z0 + z1) / 2 + 0.03, 0.035)], 'white')

    FRONT, FRONT_UP, BACK = (10.3, 0, 0), (10.2, 0, 0), (-10.9, 0, 0)

    # ---- front ground storey: fifteen windows, widths varied.
    ground = ((-27.4, 1.5), (-24.2, 1.2), (-20.6, 1.8), (-17.6, 1.2),
              (-11.4, 1.8), (-7.5, 1.5), (-3.6, 1.2), (0.2, 1.8),
              (4.0, 1.2), (7.6, 1.5), (11.3, 1.8), (17.8, 1.2),
              (20.9, 1.8), (24.4, 1.2), (27.5, 1.5))
    for u, w in ground:
        win(FRONT, (1, 0), u, w, 0.95, 2.45)
        m.box(10.38, u, 0.90, 0.16, w + 0.2, 0.10, 'concrete', bevel=0)   # sill
    # Front upper storey: windows between the balconies and stairwells,
    # heights and widths varied, shutters on some.
    upper = ((-27.4, 1.5, 4.15, 5.65, True), (-24.6, 1.2, 4.30, 5.50, False),
             (-19.7, 1.8, 4.05, 5.75, False), (-17.3, 1.2, 4.30, 5.50, True),
             (-11.4, 1.5, 4.15, 5.65, False), (-3.8, 1.8, 4.05, 5.75, True),
             (0.2, 1.2, 4.30, 5.50, False), (3.9, 1.8, 4.15, 5.65, False),
             (11.3, 1.5, 4.05, 5.75, True), (17.6, 1.2, 4.30, 5.50, False),
             (19.9, 1.8, 4.15, 5.65, False), (24.7, 1.2, 4.30, 5.50, True),
             (27.5, 1.5, 4.15, 5.65, False))
    for u, w, z0, z1, sh in upper:
        win(FRONT_UP, (1, 0), u, w, z0, z1, shutters=sh)
        m.box(10.28, u, z0 - 0.05, 0.16, w + 0.2, 0.10, 'white', bevel=0)  # sill

    # ---- the two entrances, stairwell windows over them.
    for s in (1, -1):
        ey = s * 14.9
        glass_unit(FRONT, (1, 0), ey - s * 0.75, 1.3, 0.0, 2.35, rails=(1.15,))
        glass_unit(FRONT, (1, 0), ey + s * 0.85, 1.1, 0.0, 2.35)
        m.box(10.9, ey, 2.62, 1.2, 3.6, 0.12, 'concrete', bevel=0)    # canopy to 11.5
        for dy in (-1.5, 1.5):
            m.rod((10.32, ey + dy, 2.30), (11.40, ey + dy, 2.56), 0.03, 'trim', seg=8)
        m.box(10.85, ey, 0.06, 1.1, 3.4, 0.12, 'concrete', bevel=0)   # step
        glass_unit(FRONT_UP, (1, 0), ey, 1.5, 3.70, 6.50, rails=(4.60, 5.50))
        m.box(10.28, ey, 3.65, 0.16, 1.7, 0.10, 'white', bevel=0)     # sill

    # ---- balconies: four at the front, two at the back.
    def balcony(cy, front):
        wall = 10.2 if front else -10.9
        edge = 11.5 if front else -11.5
        face = (1, 0) if front else (-1, 0)
        glass_unit((wall, 0, 0), face, cy, 1.3, 3.55, 5.60, rails=(4.55,))
        m.box((wall + edge) / 2, cy, 3.45, abs(edge - wall), 2.6, 0.15,
              'concrete', bevel=0)                                    # slab
        rail_x = edge - 0.03 if front else edge + 0.03
        items = [(cy - 1.3, cy + 1.3, 4.42, 4.48, 0.03),
                 (cy - 1.3, cy + 1.3, 3.62, 3.68, 0.03)]
        yy = cy - 1.17
        while yy <= cy + 1.171:
            items.append((yy - 0.025, yy + 0.025, 3.68, 4.42, 0.025))
            yy += 0.18
        m.panes((rail_x, 0, 0), face, items, 'trim')
        for ss in (1, -1):
            lo, hi = min(wall, edge), max(wall, edge)
            side = [(lo, hi, 4.42, 4.48, 0.03), (lo, hi, 3.62, 3.68, 0.03)]
            xx = lo + 0.18
            while xx <= hi - 0.01:
                side.append((xx - 0.025, xx + 0.025, 3.68, 4.42, 0.025))
                xx += 0.18
            m.panes((0, cy + ss * 1.3, 0), (0, ss), side, 'trim')

    for cy in (-22.35, -7.45, 7.45, 22.35):
        balcony(cy, True)
    for cy in (-7.45, 7.45):
        balcony(cy, False)

    # ---- back: windows both storeys, plain doors under the stairwells.
    back_ground = ((-27.4, 1.5), (-23.8, 1.8), (-20.2, 1.2), (-17.4, 1.5),
                   (-11.2, 1.5), (-3.8, 1.8), (0.0, 1.2), (3.8, 1.8),
                   (11.2, 1.5), (17.4, 1.5), (20.2, 1.2), (23.8, 1.8),
                   (27.4, 1.5))
    for u, w in back_ground:
        win(BACK, (-1, 0), u, w, 0.95, 2.45)
        m.box(-10.98, u, 0.90, 0.16, w + 0.2, 0.10, 'concrete', bevel=0)
    back_upper = ((-27.4, 1.5, True), (-23.8, 1.2, False), (-20.2, 1.8, False),
                  (-17.4, 1.2, True), (-14.9, 1.5, False), (-11.2, 1.8, False),
                  (-3.8, 1.5, True), (0.0, 1.8, False), (3.8, 1.5, False),
                  (11.2, 1.8, True), (14.9, 1.5, False), (17.4, 1.2, False),
                  (20.2, 1.8, False), (23.8, 1.2, True), (27.4, 1.5, False))
    for u, w, sh in back_upper:
        win(BACK, (-1, 0), u, w, 4.15, 5.65, shutters=sh)
        m.box(-10.98, u, 4.10, 0.16, w + 0.2, 0.10, 'white', bevel=0)
    for s in (1, -1):
        ey = s * 14.9
        m.panes(BACK, (-1, 0), [(ey - 0.55, ey + 0.55, 0.0, 2.2, 0.03)], 'white')
        m.panes(BACK, (-1, 0), [(ey - 0.60, ey - 0.50, 0.0, 2.2, 0.04),
                                (ey + 0.50, ey + 0.60, 0.0, 2.2, 0.04),
                                (ey - 0.55, ey + 0.55, 2.10, 2.2, 0.04)], 'trim')
        m.box(-10.96, ey - s * 0.35, 1.05, 0.05, 0.06, 0.40, 'trim', bevel=0)
        m.box(-11.2, ey, 0.06, 0.6, 2.4, 0.12, 'concrete', bevel=0)   # step to -11.5

    # ---- ends: three windows a storey on each side.
    for s in (1, -1):
        at, face = (0, s * 29.6, 0), (0, s)
        for u, w in ((-7.5, 1.5), (-0.3, 1.2), (6.8, 1.5)):
            win(at, face, u, w, 0.95, 2.45)
            m.box(u, s * 29.68, 0.90, w + 0.2, 0.16, 0.10, 'concrete', bevel=0)
        for u, w in ((-6.8, 1.2), (0.4, 1.5), (7.2, 1.2)):
            win(at, face, u, w, 4.15, 5.65)
            m.box(u, s * 29.68, 4.10, w + 0.2, 0.16, 0.10, 'white', bevel=0)
