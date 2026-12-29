"""Two-storey brick apartment block, front to +X. All openings are m.panes()."""


def build(m):
    # ---- main block: x -9.2..8.6, y -19.8..19.8, brick to z 5.7, parapet to 6.0.
    m.box(-0.3, 0, 0.07, 18.1, 39.9, 0.14, 'concrete', bevel=0)       # plinth
    m.box(-0.3, 0, 2.85, 17.8, 39.6, 5.7, 'brick', bevel=0)          # walls x -9.2..8.6
    m.box(-0.3, 0, 5.75, 17.4, 39.2, 0.10, 'trim', bevel=0)          # roof slab, hidden
    # Parapet (brick) with a concrete coping, outer faces flush with the walls.
    for x in (8.475, -9.075):
        m.box(x, 0, 5.85, 0.25, 39.6, 0.30, 'brick', bevel=0)
        m.box(x, 0, 6.05, 0.35, 39.85, 0.10, 'concrete', bevel=0)
    for s in (1, -1):
        m.box(-0.3, s * 19.675, 5.85, 17.8, 0.25, 0.30, 'brick', bevel=0)
        m.box(-0.3, s * 19.675, 6.05, 17.8, 0.35, 0.10, 'concrete', bevel=0)
    # Thin concrete band at the floor line, proud of every wall.
    m.box(8.63, 0, 3.0, 0.06, 39.6, 0.20, 'concrete', bevel=0)
    m.box(-9.23, 0, 3.0, 0.06, 39.6, 0.20, 'concrete', bevel=0)
    for s in (1, -1):
        m.box(-0.3, s * 19.83, 3.0, 17.8, 0.06, 0.20, 'concrete', bevel=0)

    # ---- window / glass-unit helpers (depths <= .04, so panes() stays flat).
    def glass_unit(at, face, u, w, z0, z1, rail=None):
        a, b = u - w / 2, u + w / 2
        m.panes(at, face, [(a, b, z0, z1, 0.015)], 'trim')
        m.panes(at, face, [(a, b, z0, z1, 0.03)], 'glass')
        frame = [(a - 0.05, a + 0.05, z0, z1, 0.04), (b - 0.05, b + 0.05, z0, z1, 0.04),
                 (a, b, z1 - 0.10, z1, 0.04), (a, b, z0, z0 + 0.10, 0.04),
                 (u - 0.04, u + 0.04, z0, z1, 0.04)]
        if rail is not None:
            frame.append((a, b, rail, rail + 0.10, 0.04))
        m.panes(at, face, frame, 'white')

    def win(at, face, u, w, z0, z1):
        glass_unit(at, face, u, w, z0, z1, rail=(z0 + z1) / 2 - 0.05 if z1 - z0 > 1.6 else None)

    FRONT, BACK = (8.6, 0, 0), (-9.2, 0, 0)
    WYS = (-18.2, -12.6, -7.4, -1.8, 1.8, 7.4, 12.6, 18.2)   # eight windows a storey
    MORE = (-15.4, -4.6, 4.6, 15.4)

    # ---- front (+X): windows on both storeys, entrances at y = +/-10.
    for z0, z1 in ((0.9, 2.2), (3.6, 4.9)):
        for u in WYS + (MORE if z0 < 1 else ()):            # upstairs the balconies are there
            win(FRONT, (1, 0), u, 1.8, z0, z1)
            m.box(8.68, u, z0 - 0.05, 0.16, 2.0, 0.10, 'concrete', bevel=0)   # sill
    for s in (1, -1):
        ey = s * 10.0
        # Glass door towards the centre, side glass towards the end.
        glass_unit(FRONT, (1, 0), ey - s * 0.7, 1.2, 0.0, 2.3, rail=1.15)
        glass_unit(FRONT, (1, 0), ey + s * 0.8, 1.2, 0.0, 2.3)
        win(FRONT, (1, 0), ey, 1.4, 3.5, 5.3)                       # tall stair window
        # Flat concrete canopy, 1.2 deep, on two steel bracket rods.
        m.box(9.2, ey, 2.61, 1.2, 3.4, 0.12, 'concrete', bevel=0)
        for dy in (-1.4, 1.4):
            m.rod((8.62, ey + dy, 2.35), (9.75, ey + dy, 2.55), 0.03, 'steel', seg=8)
        m.box(9.0, ey, 0.06, 0.8, 3.2, 0.12, 'concrete', bevel=0)   # step

    # ---- front upper balconies at y = +/-4.6 and +/-15.4, glass door behind.
    for s in (1, -1):
        for cy in (s * 4.6, s * 15.4):
            glass_unit(FRONT, (1, 0), cy, 1.3, 3.15, 5.15, rail=4.1)
            m.box(9.05, cy, 3.075, 0.9, 2.6, 0.15, 'concrete', bevel=0)   # slab
            # Trim railing: top and bottom rails with balusters between, ~.15 apart.
            items = [(cy - 1.3, cy + 1.3, 4.12, 4.18, 0.03), (cy - 1.3, cy + 1.3, 3.32, 3.38, 0.03)]
            yy = cy - 1.2
            while yy <= cy + 1.201:
                items.append((yy - 0.025, yy + 0.025, 3.38, 4.12, 0.025))
                yy += 0.15
            m.panes((9.5, 0, 0), (1, 0), items, 'trim')
            for ss in (1, -1):
                side = [(8.6, 9.5, 4.12, 4.18, 0.03), (8.6, 9.5, 3.32, 3.38, 0.03)]
                xx = 8.7
                while xx <= 9.401:
                    side.append((xx - 0.025, xx + 0.025, 3.38, 4.12, 0.025))
                    xx += 0.15
                m.panes((0, cy + ss * 1.3, 0), (0, ss), side, 'trim')

    # ---- back (-X): same windows, no balconies, two plain white doors.
    for z0, z1 in ((0.9, 2.2), (3.6, 4.9)):
        for u in WYS + MORE:
            win(BACK, (-1, 0), u, 1.8, z0, z1)
            m.box(-9.28, u, z0 - 0.05, 0.16, 2.0, 0.10, 'concrete', bevel=0)   # sill
    for s in (1, -1):
        ey = s * 10.0
        win(BACK, (-1, 0), ey, 1.4, 3.5, 5.3)                       # window over the door
        m.panes(BACK, (-1, 0), [(ey - 0.55, ey + 0.55, 0.0, 2.2, 0.03)], 'white')
        m.panes(BACK, (-1, 0), [(ey - 0.60, ey - 0.50, 0.0, 2.2, 0.04),
                                (ey + 0.50, ey + 0.60, 0.0, 2.2, 0.04),
                                (ey - 0.55, ey + 0.55, 2.10, 2.2, 0.04)], 'trim')
        m.box(-9.27, ey - s * 0.35, 1.05, 0.05, 0.06, 0.40, 'steel', bevel=0)  # handle

    # ---- sides: three windows per storey on each side.
    for s in (1, -1):
        for z0, z1 in ((0.9, 2.2), (3.6, 4.9)):
            for u in (-6.5, -0.3, 5.5):
                win((0, s * 19.8, 0), (0, s), u, 1.8, z0, z1)
                m.box(u, s * 19.88, z0 - 0.05, 2.0, 0.16, 0.10, 'concrete', bevel=0)   # sill

    # ---- four air-conditioner boxes on the roof, top at z 6.6.
    for x, y in ((-6.0, -12.0), (-6.0, 12.0), (3.5, -5.5), (3.5, 5.5)):
        m.box(x, y, 6.175, 1.8, 1.3, 0.75, 'steel', bevel=0)
        m.box(x, y, 6.565, 1.1, 0.9, 0.06, 'trim', bevel=0)
