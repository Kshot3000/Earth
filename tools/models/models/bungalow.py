"""Side-gabled bungalow with a porch under the main roof."""


def build(m):
    def box(x, y, z, d, w, h, mat):
        m.box(x, y, z, d, w, h, mat, bevel=0)

    def window(x, y, z, w=1.1, h=1.52, normal=(1, 0), door=False, shared=False):
        nx, ny = normal

        def bar(a, b, c, d, width, height, mat):
            dx, dy = (d, width) if nx else (width, d)
            box(x + nx * a - ny * b, y + ny * a + nx * b, z + c, dx, dy, height, mat)

        bar(.01, 0, 0, .04, w, h, 'wood' if door else 'trim')
        bar(.04, 0, h * .18 if door else 0, .04, w - .16,
            h * .46 if door else h - .1, 'glass')
        for s in (-1, 1):
            bar(.06, s * (w / 2 - .04), 0, .14, .085, h, 'white')
            if not shared:
                bar(.07, 0, s * h / 2, .17, w + .14, .1, 'concrete')
        if door:
            bar(.06, w * .34, -.24, .09, .06, .2, 'trim')
        else:
            bar(.07, 0, .06, .06, w - .14, .055, 'white')
            bar(.066, 0, h / 4, .054, .04, h / 2, 'white')

    box(-1.38, 0, .38, 9.48, 7.36, .76, 'concrete')
    box(-1.38, 0, 2.24, 9.44, 7.32, 3.02, 'brick')
    box(4.33, 0, .37, 2.0, 7.3, .74, 'brick')
    box(4.34, 0, .78, 2.04, 7.4, .12, 'concrete')
    for i in range(4):
        h = .168 * (i + 1)
        box(6.35 - i * .3, -1.84, h / 2, .32, 1.88, h, 'concrete')

    window(3.34, -1.84, 1.96, 1.12, 2.22, door=True)
    for y in (.22, 1.37, 2.52):
        window(3.34, y, 2.2, 1.02, shared=True)
    # Single sill and lintel across the three front lights.
    for z in (1.44, 2.96):
        box(3.41, 1.37, z, .17, 3.46, .1, 'concrete')
    for y in (-2.3, 0, 2.3):
        window(-6.1, y, 2.12, normal=(-1, 0))

    for s in (-1, 1):
        # Attic end walls under the long ridge.
        y = s * 3.585
        m.sheet([(-6.08, y, 3.73), (4.835, y, 3.73), (4.835, y, 3.85),
                 (-.5, y, 6.06)], .12, 'white')
        for x in (-4.78, -2.7, .24, 1.6):
            window(x, s * 3.66, 2.15, normal=(0, s))
        window(-.5, s * 3.645, 4.58, .88, 1.06, (0, s))
        edge = -.5 + 5.97 * s
        m.sheet([(-.5, -4, 6.1), (edge, -4, 3.65), (edge, 4, 3.65),
                 (-.5, 4, 6.1)], .16, 'shingle')
        box(edge, 0, 3.56, .12, 7.98, .17, 'white')
    box(-.5, 0, 6.12, .24, 7.99, .16, 'shingle')

    # A soffit bridges the front wall and beam under the extended gables.
    box(4.075, 0, 3.73, 1.51, 7.09, .08, 'white')
    box(4.98, 0, 3.56, .33, 7.34, .58, 'wood')
    for y in (-3.33, -.55, 3.33):
        box(4.98, y, 1.24, .6, .6, .84, 'brick')
        box(4.98, y, 1.7, .66, .66, .12, 'concrete')
        m.box(4.98, y, 2.52, .43, .43, 1.56, 'white', top=(.7, .7))

    # Shed dormer with paired casements.
    box(2.06, 0, 5.19, 1.16, 2.84, .94, 'white')
    for y in (-.63, .63):
        window(2.64, y, 5.24, 1.08, .66)
    m.sheet([(-.16, -1.62, 6), (2.93, -1.62, 5.64),
             (2.93, 1.62, 5.64), (-.16, 1.62, 6)], .13, 'shingle')
    for s in (-1, 1):
        y = s * 1.36
        m.sheet([(.15, y, 5.78), (2.6, y, 4.8), (2.6, y, 5.63),
                 (.15, y, 5.94)], .1, 'white')
        box(4.08, s * 3.33, 1.24, 1.52, .24, .84, 'brick')
        box(4.08, s * 3.33, 1.68, 1.52, .29, .09, 'concrete')
    box(4.96, 1.39, 1.22, .25, 3.31, .8, 'brick')
    box(4.96, 1.39, 1.65, .32, 3.31, .1, 'concrete')
    box(-3.32, 2.39, 5.17, .76, .67, 1.58, 'brick')
    box(-3.32, 2.39, 5.98, .87, .78, .14, 'concrete')
