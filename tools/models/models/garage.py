"""Detached one-car garage, clapboard and gable copied from frame_house."""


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
            bar(.015, 0, 0, .05, w, h, 'white')                      # door leaf
            bar(.045, 0, .20, .02, w - .42, h * .24, 'siding')       # lower panel
            bar(.038, 0, h * .46, .02, w - .36, h * .42, 'trim')     # dark behind the glass
            bar(.05, 0, h * .46, .02, w - .36, h * .42, 'glass')     # upper window
            bar(.065, -w / 2 + .2, h * .48, .06, .06, .06, 'trim')    # knob
        else:
            bar(.015, 0, 0, .04, w, h, 'trim')                       # dark backing
            bar(.05, 0, .07, .03, w - .16, h - .14, 'glass')         # glass, 5 cm back
            bar(.055, 0, h / 2, .07, w - .12, .06, 'white')          # meeting rail
            if w > 1.4:
                bar(.06, 0, 0, .12, .14, h, 'white')                 # post between a pair
        for s in (-1, 1):
            bar(.06, s * (w / 2 - .06), 0, .12, .12, h, 'white')     # jambs
        bar(.06, 0, h - .06, .12, w, .12, 'white')                   # head
        bar(.08, 0, -.06, .16, w + .16, .12, 'white')                # sill

    # Concrete slab .12 high; walls 6.0 x 4.0 from z = .12 to 2.6.
    box(0, 0, .06, 6.3, 4.3, .12, 'concrete')
    box(0, 0, 1.36, 6.0, 4.0, 2.48, 'siding')
    for sx in (-3.0, 3.0):                                          # white corner boards
        for sy in (-2.0, 2.0):
            box(sx, sy, 1.36, .24, .24, 2.48, 'white')
    for s in (-1, 1):                                               # frieze under eaves
        box(0, s * 2.02, 2.56, 6.0, .06, .12, 'white')
    box(3.02, 0, 2.56, .06, 4.0, .12, 'white')
    box(-3.02, 0, 2.56, .06, 4.0, .12, 'white')

    # Clapboard: the lower edge of every board stands out a little.
    for k in range(1, 16):
        z = .12 + k * .16
        for s in (-1, 1):
            box(0, s * 2.006, z, 5.9, .03, .022, 'siding')
            box(s * 3.004, 0, z, .03, 3.9, .022, 'siding')

    # Gable triangles in siding, ridge along X at z = 4.05.
    for gx in (3.0, -3.0):
        m.sheet([(gx, -2.0, 2.6), (gx, 2.0, 2.6), (gx, 0, 4.05)], .12, 'siding')
        for k in range(1, 9):                                      # clapboard edges on the gable
            z = 2.6 + k * .16
            w = 2 * 2.0 * (4.05 - z) / 1.45 - .1
            if w > .2:
                box(gx + (.066 if gx > 0 else -.066), 0, z, .03, w, .022, 'siding')

    # Shingle roof, .3 overhang on all sides.
    for s in (-1, 1):
        m.sheet([(3.3, s * 2.3, 2.45), (-3.3, s * 2.3, 2.45),
                 (-3.3, 0, 4.05), (3.3, 0, 4.05)], .12, 'shingle')

    # White rake boards on the roof edge, following both gable slopes.
    for x in (3.32, -3.32):
        for s in (-1, 1):
            m.sheet([(x, 0, 4.09), (x, s * 2.33, 2.49), (x, s * 2.33, 2.36), (x, 0, 3.93)], .05, 'white')

    # Front (+X): white overhead door 2.6 wide and 2.1 high, in a white
    # frame. Panels sit 6 cm behind the front of the frame; dark backing
    # shows in the thin gaps between the four horizontal panels.
    box(3.01, 0, 1.17, .02, 2.62, 2.12, 'trim')                      # dark backing
    for i in range(4):
        zc = .12 + i * .525 + .2625
        box(3.03, 0, zc, .04, 2.6, .47, 'white')                     # panel
    for s in (-1, 1):                                               # frame jambs
        box(3.05, s * 1.36, 1.17, .06, .12, 2.22, 'white')
    box(3.05, 0, 2.28, .06, 2.84, .12, 'white')                      # frame head
    box(3.05, 0, .10, .06, 2.84, .08, 'trim')                        # threshold
    # Four small windows in the top panel.
    for i, y in enumerate((-.975, -.325, .325, .975)):
        box(3.046, y, 2.0525, .02, .42, .26, 'trim')
        box(3.060, y, 2.0525, .02, .38, .22, 'glass')
    for y in (-.65, 0, .65):
        box(3.06, y, 2.0525, .05, .04, .28, 'white')                 # mullions
    box(3.06, 0, .45, .04, .30, .06, 'trim')                         # handle
    box(3.04, 0, 2.50, .04, .36, .16, 'trim')                        # lamp housing
    box(3.08, 0, 2.50, .04, .30, .13, 'light_front')                 # lamp above the door

    # Left side (+Y): narrow door near the back and one window.
    window(-2.0, 2.0, .12, .9, 1.95, (0, 1), door=True)
    window(1.2, 2.0, 1.0, .95, .95, (0, 1))

    window(-3.0, 0, 1.0, .95, .95, (-1, 0))                          # back window

    # Right side (-Y): two windows.
    window(-1.5, -2.0, 1.0, .95, .95, (0, -1))
    window(1.2, -2.0, 1.0, .95, .95, (0, -1))

    # Downpipe at the front-left corner, clear of the corner board.
    box(2.95, 2.17, 1.28, .07, .07, 2.32, 'white')
    box(3.02, 2.17, .10, .20, .07, .07, 'white')
    for s in (-1, 1):                                               # gutters along the eaves
        box(0, s * 2.34, 2.41, 6.6, .10, .10, 'white')
    m.rod((2.95, 2.17, 2.42), (2.95, 2.34, 2.42), .035, 'white', seg=8)
