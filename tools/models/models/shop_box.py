"""One-storey single shop, front to +X: wide glass front, flat parapet roof.

27 x 28 x 5.2 m. The main block runs x -13.4..13.0, y -13.8..13.8, walls
to z 4.8; a low parapet with concrete coping takes it to 5.2 and hides the
roof units. The storefront glass sits at depth 0.04 with frames at 0.12,
so the glass is set 8 cm back from the frame face.
"""


def build(m):
    # ---- ground slab and main block.
    m.box(0, 0, 0.07, 27.0, 28.0, 0.14, 'concrete', bevel=0)       # slab
    m.box(-0.2, 0, 2.4, 26.4, 27.6, 4.8, 'cream_brick', bevel=0)    # walls to z 4.8
    m.box(-0.2, 0, 4.85, 26.0, 27.2, 0.10, 'concrete', bevel=0)     # flat roof

    # Low parapet round the roof edge, concrete coping on top (z 5.2).
    m.box(12.85, 0, 4.95, 0.30, 27.6, 0.30, 'brick', bevel=0)
    m.box(-13.25, 0, 4.95, 0.30, 27.6, 0.30, 'brick', bevel=0)
    m.box(12.85, 0, 5.15, 0.44, 28.0, 0.10, 'concrete', bevel=0)
    m.box(-13.25, 0, 5.15, 0.44, 28.0, 0.10, 'concrete', bevel=0)
    for s in (1, -1):
        m.box(-0.2, s * 13.65, 4.95, 26.4, 0.30, 0.30, 'brick', bevel=0)
        m.box(-0.2, s * 13.78, 5.15, 26.4, 0.44, 0.10, 'concrete', bevel=0)
        # Brick base band along each side and the back.
        m.box(-0.2, s * 13.86, 0.42, 26.4, 0.12, 0.56, 'brick', bevel=0)
    m.box(-13.44, 0, 0.42, 0.12, 27.6, 0.56, 'brick', bevel=0)

    # ---- front (+X, wall at x = 13.0): wide glass storefront.
    # Brick piers at the corners and framing the entrance bay.
    for y in (-13.2, -1.55, 1.55, 13.2):
        m.box(13.06, y, 1.95, 0.12, 1.10, 3.90, 'brick', bevel=0)
    # Brick bulkhead under the windows, concrete sill on top of it.
    for c in (-7.05, 7.05):
        m.box(13.06, c, 0.43, 0.12, 10.90, 0.58, 'brick', bevel=0)
        m.box(13.10, c, 0.76, 0.20, 11.00, 0.08, 'concrete', bevel=0)
    # Glass either side of the door, mullions every 3 m, transom rail.
    for u0, u1 in ((-12.5, -2.1), (2.1, 12.5)):
        m.panes((13.0, 0, 0), (1, 0), [(u0, u1, 0.80, 3.35, 0.02)], 'trim')
        m.panes((13.0, 0, 0), (1, 0), [(u0, u1, 0.80, 3.35, 0.04)], 'glass')
        frame = [(u0, u1, 0.80, 0.90, 0.12), (u0, u1, 2.55, 2.63, 0.12),
                 (u0, u1, 3.25, 3.35, 0.12)]
        y = u0
        while y <= u1 + 0.01:
            frame.append((y - 0.05, y + 0.05, 0.80, 3.35, 0.12))
            y += 2.6
        m.panes((13.0, 0, 0), (1, 0), frame, 'white')
    # Double glass door in the middle, set back behind its frame.
    m.panes((13.0, 0, 0), (1, 0), [(-1.0, 1.0, 0.14, 3.35, 0.02)], 'trim')
    m.panes((13.0, 0, 0), (1, 0), [(-0.92, -0.07, 0.85, 3.25, 0.04),
                                   (0.07, 0.92, 0.85, 3.25, 0.04)], 'glass')
    m.panes((13.0, 0, 0), (1, 0),
            [(-1.0, -0.92, 0.14, 3.35, 0.12), (-0.07, 0.07, 0.14, 3.35, 0.12),
             (0.92, 1.0, 0.14, 3.35, 0.12), (-1.0, 1.0, 0.14, 0.24, 0.12),
             (-1.0, 1.0, 0.77, 0.85, 0.12), (-1.0, 1.0, 3.25, 3.35, 0.12)],
            'white')
    for s in (1, -1):
        m.box(13.18, s * 0.18, 1.05, 0.05, 0.05, 0.55, 'steel', bevel=0)
    m.box(13.25, 0, 0.17, 0.50, 2.20, 0.06, 'concrete', bevel=0)   # threshold
    # Flat entrance canopy on two diagonal steel rods.
    m.box(13.25, 0, 3.52, 0.50, 4.60, 0.10, 'steel', bevel=0)
    for s in (1, -1):
        m.rod((13.02, s * 2.1, 4.35), (13.45, s * 2.1, 3.55), 0.03, 'steel', seg=8)
    # Blank sign band above the glass, thin dark borders top and bottom.
    m.box(13.06, 0, 4.12, 0.12, 25.0, 0.84, 'white', bevel=0)
    m.box(13.13, 0, 3.66, 0.06, 25.1, 0.08, 'trim', bevel=0)
    m.box(13.13, 0, 4.58, 0.06, 25.1, 0.08, 'trim', bevel=0)

    # ---- sides: three small windows each, sills below.
    for s in (1, -1):
        for x in (-8.0, -1.0, 6.0):
            m.panes((0, s * 13.8, 0), (0, s), [(x - 0.80, x + 0.80, 1.80, 3.00, 0.02)], 'trim')
            m.panes((0, s * 13.8, 0), (0, s), [(x - 0.80, x + 0.80, 1.80, 3.00, 0.04)], 'glass')
            m.panes((0, s * 13.8, 0), (0, s),
                    [(x - 0.86, x - 0.76, 1.80, 3.00, 0.12), (x - 0.04, x + 0.04, 1.80, 3.00, 0.12),
                     (x + 0.76, x + 0.86, 1.80, 3.00, 0.12), (x - 0.80, x + 0.80, 1.80, 1.90, 0.12),
                     (x - 0.80, x + 0.80, 2.90, 3.00, 0.12)], 'white')
            m.box(x, s * 13.90, 1.76, 1.80, 0.20, 0.08, 'concrete', bevel=0)

    # ---- back (-X, wall at x = -13.4): loading door, service door, windows.
    # Roll-up loading door with horizontal slats and a concrete apron.
    m.panes((-13.4, 0, 0), (-1, 0), [(-7.2, -3.2, 0.14, 3.50, 0.05)], 'steel')
    slats = [(-7.2, -3.2, z, z + 0.05, 0.08) for z in (0.70, 1.26, 1.82, 2.38, 2.94)]
    slats += [(-7.28, -7.18, 0.14, 3.50, 0.10), (-3.22, -3.12, 0.14, 3.50, 0.10),
              (-7.2, -3.2, 3.42, 3.50, 0.10)]
    m.panes((-13.4, 0, 0), (-1, 0), slats, 'trim')
    m.box(-13.45, -5.2, 0.17, 0.10, 4.40, 0.06, 'concrete', bevel=0)
    # Service door with a wall light and a step.
    m.panes((-13.4, 0, 0), (-1, 0), [(6.7, 8.3, 0.14, 2.45, 0.05)], 'steel')
    m.panes((-13.4, 0, 0), (-1, 0),
            [(6.64, 6.72, 0.14, 2.45, 0.10), (8.28, 8.36, 0.14, 2.45, 0.10),
             (6.7, 8.3, 2.37, 2.45, 0.10), (7.46, 7.54, 0.14, 2.45, 0.08)],
            'white')
    m.box(-13.47, 7.32, 1.05, 0.05, 0.05, 0.45, 'steel', bevel=0)
    m.box(-13.44, 7.5, 2.62, 0.12, 0.50, 0.12, 'trim', bevel=0)     # wall light
    m.box(-13.45, 7.5, 0.17, 0.10, 1.90, 0.06, 'concrete', bevel=0)
    # High windows along the back.
    for c in (-11.0, 0.5, 11.5):
        m.panes((-13.4, 0, 0), (-1, 0), [(c - 0.90, c + 0.90, 3.50, 4.35, 0.02)], 'trim')
        m.panes((-13.4, 0, 0), (-1, 0), [(c - 0.90, c + 0.90, 3.50, 4.35, 0.04)], 'glass')
        m.panes((-13.4, 0, 0), (-1, 0),
                [(c - 0.96, c - 0.86, 3.50, 4.35, 0.10), (c - 0.04, c + 0.04, 3.50, 4.35, 0.10),
                 (c + 0.86, c + 0.96, 3.50, 4.35, 0.10), (c - 0.90, c + 0.90, 3.50, 3.60, 0.10),
                 (c - 0.90, c + 0.90, 4.25, 4.35, 0.10)], 'white')
    for y in (-12.8, 12.8):
        m.box(-13.44, y, 2.40, 0.12, 0.12, 4.80, 'steel', bevel=0)  # downspout

    # Roof units and vent stacks, kept below the parapet top.
    for x, y in ((-7.0, -6.0), (-7.0, 5.0), (5.0, 0.0)):
        m.box(x, y, 5.02, 3.00, 2.00, 0.24, 'steel', bevel=0)
        m.box(x, y, 5.16, 2.00, 1.30, 0.04, 'trim', bevel=0)
    for x, y in ((8.0, -9.0), (8.0, 9.0)):
        m.rod((x, y, 4.90), (x, y, 5.14), 0.14, 'steel', seg=10)
        m.box(x, y, 5.17, 0.44, 0.44, 0.06, 'trim', bevel=0)
