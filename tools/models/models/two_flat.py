"""Brick two-flat with stacked square bays and a double porch."""


def build(m):
    def box(x, y, z, d, w, h, mat):
        m.box(x, y, z, d, w, h, mat, bevel=0)

    def window(x, y, z, w=1.1, h=1.52, normal=(1, 0), door=False):
        nx, ny = normal

        def bar(a, b, c, d, width, height, mat):
            dx, dy = (d, width) if nx else (width, d)
            box(x + nx * a - ny * b, y + ny * a + nx * b, z + c, dx, dy, height, mat)

        bar(.01, 0, 0, .04, w, h, 'wood' if door else 'trim')
        bar(.04, 0, h * .18 if door else 0, .04, w - .16,
            h * .46 if door else h - .1, 'glass')
        for s in (-1, 1):
            bar(.06, s * (w / 2 - .04), 0, .14, .085, h, 'white')
            bar(.07, 0, s * h / 2, .17, w + .08, .1, 'concrete')
        if door:
            bar(.06, w * .34, -.28, .09, .06, .2, 'trim')
        else:
            bar(.07, 0, .06, .06, w - .14, .055, 'white')
            bar(.066, 0, h / 4, .054, .04, h / 2, 'white')

    box(-1.32, 0, .48, 12.04, 7.26, .96, 'concrete')
    box(-1.32, 0, 4.77, 12, 7.22, 7.66, 'brick')
    box(5.4, -1.8, .49, 1.46, 3.24, .98, 'concrete')
    box(5.38, -1.8, 4.66, 1.44, 3.18, 7.4, 'brick')
    box(5.39, 1.65, .47, 1.46, 3.69, .94, 'concrete')
    for i in range(5):
        h = .18 * (i + 1)
        box(7.37 - .28 * i, 1.78, h / 2, .30, 1.86, h, 'concrete')

    for floor in (1.08, 4.72):
        z = floor + 1.84
        for y in (-2.73, -1.8, -.87):
            window(6.1, y, z, .84, 2.05)
        for s in (-1, 1):
            window(5.43, -1.8 + s * 1.59, z, .93, 2.05, (0, s))
            for x in (-5.95, -4.26, -.85, 2.8):
                window(x, s * 3.61, z, 1.1, 1.92, (0, s))
        for y in (-2.38, 0, 2.38):
            window(-7.32, y, z, 1.25, 1.92, (-1, 0))

        # Deep porch decks share a stone course with the projecting bay.
        box(5.44, 1.715, floor - .09, 1.57, 3.71, .18, 'concrete')
        box(5.42, -1.8, floor - .1, 1.55, 3.36, .19, 'concrete')
        window(4.68, 1.78, floor + 1.28, 1.24, 2.52, door=True)
        for y in (.31, 3.25):
            box(5.9, y, floor + 1.76, .41, .41, 3.56, 'brick')
            for dz in (.15, 3.34):
                box(5.9, y, floor + dz, .49, .49, .19, 'concrete')
            box(5.2, y, floor + .48, 1.06, .17, .98, 'brick')
            box(5.2, y, floor + 1, 1.06, .23, .1, 'concrete')
        if floor > 2:
            box(5.91, 1.78, floor + 1.03, .14, 2.56, .11, 'wood')
            for i in range(13):
                box(5.91, .64 + i * .19, floor + .5, .06, .06, 1.02, 'trim')

    box(5.41, 0, 8.46, 1.52, 7.2, .6, 'brick')
    box(-.59, 0, 8.71, 13.4, 7.1, .26, 'shingle')
    for s in (-1, 1):
        box(-.59, s * 3.55, 9.06, 13.54, .22, .5, 'brick')
        box(-.59, s * 3.55, 9.38, 13.62, .36, .18, 'concrete')
        box(-.59 + s * 6.67, 0, 9.07, .21, 6.96, .52, 'brick')
        box(-.59 + s * 6.67, 0, 9.4, .32, 6.84, .2, 'concrete')
    for z, depth in ((8.34, .28), (8.86, .43)):
        box(6.17, 0, z, depth, 7.6, .18, 'concrete')
        for s in (-1, 1):
            box(5.81, s * 3.68, z, .53, .2, .15, 'concrete')
    for i in range(-8, 9):
        box(6.18, .43 * i, 8.6, .31, .19, .36, 'wood')

    for s in (-1, 1):
        for x in (-5.1, -.85, 2.8):
            window(x, s * 3.63, .5, 1.16, .46, (0, s))
        y = 1.78 + s * .84
        for x, base in ((7.37, .18), (6.25, .9)):
            box(x, y, base + .44, .07, .07, .92, 'trim')
        m.rod((7.42, y, 1.04), (6.24, y, 1.78), .047, 'trim', seg=8)

    # Inset panels below the upper bay and shaded porch lights.
    for y in (-2.73, -1.8, -.87):
        for s in (-1, 1):
            box(6.13, y + s * .33, 5.1, .09, .09, .42, 'wood')
            box(6.125, y, 5.1 + s * .17, .08, .6, .08, 'wood')
    for floor in (1.08, 4.72):
        box(4.76, 2.74, floor + 2, .19, .21, .36, 'white')
        for dz in (1.81, 2.19):
            box(4.78, 2.74, floor + dz, .24, .27, .06, 'trim')
