"""Two-storey wooden frame house, gable side to the street (+X)."""


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # Window / door built out of thin bars from the wall face. a = out from the
    # wall, b = along the wall, c = up from the base. Glass sits about 5 cm
    # behind the front of the white frame.
    def window(x, y, z, w=1.1, h=1.5, normal=(1, 0), door=False):
        nx, ny = normal

        def bar(a, b, c, d, along, height, mat):
            dx, dy = (d, along) if nx else (along, d)
            box(x + nx * a - ny * b, y + ny * a + nx * b, z + c + height / 2, dx, dy, height, mat)

        if door:
            bar(.015, 0, 0, .05, w, h, 'wood')                       # door leaf
            bar(.045, 0, .12, .02, w - .3, h * .36, 'trim')          # lower inset
            bar(.03, 0, h * .54, .04, w - .24, h * .34, 'glass')     # small upper window
            bar(.065, -w / 2 + .2, h * .48, .06, .06, .06, 'trim')    # knob
        else:
            bar(.015, 0, 0, .04, w, h, 'trim')                       # dark backing
            bar(.05, 0, .07, .03, w - .16, h - .14, 'glass')         # glass, 5 cm back
            bar(.055, 0, h / 2, .07, w - .12, .06, 'white')          # meeting rail of the two sashes
            if w > 1.4:
                bar(.06, 0, 0, .12, .14, h, 'white')                 # post between a pair of windows
        for s in (-1, 1):
            bar(.06, s * (w / 2 - .06), 0, .12, .12, h, 'white')     # jambs
        bar(.06, 0, h - .06, .12, w, .12, 'white')                   # head
        bar(.08, 0, -.06, .16, w + .16, .12, 'white')                # sill

    # Foundation and main block: x -5.5..3.4, y +-3.3, walls z .5..5.6.
    box(-1.05, 0, .25, 9.1, 6.7, .5, 'concrete')
    box(-1.05, 0, 3.05, 8.9, 6.6, 5.1, 'siding')
    for sx in (-5.5, 3.4):                                          # white corner boards
        for sy in (-3.3, 3.3):
            box(sx, sy, 3.05, .24, .24, 5.1, 'white')
    for s in (-1, 1):                                               # frieze under eaves
        box(-1.05, s * 3.32, 5.55, 8.9, .06, .12, 'white')
    box(3.42, 0, 5.55, .06, 6.6, .12, 'white')
    box(-5.52, 0, 5.55, .06, 6.6, .12, 'white')

    # Clapboard: the lower edge of every board stands out a little and throws a thin shadow.
    for k in range(1, 32):
        z = .5 + k * .16
        for s in (-1, 1):
            box(-1.05, s * 3.306, z, 8.8, .03, .022, 'siding')
            box(3.406 if s > 0 else -5.506, 0, z, .03, 6.5, .022, 'siding')

    # Gable triangles in siding, ridge along X at z = 8.0.
    for gx in (3.4, -5.5):
        m.sheet([(gx, -3.3, 5.6), (gx, 3.3, 5.6), (gx, 0, 8.0)], .12, 'siding')
        for k in range(1, 13):                                      # clapboard edges on the gable
            z = 5.7 + k * .16
            box(3.466 if gx > 0 else -5.566, 0, z, .03, 2 * 3.3 * (8.0 - z) / 2.4 - .1, .022, 'siding')

    # Steep shingle roof, .35 overhang on all sides.
    for s in (-1, 1):
        m.sheet([(3.75, s * 3.65, 5.45), (-5.85, s * 3.65, 5.45),
                 (-5.85, 0, 8.0), (3.75, 0, 8.0)], .12, 'shingle')

    # White rake boards on the roof edge, following both gable slopes, and gutters along the eaves.
    for x in (3.775, -5.875):
        for s in (-1, 1):
            m.sheet([(x, 0, 8.04), (x, s * 3.68, 5.47), (x, s * 3.68, 5.27), (x, 0, 7.83)], .05, 'white')
    for s in (-1, 1):
        box(-1.05, s * 3.70, 5.42, 9.5, .10, .10, 'white')

    window(3.455, 0, 6.35, .75, .85)                                # attic windows
    window(-5.555, 0, 6.35, .75, .85, (-1, 0))

    # Brick chimney just behind the ridge, with a stepped cap and a clay pot.
    box(-1.4, -.45, 7.55, .62, .62, 2.1, 'brick')
    box(-1.4, -.45, 8.60, .74, .74, .10, 'brick')
    box(-1.4, -.45, 8.67, .66, .66, .06, 'concrete')

    # Front windows: door on the left (+Y), wide double window beside it,
    # two tall double-hung windows upstairs.
    window(3.4, 2.05, .5, 1.0, 2.2, door=True)
    window(3.4, -1.0, 1.1, 2.1, 1.55)
    window(3.4, 1.55, 3.85, 1.0, 1.5)
    window(3.4, -1.55, 3.85, 1.0, 1.5)

    # Three windows on each long side, each floor, upper row offset.
    for s in (-1, 1):
        for xx in (-4.4, -1.4, 1.4):
            window(xx, s * 3.3, 1.1, 0.95, 1.5, (0, s))
        for xx in (-3.7, -.5, 2.2):
            window(xx, s * 3.3, 3.7, 0.95, 1.5, (0, s))

    # Back: door and two windows per floor.
    window(-5.5, 0, .5, 1.0, 2.15, (-1, 0), door=True)
    for s in (-1, 1):
        window(-5.5, s * 2.2, 1.1, 0.95, 1.5, (-1, 0))
        window(-5.5, s * 2.0, 3.7, 0.95, 1.5, (-1, 0))

    # Front porch: floor at z = .5, x 3.4..5.3, whole width.
    box(4.35, 0, .42, 1.9, 7.5, .16, 'concrete')
    for i, top in enumerate((.38, .28, .18, .08)):                   # four steps in front of the door
        box(5.36 + i * .15, 2.05, top / 2, .16, 1.5, top, 'concrete')
    for py in (-3.55, -1.15, 1.15, 3.55):                           # four square white posts
        box(5.15, py, 1.72, .18, .18, 2.44, 'white')
        box(5.15, py, 2.97, .24, .24, .08, 'white')
    box(5.15, 0, 2.88, .14, 7.3, .14, 'white')                       # front beam

    def rail(x, y0, y1, along_y=True):
        mid = (y0 + y1) / 2
        length = abs(y1 - y0)
        if along_y:
            box(x, mid, 1.02, .07, length, .07, 'white')
            box(x, mid, .66, .06, length, .06, 'white')
            n = max(1, int(length / .38))
            for i in range(1, n):
                box(x, y0 + length * i / n, .84, .05, .05, .36, 'white')
        else:
            box(mid, x, 1.02, length, .07, .07, 'white')
            box(mid, x, .66, length, .06, .06, 'white')
            n = max(1, int(length / .38))
            for i in range(1, n):
                box(y0 + length * i / n, x, .84, .05, .05, .36, 'white')

    rail(5.15, -3.55, .85)                                          # front rails, gap at the steps
    rail(5.15, 2.95, 3.55)
    rail(-3.55, 3.5, 5.05, along_y=False)
    rail(3.55, 3.5, 5.05, along_y=False)

    # Low hipped porch roof leaning against the house, z 2.95 to 3.62, with a white ceiling.
    m.sheet([(3.36, -2.9, 3.62), (3.36, 2.9, 3.62), (5.46, 3.78, 2.95), (5.46, -3.78, 2.95)], .09, 'shingle')
    for s in (-1, 1):
        m.sheet([(3.36, s * 2.9, 3.62), (3.36, s * 3.78, 2.95), (5.46, s * 3.78, 2.95)], .09, 'shingle')
    box(4.4, 0, 2.90, 2.0, 7.4, .05, 'white')
    box(5.42, 0, 2.86, .08, 7.56, .14, 'white')
    for s in (-1, 1):
        box(4.35, s * 3.74, 2.86, 2.18, .06, .14, 'white')

    # Small back porch with a door.
    box(-5.68, 0, .42, .36, 3.0, .16, 'concrete')
    for py in (-1.25, 1.25):
        box(-5.75, py, 1.64, .16, .16, 2.30, 'white')
    box(-5.65, 0, 2.80, .5, 3.2, .1, 'shingle')
