"""Warehouse, front to +X: metal panel walls, two loading docks, office door.

35 x 50 x 6 m. The main block runs x -17.3..16.2, y -24.8..24.8, walls
to z 5.6; a low parapet with concrete coping takes it to 6.0. The two
roll-up dock doors open onto a raised concrete platform (top z 1.1)
along the front; the office end has its own glass and door at ground
level, glass set 8 cm back from its frame face.
"""


def build(m):
    # ---- ground slab and main block.
    m.box(0, 0, 0.07, 35.0, 50.0, 0.14, 'concrete', bevel=0)       # slab
    m.box(-0.55, 0, 2.8, 33.5, 49.6, 5.6, 'siding', bevel=0)       # walls to z 5.6
    m.box(-0.55, 0, 5.65, 33.1, 49.2, 0.10, 'steel', bevel=0)      # flat roof

    # Low parapet round the roof edge, concrete coping on top (z 6.0).
    m.box(16.05, 0, 5.80, 0.30, 49.6, 0.40, 'siding', bevel=0)
    m.box(-17.15, 0, 5.80, 0.30, 49.6, 0.40, 'siding', bevel=0)
    m.box(16.05, 0, 5.95, 0.44, 50.0, 0.10, 'concrete', bevel=0)
    m.box(-17.15, 0, 5.95, 0.44, 50.0, 0.10, 'concrete', bevel=0)
    for s in (1, -1):
        m.box(-0.55, s * 24.65, 5.80, 33.5, 0.30, 0.40, 'siding', bevel=0)
        m.box(-0.55, s * 24.78, 5.95, 33.5, 0.44, 0.10, 'concrete', bevel=0)
        # Concrete base band along each side, steel corner trim.
        m.box(-0.55, s * 24.86, 0.45, 33.5, 0.12, 0.90, 'concrete', bevel=0)
        m.box(16.14, s * 24.74, 2.80, 0.24, 0.24, 5.60, 'steel', bevel=0)
        m.box(-17.24, s * 24.74, 2.80, 0.24, 0.24, 5.60, 'steel', bevel=0)
    m.box(-17.36, 0, 0.45, 0.12, 49.6, 0.90, 'concrete', bevel=0)

    # ---- metal panel ribs and girts on the sides and back.
    for s in (1, -1):
        ribs = [(x - 0.06, x + 0.06, 0.90, 5.60, 0.06)
                for x in range(-16, 16, 2)]
        girts = [(-16.9, 15.8, z, z + 0.08, 0.05) for z in (2.20, 4.00)]
        m.panes((0, s * 24.8, 0), (0, s), ribs + girts, 'steel')
    ribs = [(y - 0.06, y + 0.06, 0.90, 5.60, 0.06)
            for y in range(-24, 25, 2)]
    girts = [(-24.4, 24.4, z, z + 0.08, 0.05) for z in (2.20, 4.00)]
    m.panes((-17.3, 0, 0), (-1, 0), ribs + girts, 'steel')

    # ---- front (+X, wall at x = 16.2): raised dock platform.
    m.box(16.85, -5.0, 0.55, 1.30, 30.0, 1.10, 'concrete', bevel=0)
    m.box(17.44, -5.0, 1.13, 0.12, 30.0, 0.06, 'trim', bevel=0)    # edge stripe
    # Two roll-up doors onto the platform, slats, seals, dock bumpers.
    for c in (-13.0, -2.0):
        m.panes((16.2, 0, 0), (1, 0), [(c - 2.2, c + 2.2, 1.10, 4.60, 0.05)], 'steel')
        slats = [(c - 2.2, c + 2.2, z, z + 0.05, 0.08)
                 for z in (1.60, 2.10, 2.60, 3.10, 4.10)]
        seal = [(c - 2.36, c - 2.20, 1.10, 4.76, 0.12),
                (c + 2.20, c + 2.36, 1.10, 4.76, 0.12),
                (c - 2.36, c + 2.36, 4.60, 4.76, 0.12)]
        m.panes((16.2, 0, 0), (1, 0), slats + seal, 'trim')
        # Row of small windows in the door, glass behind its frame.
        wins = [(c + d - 0.42, c + d + 0.42, 3.42, 3.92, 0.04)
                for d in (-1.65, -0.55, 0.55, 1.65)]
        m.panes((16.2, 0, 0), (1, 0), wins, 'glass')
        frames = []
        for d in (-1.65, -0.55, 0.55, 1.65):
            frames += [(c + d - 0.48, c + d - 0.42, 3.42, 3.92, 0.10),
                       (c + d + 0.42, c + d + 0.48, 3.42, 3.92, 0.10),
                       (c + d - 0.48, c + d + 0.48, 3.36, 3.42, 0.10),
                       (c + d - 0.48, c + d + 0.48, 3.92, 3.98, 0.10)]
        m.panes((16.2, 0, 0), (1, 0), frames, 'trim')
        for s in (1, -1):
            m.box(17.46, c + s * 1.5, 0.75, 0.08, 0.60, 0.50, 'trim', bevel=0)
        m.box(16.28, c, 5.05, 0.16, 0.60, 0.14, 'trim', bevel=0)   # wall light
    # Flat canopy over both docks on diagonal steel rods.
    m.box(16.85, -7.5, 4.95, 1.30, 19.0, 0.12, 'steel', bevel=0)
    for y in (-16.0, -7.5, 1.0):
        m.rod((16.22, y, 5.55), (17.42, y, 5.00), 0.03, 'steel', seg=8)
    # Bollards guarding the platform corners.
    for y in (-20.7, 10.7):
        m.rod((17.15, y, 0.14), (17.15, y, 1.00), 0.09, 'steel', seg=10)
        m.box(17.15, y, 1.02, 0.20, 0.20, 0.05, 'trim', bevel=0)

    # ---- office end of the front, at ground level (y 12..24).
    m.box(16.26, 18.0, 0.45, 0.12, 12.0, 0.90, 'concrete', bevel=0)
    # Office windows, glass set back behind white frames.
    m.panes((16.2, 0, 0), (1, 0), [(13.2, 19.2, 1.10, 3.20, 0.02)], 'trim')
    m.panes((16.2, 0, 0), (1, 0), [(13.2, 19.2, 1.10, 3.20, 0.04)], 'glass')
    frame = [(13.2, 19.2, 1.10, 1.20, 0.12), (13.2, 19.2, 2.10, 2.18, 0.12),
             (13.2, 19.2, 3.10, 3.20, 0.12)]
    y = 13.2
    while y <= 19.21:
        frame.append((y - 0.05, y + 0.05, 1.10, 3.20, 0.12))
        y += 1.5
    m.panes((16.2, 0, 0), (1, 0), frame, 'white')
    m.box(16.30, 16.2, 1.04, 0.20, 6.20, 0.08, 'concrete', bevel=0)  # sill
    # Office door with a glass upper half, canopy and step.
    m.panes((16.2, 0, 0), (1, 0), [(20.45, 21.55, 0.14, 2.45, 0.02)], 'trim')
    m.panes((16.2, 0, 0), (1, 0), [(20.55, 21.45, 1.05, 2.30, 0.04)], 'glass')
    m.panes((16.2, 0, 0), (1, 0),
            [(20.45, 20.55, 0.14, 2.45, 0.12), (21.45, 21.55, 0.14, 2.45, 0.12),
             (20.45, 21.55, 0.14, 0.95, 0.10), (20.45, 21.55, 0.95, 1.05, 0.12),
             (20.45, 21.55, 2.30, 2.45, 0.12)], 'white')
    m.box(16.38, 21.32, 1.05, 0.05, 0.05, 0.45, 'steel', bevel=0)  # handle
    m.box(16.60, 21.0, 2.62, 0.80, 2.20, 0.10, 'steel', bevel=0)   # canopy
    for s in (1, -1):
        m.rod((16.22, 21.0 + s * 0.95, 3.15), (16.95, 21.0 + s * 0.95, 2.66),
              0.025, 'steel', seg=8)
    m.box(16.55, 21.0, 0.17, 0.70, 1.70, 0.06, 'concrete', bevel=0)  # step
    m.box(16.28, 22.6, 2.62, 0.16, 0.50, 0.12, 'trim', bevel=0)    # wall light
    # Blank sign panel above the office, thin dark borders.
    m.box(16.26, 18.0, 4.05, 0.12, 10.0, 0.90, 'white', bevel=0)
    m.box(16.33, 18.0, 3.56, 0.06, 10.1, 0.08, 'trim', bevel=0)
    m.box(16.33, 18.0, 4.54, 0.06, 10.1, 0.08, 'trim', bevel=0)
    # Panel ribs on the plain stretch of front wall between docks/office.
    ribs = [(y - 0.06, y + 0.06, 0.90, 5.60, 0.06)
            for y in (4, 6, 8, 10, 23.5)]
    m.panes((16.2, 0, 0), (1, 0), ribs, 'steel')

    # ---- sides: four high windows each, sills below.
    for s in (1, -1):
        for x in (-12.0, -4.0, 4.0, 12.0):
            m.panes((0, s * 24.8, 0), (0, s),
                    [(x - 1.20, x + 1.20, 3.80, 4.90, 0.02)], 'trim')
            m.panes((0, s * 24.8, 0), (0, s),
                    [(x - 1.20, x + 1.20, 3.80, 4.90, 0.04)], 'glass')
            m.panes((0, s * 24.8, 0), (0, s),
                    [(x - 1.26, x - 1.16, 3.80, 4.90, 0.12),
                     (x - 0.04, x + 0.04, 3.80, 4.90, 0.12),
                     (x + 1.16, x + 1.26, 3.80, 4.90, 0.12),
                     (x - 1.20, x + 1.20, 3.80, 3.90, 0.12),
                     (x - 1.20, x + 1.20, 4.80, 4.90, 0.12)], 'white')
            m.box(x, s * 24.90, 3.76, 2.60, 0.20, 0.08, 'concrete', bevel=0)

    # ---- back (-X, wall at x = -17.3): service door, high windows.
    m.panes((-17.3, 0, 0), (-1, 0), [(-8.8, -7.2, 0.14, 2.45, 0.05)], 'steel')
    m.panes((-17.3, 0, 0), (-1, 0),
            [(-8.86, -8.78, 0.14, 2.45, 0.10), (-7.22, -7.14, 0.14, 2.45, 0.10),
             (-8.8, -7.2, 2.37, 2.45, 0.10), (-8.04, -7.96, 0.14, 2.45, 0.08)],
            'white')
    m.box(-17.37, -7.42, 1.05, 0.05, 0.05, 0.45, 'steel', bevel=0)
    m.box(-17.36, -8.0, 2.62, 0.12, 0.50, 0.12, 'trim', bevel=0)   # wall light
    m.box(-17.42, -8.0, 0.17, 0.16, 1.90, 0.06, 'concrete', bevel=0)
    for c in (-18.0, -2.0, 8.0, 18.0):
        m.panes((-17.3, 0, 0), (-1, 0),
                [(c - 1.20, c + 1.20, 3.80, 4.90, 0.02)], 'trim')
        m.panes((-17.3, 0, 0), (-1, 0),
                [(c - 1.20, c + 1.20, 3.80, 4.90, 0.04)], 'glass')
        m.panes((-17.3, 0, 0), (-1, 0),
                [(c - 1.26, c - 1.16, 3.80, 4.90, 0.12),
                 (c - 0.04, c + 0.04, 3.80, 4.90, 0.12),
                 (c + 1.16, c + 1.26, 3.80, 4.90, 0.12),
                 (c - 1.20, c + 1.20, 3.80, 3.90, 0.12),
                 (c - 1.20, c + 1.20, 4.80, 4.90, 0.12)], 'white')
    for y in (-23.8, 23.8):
        m.box(-17.36, y, 2.80, 0.12, 0.12, 5.60, 'steel', bevel=0)  # downspout

    # Roof units and vent stacks, kept below the parapet top.
    for x, y in ((-10.0, -14.0), (-10.0, 6.0), (6.0, -6.0), (6.0, 14.0)):
        m.box(x, y, 5.82, 3.40, 2.20, 0.24, 'steel', bevel=0)
        m.box(x, y, 5.96, 2.20, 1.40, 0.04, 'trim', bevel=0)
    for x, y in ((-2.0, -18.0), (-2.0, 18.0), (12.0, 0.0)):
        m.rod((x, y, 5.70), (x, y, 5.92), 0.16, 'steel', seg=10)
        m.box(x, y, 5.95, 0.48, 0.48, 0.06, 'trim', bevel=0)
