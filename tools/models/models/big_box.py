"""Large one-storey store, front to +X: raised entrance, plain walls.

63 x 80 x 7 m. The main block runs x -30.7..28.0, y -39.6..39.6, walls
to z 6.4 with a parapet and coping to 6.8. The entrance bay in the
middle of the front stands proud of the wall (x to 30.8) and taller,
its coping at z 7.0, with glass doors under a canopy and a blank sign
panel above. Side walls are plain with pilasters and a few high
windows; four roll-up loading doors open onto a raised dock platform
along the back. Glass is set 8 cm back from its frame face.
"""


def build(m):
    # ---- ground slab and main block.
    m.box(0, 0, 0.07, 63.0, 80.0, 0.14, 'concrete', bevel=0)       # slab
    m.box(-1.35, 0, 3.2, 58.7, 79.2, 6.4, 'cream_brick', bevel=0)  # walls
    m.box(-1.35, 0, 6.45, 58.3, 78.8, 0.10, 'concrete', bevel=0)   # flat roof

    # Low parapet round the roof edge, concrete coping on top (z 6.8).
    m.box(27.85, 0, 6.60, 0.30, 79.2, 0.40, 'cream_brick', bevel=0)
    m.box(-30.55, 0, 6.60, 0.30, 79.2, 0.40, 'cream_brick', bevel=0)
    m.box(27.85, 0, 6.75, 0.44, 79.6, 0.10, 'concrete', bevel=0)
    m.box(-30.55, 0, 6.75, 0.44, 79.6, 0.10, 'concrete', bevel=0)
    for s in (1, -1):
        m.box(-1.35, s * 39.45, 6.60, 58.7, 0.30, 0.40, 'cream_brick', bevel=0)
        m.box(-1.35, s * 39.58, 6.75, 58.7, 0.44, 0.10, 'concrete', bevel=0)
        # Brick base band along each side and the back.
        m.box(-1.35, s * 39.66, 0.45, 58.7, 0.12, 0.90, 'brick', bevel=0)
    m.box(-30.76, 0, 0.45, 0.12, 79.2, 0.90, 'brick', bevel=0)
    m.box(28.06, 0, 0.45, 0.12, 79.2, 0.90, 'brick', bevel=0)

    # Pilasters breaking up the plain side walls, steel corner trim.
    for s in (1, -1):
        for x in range(-26, 27, 8):
            m.box(x, s * 39.68, 3.65, 0.90, 0.16, 5.50, 'brick', bevel=0)
        m.box(27.92, s * 39.52, 3.20, 0.24, 0.24, 6.40, 'steel', bevel=0)
        m.box(-30.62, s * 39.52, 3.20, 0.24, 0.24, 6.40, 'steel', bevel=0)
    # Pilasters on the plain front wall, either side of the entrance bay.
    for y in (-36, -28, -20, 20, 28, 36):
        m.box(28.08, y, 3.65, 0.16, 0.90, 5.50, 'brick', bevel=0)
    # Blank sign band across the front above the base of the parapet.
    for c in (-25.5, 25.5):
        m.box(28.06, c, 5.55, 0.12, 25.0, 1.10, 'white', bevel=0)
        m.box(28.13, c, 4.96, 0.06, 25.1, 0.08, 'trim', bevel=0)
        m.box(28.13, c, 6.14, 0.06, 25.1, 0.08, 'trim', bevel=0)

    # ---- raised entrance bay (front, x to 30.8, coping z 7.0).
    m.box(29.3, 0, 3.45, 3.0, 24.0, 6.9, 'brick', bevel=0)
    m.box(29.45, 0, 6.95, 3.3, 24.4, 0.10, 'concrete', bevel=0)    # coping
    m.box(30.86, 0, 0.45, 0.12, 24.0, 0.90, 'concrete', bevel=0)   # base
    # Blank sign panel on the bay, thin dark borders top and bottom.
    m.box(30.86, 0, 5.95, 0.12, 18.0, 1.30, 'white', bevel=0)
    m.box(30.93, 0, 5.26, 0.06, 18.1, 0.08, 'trim', bevel=0)
    m.box(30.93, 0, 6.64, 0.06, 18.1, 0.08, 'trim', bevel=0)
    # Glass either side of the doors, mullions, transom rail.
    for u0, u1 in ((-11.0, -3.4), (3.4, 11.0)):
        m.panes((30.8, 0, 0), (1, 0), [(u0, u1, 0.90, 4.60, 0.02)], 'trim')
        m.panes((30.8, 0, 0), (1, 0), [(u0, u1, 0.90, 4.60, 0.04)], 'glass')
        frame = [(u0, u1, 0.90, 1.00, 0.12), (u0, u1, 3.30, 3.38, 0.12),
                 (u0, u1, 4.50, 4.60, 0.12)]
        y = u0
        while y <= u1 + 0.01:
            frame.append((y - 0.05, y + 0.05, 0.90, 4.60, 0.12))
            y += 2.53
        m.panes((30.8, 0, 0), (1, 0), frame, 'white')
        m.box(30.86, (u0 + u1) / 2, 0.86, 0.20, u1 - u0 + 0.1, 0.08,
              'concrete', bevel=0)                                  # sill
    # Two pairs of glass doors in the middle, set back behind frames.
    for c in (-1.6, 1.6):
        m.panes((30.8, 0, 0), (1, 0), [(c - 1.5, c + 1.5, 0.14, 4.60, 0.02)],
                'trim')
        m.panes((30.8, 0, 0), (1, 0),
                [(c - 1.38, c - 0.07, 0.85, 3.40, 0.04),
                 (c + 0.07, c + 1.38, 0.85, 3.40, 0.04),
                 (c - 1.38, c + 1.38, 3.52, 4.50, 0.04)], 'glass')
        m.panes((30.8, 0, 0), (1, 0),
                [(c - 1.5, c - 1.38, 0.14, 4.60, 0.12),
                 (c - 0.07, c + 0.07, 0.14, 4.60, 0.12),
                 (c + 1.38, c + 1.5, 0.14, 4.60, 0.12),
                 (c - 1.5, c + 1.5, 0.14, 0.24, 0.12),
                 (c - 1.5, c + 1.5, 0.77, 0.85, 0.12),
                 (c - 1.5, c + 1.5, 3.40, 3.52, 0.12),
                 (c - 1.5, c + 1.5, 4.50, 4.60, 0.12)], 'white')
        for s in (1, -1):
            m.box(30.98, c + s * 0.18, 1.05, 0.05, 0.05, 0.55, 'steel',
                  bevel=0)
    m.box(31.05, 0, 0.17, 0.50, 6.60, 0.06, 'concrete', bevel=0)   # threshold
    # Flat canopy over the whole entrance on diagonal steel rods.
    m.box(31.15, 0, 4.85, 0.70, 23.0, 0.12, 'steel', bevel=0)
    for y in (-10.5, -5.25, 0.0, 5.25, 10.5):
        m.rod((30.82, y, 5.60), (31.42, y, 4.92), 0.03, 'steel', seg=6)
    # Bollards guarding the entrance corners.
    for y in (-11.6, 11.6):
        m.rod((31.25, y, 0.14), (31.25, y, 1.00), 0.09, 'steel', seg=8)
        m.box(31.25, y, 1.02, 0.20, 0.20, 0.05, 'trim', bevel=0)

    # ---- sides: four high windows each, sills below, service door.
    for s in (1, -1):
        for x in (-20.0, -8.0, 4.0, 16.0):
            m.panes((0, s * 39.6, 0), (0, s),
                    [(x - 1.20, x + 1.20, 4.20, 5.40, 0.02)], 'trim')
            m.panes((0, s * 39.6, 0), (0, s),
                    [(x - 1.20, x + 1.20, 4.20, 5.40, 0.04)], 'glass')
            m.panes((0, s * 39.6, 0), (0, s),
                    [(x - 0.04, x + 0.04, 4.20, 5.40, 0.12),
                     (x - 1.26, x + 1.26, 4.20, 4.30, 0.12),
                     (x - 1.26, x + 1.26, 5.30, 5.40, 0.12)], 'white')
            m.box(x, s * 39.70, 4.16, 2.60, 0.20, 0.08, 'concrete', bevel=0)
        # Service door near the back corner, wall light and step.
        m.panes((0, s * 39.6, 0), (0, s), [(-28.8, -27.2, 0.14, 2.45, 0.05)],
                'steel')
        m.panes((0, s * 39.6, 0), (0, s),
                [(-28.86, -28.78, 0.14, 2.45, 0.10),
                 (-27.22, -27.14, 0.14, 2.45, 0.10),
                 (-28.8, -27.2, 2.37, 2.45, 0.10),
                 (-28.04, -27.96, 0.14, 2.45, 0.08)], 'white')
        m.box(-27.42, s * 39.67, 1.05, 0.05, 0.05, 0.45, 'steel', bevel=0)
        m.box(-28.0, s * 39.66, 2.62, 0.50, 0.12, 0.12, 'trim', bevel=0)
        m.box(-28.0, s * 39.75, 0.17, 1.90, 0.30, 0.06, 'concrete', bevel=0)
        for x in (-24.0, 24.0):
            m.box(x, s * 39.66, 3.20, 0.12, 0.12, 6.40, 'steel',
                  bevel=0)                                          # downspout

    # ---- back (-X, wall at x = -30.7): dock platform, loading doors.
    m.box(-31.1, 0, 0.55, 0.80, 56.0, 1.10, 'concrete', bevel=0)
    m.box(-31.44, 0, 1.13, 0.12, 56.0, 0.06, 'trim', bevel=0)       # edge stripe
    for c in (-21.0, -7.0, 7.0, 21.0):
        m.panes((-30.7, 0, 0), (-1, 0), [(c - 2.2, c + 2.2, 1.10, 4.90, 0.05)],
                'steel')
        slats = [(c - 2.2, c + 2.2, z, z + 0.05, 0.08)
                 for z in (1.70, 2.30, 2.90, 3.50, 4.40)]
        seal = [(c - 2.36, c - 2.20, 1.10, 5.06, 0.12),
                (c + 2.20, c + 2.36, 1.10, 5.06, 0.12),
                (c - 2.36, c + 2.36, 4.90, 5.06, 0.12)]
        m.panes((-30.7, 0, 0), (-1, 0), slats + seal, 'trim')
        wins = [(c + d - 0.42, c + d + 0.42, 3.72, 4.22, 0.04)
                for d in (-1.65, -0.55, 0.55, 1.65)]
        m.panes((-30.7, 0, 0), (-1, 0), wins, 'glass')
        m.panes((-30.7, 0, 0), (-1, 0),
                [(c - 2.13, c + 2.13, 3.66, 3.72, 0.10),
                 (c - 2.13, c + 2.13, 4.22, 4.28, 0.10)], 'trim')
        for s in (1, -1):
            m.box(-31.46, c + s * 1.5, 0.75, 0.08, 0.60, 0.50, 'trim',
                  bevel=0)                                          # bumper
        m.box(-30.78, c, 5.35, 0.16, 0.60, 0.14, 'trim', bevel=0)   # wall light
    # Flat canopy over the docks on diagonal steel rods.
    m.box(-31.1, 0, 5.55, 0.80, 52.0, 0.12, 'steel', bevel=0)
    for y in (-24.0, -12.0, 0.0, 12.0, 24.0):
        m.rod((-30.72, y, 6.10), (-31.42, y, 5.62), 0.03, 'steel', seg=6)
    for y in (-28.6, 28.6):
        m.rod((-31.25, y, 0.14), (-31.25, y, 1.00), 0.09, 'steel', seg=8)
        m.box(-31.25, y, 1.02, 0.20, 0.20, 0.05, 'trim', bevel=0)
    # High windows on the back wall between the docks.
    for c in (-33.0, -14.0, 0.0, 14.0, 33.0):
        m.panes((-30.7, 0, 0), (-1, 0), [(c - 1.20, c + 1.20, 4.20, 5.40, 0.02)],
                'trim')
        m.panes((-30.7, 0, 0), (-1, 0), [(c - 1.20, c + 1.20, 4.20, 5.40, 0.04)],
                'glass')
        m.panes((-30.7, 0, 0), (-1, 0),
                [(c - 0.04, c + 0.04, 4.20, 5.40, 0.12),
                 (c - 1.26, c + 1.26, 4.20, 4.30, 0.12),
                 (c - 1.26, c + 1.26, 5.30, 5.40, 0.12)], 'white')
    for y in (-38.0, 38.0):
        m.box(-30.76, y, 3.20, 0.12, 0.12, 6.40, 'steel', bevel=0)  # downspout

    # Roof units and vent stacks, kept below the parapet top.
    for x in (-20.0, -2.0, 16.0):
        for y in (-24.0, 0.0, 24.0):
            m.box(x, y, 6.62, 4.20, 2.60, 0.24, 'steel', bevel=0)
    for x, y in ((-26.0, -12.0), (-26.0, 12.0), (22.0, -12.0), (22.0, 12.0)):
        m.rod((x, y, 6.50), (x, y, 6.72), 0.16, 'steel', seg=8)
        m.box(x, y, 6.75, 0.48, 0.48, 0.06, 'trim', bevel=0)
