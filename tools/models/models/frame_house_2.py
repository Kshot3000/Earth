"""Foursquare wooden house, c.1915, 12 x 8.4 x 9.2, hipped roof."""


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # Window / door from thin bars, as in frame_house. Glass 5 cm behind
    # the front of the white frame. w > 2 splits into three parts.
    def window(x, y, z, w=1.1, h=1.5, normal=(1, 0), door=False):
        nx, ny = normal

        def bar(a, b, c, d, along, height, mat):
            dx, dy = (d, along) if nx else (along, d)
            box(x + nx * a - ny * b, y + ny * a + nx * b, z + c + height / 2, dx, dy, height, mat)

        if door:
            bar(.015, 0, 0, .05, w, h, 'wood')
            bar(.045, 0, .12, .02, w - .3, h * .36, 'trim')
            bar(.03, 0, h * .54, .04, w - .24, h * .34, 'glass')
            bar(.065, -w / 2 + .2, h * .48, .06, .06, .06, 'trim')
        else:
            bar(.015, 0, 0, .04, w, h, 'trim')
            bar(.05, 0, .07, .03, w - .16, h - .14, 'glass')
            bar(.055, 0, h / 2, .07, w - .12, .06, 'white')
            if w > 2.0:
                for off in (-w / 6, w / 6):
                    bar(.06, off, 0, .12, .14, h, 'white')
            elif w > 1.4:
                bar(.06, 0, 0, .12, .14, h, 'white')
        for s in (-1, 1):
            bar(.06, s * (w / 2 - .06), 0, .12, .12, h, 'white')
        bar(.06, 0, h - .06, .12, w, .12, 'white')
        bar(.08, 0, -.06, .16, w + .16, .12, 'white')

    # Foundation and main block: x -4.3..4.3, y +-3.8, walls z .6..6.0.
    box(0, 0, .30, 8.6, 7.6, .60, 'concrete')
    box(0, 0, 3.30, 8.6, 7.6, 5.40, 'siding')
    for sx in (-4.3, 4.3):
        for sy in (-3.8, 3.8):
            box(sx, sy, 3.30, .24, .24, 5.40, 'white')          # corner boards
    for s in (-1, 1):                                            # frieze under eaves
        box(0, s * 3.84, 5.93, 8.6, .06, .12, 'white')
        box(s * 4.34, 0, 5.93, .06, 7.6, .12, 'white')

    # Clapboard: the lower edge of every board stands out a little. Window backs stand out further.
    for k in range(1, 33):
        z = .6 + k * .16
        for s in (-1, 1):
            box(0, s * 3.806, z, 8.5, .03, .022, 'siding')
            box(s * 4.306, 0, z, .03, 7.5, .022, 'siding')

    # Hipped roof: eaves z 5.90 at x +-4.8, y +-4.3; ridge x -2..2, z 8.40.
    m.sheet([(4.8, -4.3, 5.90), (4.8, 4.3, 5.90), (2.0, 0, 8.40)], .12, 'shingle')
    m.sheet([(-4.8, 4.3, 5.90), (-4.8, -4.3, 5.90), (-2.0, 0, 8.40)], .12, 'shingle')
    m.sheet([(4.8, 4.3, 5.90), (-4.8, 4.3, 5.90), (-2.0, 0, 8.40), (2.0, 0, 8.40)], .12, 'shingle')
    m.sheet([(-4.8, -4.3, 5.90), (4.8, -4.3, 5.90), (2.0, 0, 8.40), (-2.0, 0, 8.40)], .12, 'shingle')
    box(0, 0, 8.42, 4.2, .18, .08, 'shingle')                      # ridge roll
    for s in (-1, 1):                                              # eaves boards + gutters
        box(0, s * 4.32, 5.86, 9.6, .08, .12, 'white')
        box(0, s * 4.38, 5.80, 9.6, .06, .08, 'white')
        box(s * 4.82, 0, 5.86, .08, 8.6, .12, 'white')
        box(s * 4.88, 0, 5.80, .06, 8.6, .08, 'white')

    # Hipped dormer that grows out of the front slope, with two windows.
    box(3.10, 0, 7.00, 1.60, 2.30, 1.40, 'siding')
    for k in range(6):
        box(3.906, 0, 6.76 + k * .16, .03, 2.2, .022, 'siding')
    for s in (-1, 1):
        box(3.90, s * 1.12, 7.15, .10, .14, 1.05, 'white')
        window(3.90, s * .50, 6.80, .84, .82)
        m.sheet([(4.18, s * 1.42, 7.66), (2.45, s * 1.42, 7.66), (2.15, 0, 8.16), (3.25, 0, 8.16)], .08, 'shingle')
        box(3.30, s * 1.42, 7.60, 1.76, .06, .12, 'white')
    m.sheet([(4.18, -1.42, 7.66), (4.18, 1.42, 7.66), (3.25, 0, 8.16)], .08, 'shingle')
    box(4.18, 0, 7.60, .06, 2.86, .12, 'white')

    # Brick chimney on the right side (-Y), up to z 9.2.
    box(2.0, -2.6, 6.10, .65, .65, 6.20, 'brick')
    box(2.0, -2.6, 9.16, .78, .78, .08, 'concrete')

    # Front: door on the right (-Y), wide three-part window on the left.
    window(4.30, -2.2, .60, 1.0, 2.20, door=True)
    window(4.30, 1.30, 1.10, 2.40, 1.50)
    window(4.30, 2.0, 3.70, 1.0, 1.50)
    window(4.30, -2.0, 3.70, 1.0, 1.50)
    # Back: door in the middle, two windows a side per floor.
    window(-4.30, 0, .60, 1.0, 2.15, (-1, 0), door=True)
    for s in (-1, 1):
        window(-4.30, s * 2.2, 1.10, .95, 1.50, (-1, 0))
        window(-4.30, s * 2.2, 3.70, .95, 1.50, (-1, 0))
    # Long sides, three windows a side per floor (upper row offset).
    for s in (-1, 1):
        for xx in (-2.2, .2, 2.6):
            window(xx, s * 3.80, 3.70, .95, 1.50, (0, s))
        if s < 0:
            for xx in (-3.05, 0, 3.05):
                window(xx, s * 3.80, 1.10, .95, 1.50, (0, s))
    # Shallow square bay on the ground floor of the left (+Y) side.
    box(-.40, 3.95, .30, 2.50, .60, .60, 'concrete')
    box(-.40, 3.95, 1.80, 2.40, .50, 2.40, 'siding')          # front face y 4.20
    m.sheet([(-1.20, 3.80, 3.42), (.40, 3.80, 3.42), (.95, 4.42, 3.04), (-1.75, 4.42, 3.04)], .08, 'shingle')
    for x0, x1 in ((.40, .95), (-1.20, -1.75)):
        m.sheet([(x0, 3.80, 3.42), (x1, 3.80, 3.04), (x1, 4.42, 3.04)], .08, 'shingle')
    box(-.40, 4.10, 2.97, 2.68, .60, .10, 'white')                 # eaves of the bay
    for k in range(1, 15):
        box(-.40, 4.206, .6 + k * .16, 2.36, .03, .022, 'siding')
    for sx in (-1.60, .80):
        box(sx, 4.18, 1.78, .12, .10, 2.36, 'white')
    for xx in (-3.0, 2.6):
        window(xx, 3.80, 1.10, .95, 1.50, (0, 1))
    for xx in (-1.15, -.40, .35):
        window(xx, 4.20, 1.20, .60, 1.30, (0, 1))

    # Full-width front porch, 2.2 deep: brick piers, three thick posts.
    box(5.40, 0, .45, 2.20, 7.80, .20, 'concrete')
    box(5.35, 0, .20, 1.95, 7.40, .40, 'trim')                      # dark space under the porch
    for py in (-3.55, 0, 3.55):
        box(6.22, py, .60, .52, .52, 1.20, 'brick')
        box(6.22, py, 1.23, .60, .60, .08, 'concrete')
        box(6.22, py, 1.98, .30, .30, 1.46, 'white')
        box(6.22, py, 2.68, .40, .40, .10, 'white')
    box(6.22, 0, 2.80, .26, 7.60, .20, 'white')                     # front beam
    for s in (-1, 1):
        box(5.25, s * 3.67, 2.80, 1.95, .26, .20, 'white')

    def rail(x, y0, y1, along_y=True):
        mid = (y0 + y1) / 2
        length = abs(y1 - y0)
        if along_y:
            box(x, mid, 1.08, .07, length, .07, 'white')
            box(x, mid, .78, .06, length, .06, 'white')
            n = max(1, int(length / .38))
            for i in range(1, n):
                box(x, y0 + length * i / n, .87, .05, .05, .36, 'white')
        else:
            box(mid, x, 1.08, length, .07, .07, 'white')
            box(mid, x, .78, length, .06, .06, 'white')
            n = max(1, int(length / .38))
            for i in range(1, n):
                box(y0 + length * i / n, x, .87, .05, .05, .36, 'white')

    rail(6.22, -1.45, -.20)
    rail(6.22, .20, 3.35)
    rail(-3.67, 4.35, 6.0, along_y=False)
    rail(3.67, 4.35, 6.0, along_y=False)
    # Brick steps on the right side (-Y), in front of the door.
    for i, top in enumerate((.41, .28, .14)):
        box(6.62 + i * .27, -2.2, top / 2, .28, 1.40, top, 'brick')
        box(6.63 + i * .27, -2.2, top, .30, 1.46, .04, 'concrete')

    # Hipped porch roof leaning against the house, z 2.98 to 3.56, with a white ceiling.
    m.sheet([(4.28, -3.0, 3.56), (4.28, 3.0, 3.56), (6.72, 4.08, 2.98), (6.72, -4.08, 2.98)], .08, 'shingle')
    for s in (-1, 1):
        m.sheet([(4.28, s * 3.0, 3.56), (4.28, s * 4.08, 2.98), (6.72, s * 4.08, 2.98)], .08, 'shingle')
        box(5.50, s * 4.08, 2.92, 2.44, .07, .14, 'white')
    box(6.72, 0, 2.92, .07, 8.22, .14, 'white')
    box(5.50, 0, 2.89, 2.40, 8.10, .04, 'white')

    # Small back porch: slab, two posts, flat roof, three brick steps.
    box(-4.50, 0, .35, .50, 2.60, .30, 'concrete')
    for py in (-.55, .55):
        box(-4.65, py, 1.60, .14, .14, 2.20, 'white')
    box(-4.55, 0, 2.78, .70, 1.50, .08, 'shingle')
    box(-4.84, 0, .19, .16, 1.50, .38, 'brick')
    box(-4.99, 0, .12, .16, 1.50, .24, 'brick')
    box(-5.14, 0, .05, .16, 1.50, .10, 'brick')
