"""Main Street brick shop with a sheltered entry and upper apartment."""


def build(m):
    def block(x, y, z, d, w, h, mat):
        m.box(x, y, z, d, w, h, mat, bevel=0)

    def sash(x, y, z, w, h, side=1, shop=False):
        def bar(offset, dy, dz, depth, width, height, mat):
            block(x + side * offset, y + dy, z + dz, depth, width, height, mat)

        bar(.01, 0, 0, .04, w, h, 'trim')
        bar(.04, 0, 0, .04, w - .08, h - .08, 'glass')
        for s in (-1, 1):
            bar(.065, s * (w / 2 - .04), 0, .15, .09, h, 'wood')
            bar(.075, 0, s * h / 2, .18, w + .22, .13, 'cream_brick')
        bar(.088, 0, h * .22, .082, w - .12, .07, 'wood')
        bar(.078, 0, 0, .075, .05, h - .1, 'wood')
        if shop:
            for s in (-1, 1):
                bar(.078, s * w / 4, h * .35, .075, .045, h * .25, 'wood')

    block(-.58, 0, 3.96, 16.84, 7.8, 7.92, 'brick')
    block(8.31, 0, 5.55, .96, 7.78, 4.76, 'brick')
    block(8.32, 0, .055, 1.28, 7.9, .11, 'concrete')
    for s in (-1, 1):
        block(8.3, s * 2.34, 1.64, .95, 3.1, 3.11, 'brick')
        block(8.33, s * 2.35, .27, 1.2, 3.12, .36, 'concrete')
        sash(8.775, s * 2.18, 1.79, 2.55, 2.57, shop=True)
        block(8.79, s * 3.68, 3.97, .22, .4, 7.7, 'brick')
        for z in (.41, 3.19, 4.19, 7.44):
            block(8.83, s * 3.68, z, .28, .48, .18, 'cream_brick')
    sash(7.84, 0, 1.64, 1.38, 2.96)
    # Recessed entrance with a pull mounted through the glazing.
    for z in (.99, 1.37):
        m.rod((7.885, -.16, z), (7.98, -.16, z), .014, 'trim')
    m.rod((7.98, -.16, .94), (7.98, -.16, 1.42), .021, 'cream_brick')

    # Blank fascia between projecting courses.
    block(8.82, 0, 3.69, .1, 6.98, .86, 'trim')
    for z in (3.24, 4.14):
        block(8.88, 0, z, .21, 7.02, .12, 'cream_brick')
    for y in (-2.27, 0, 2.27):
        sash(8.79, y, 5.83, 1.28, 2.28)
        sash(-9, y, 5.83, 1.14, 2.1, -1)
        sash(-9, y, 1.4 if y == 0 else 2, 1.14, 2.6 if y == 0 else 1.4, -1)

    # Corbels, stone coping and a low perimeter parapet.
    for i in range(-8, 9):
        block(8.87, i * .41, 7.61, .22, .18, .34, 'cream_brick')
    block(8.84, 0, 7.83, .32, 7.98, .18, 'cream_brick')
    block(-.1, 0, 7.93, 17.74, 7.74, .06, 'shingle')
    for s in (-1, 1):
        block(-.1, s * 3.8, 8.1, 17.8, .2, .4, 'brick')
        block(-.1, s * 3.8, 8.39, 17.84, .4, .22, 'concrete')
        block(-.1 + s * 8.79, 0, 8.11, .22, 7.54, .42, 'brick')
        block(-.1 + s * 8.79, 0, 8.4, .34, 7.26, .2, 'concrete')
        # Party walls with shallow structural piers and a continuous plinth.
        block(-.1, s * 3.91, .21, 17.68, .1, .42, 'concrete')
        for x in (-8.62, -4.36, 0, 4.36, 8.56):
            block(x, s * 3.92, 4.36, .42, .14, 7.92, 'brick')
            block(x, s * 3.93, 7.78, .49, .14, .16, 'cream_brick')

    for x in (-5, -2):
        block(x, 1.9, 8.09, .86, .76, .28, 'concrete')
        block(x, 1.9, 8.29, .68, .58, .16, 'trim')
        block(x, 1.9, 8.4, .94, .84, .09, 'shingle')
