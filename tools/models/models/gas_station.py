"""Modern gas station: canopy on four columns, two pump islands, shop behind.
Front to +X. Shop x -13..-4, gap 4, canopy x 0..12. Materials: concrete,
brick, white, blue, glass, trim, steel, light_front (8)."""
import kit


def build(m):
    kit.new_mat('blue', (.05, .20, .55), .45, .05)
    def box(x, y, z, dx, dy, dz, mat, bevel=0):
        m.box(x, y, z, dx, dy, dz, mat, bevel)

    # Glass run on a wall: dark back, glass, trim rails and mullions (school panes pattern).
    def glass_run(at, face, u0, u1, z0, z1, splits=(), mid=None):
        m.panes(at, face, [(u0, u1, z0, z1, .015)], 'trim')
        m.panes(at, face, [(u0, u1, z0, z1, .03)], 'glass')
        t = [(u0 - .06, u1 + .06, z0 - .06, z0 + .06, .11),
             (u0 - .06, u1 + .06, z1 - .06, z1 + .06, .11)]
        if mid is not None:
            t.append((u0, u1, mid - .05, mid + .05, .09))
        for u in splits:
            t.append((u - .06, u + .06, z0, z1, .11))
        t.append((u0 - .06, u0 + .06, z0, z1, .11))
        t.append((u1 - .06, u1 + .06, z0, z1, .11))
        m.panes(at, face, t, 'steel')

    def window(at, face, centre, w=1.5, z0=1.7, z1=3.4):
        u0, u1 = centre - w / 2, centre + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .015)], 'trim')
        m.panes(at, face, [(u0, u1, z0, z1, .03)], 'glass')
        m.panes(at, face, [(u0 - .04, u1 + .04, z0 - .04, z0 + .04, .08),
                           (u0 - .04, u1 + .04, z1 - .04, z1 + .04, .08),
                           (u0 - .04, u0 + .04, z0, z1, .08),
                           (u1 - .04, u1 + .04, z0, z1, .08),
                           (centre - .03, centre + .03, z0, z1, .06)], 'trim')

    # ---- ground plate under everything.
    box(0, 0, .03, 26, 20, .06, 'concrete')

    # ---- canopy: underside 4.6, 0.9 thick, blue band round the slab.
    box(6, 0, 4.90, 11.8, 17.8, .6, 'white')
    for s in (1, -1):                         # upright edge all round, so the roof lies lower than its rim
        box(6, s * 8.93, 5.05, 12, .14, .9, 'white')
        box(6 + s * 5.93, 0, 5.05, .14, 18, .9, 'white')
    box(6, 0, 4.98, 12.08, 18.08, .30, 'blue')
    for y in (-6, -2, 2, 6):                  # seams and a drain on the roof
        box(6, y, 5.21, 11.7, .06, .03, 'steel')
    for x in (1.2, 10.8):
        for y in (-8.2, 8.2):
            box(x, y, .09, .5, .5, .06, 'trim')
            box(x, y, 2.33, .35, .35, 4.54, 'white')
    for x in (3.2, 8.8):                      # eight flat light panels underneath
        for y in (-6.75, -2.25, 2.25, 6.75):
            box(x, y, 4.54, 2.4, 1.3, .04, 'light_front')

    # ---- two raised islands, each with two pumps.
    for iy in (-4.5, 4.5):
        box(6, iy, .15, 6.0, 1.4, .18, 'concrete')
        for gx in (2.9, 9.1):                 # steel guard posts at the ends
            m.lathe([(0, .06), (.95, .06)], 'steel', (gx, iy, .06), seg=10)
        for px in (4.6, 7.4):
            box(px, iy, 1.09, 1.0, .5, 1.7, 'white', bevel=.06)
            box(px, iy, 2.02, 1.06, .56, .20, 'blue', bevel=.04)
            box(px, iy, .34, 1.04, .54, .16, 'trim')
            for s in (1, -1):
                box(px - .12, iy + s * .255, 1.50, .52, .02, .40, 'trim')
                box(px - .12, iy + s * .265, 1.55, .42, .02, .22, 'glass')
                box(px - .12, iy + s * .255, 1.16, .30, .03, .16, 'steel')
                box(px + .32, iy + s * .27, 1.32, .16, .06, .44, 'trim')
                # bent hose: out from the top, then down the side, with a handle
                m.rod((px + .32, iy + s * .24, 1.68), (px + .32, iy + s * .40, 1.25), .025, 'trim')
                m.rod((px + .32, iy + s * .40, 1.25), (px + .32, iy + s * .40, .60), .025, 'trim')
                box(px + .32, iy + s * .40, .48, .09, .09, .24, 'trim')

    # A litter bin on each island.
    for iy in (-4.5, 4.5):
        m.lathe([(0, 0), (0, .24), (.78, .27), (.80, .28), (.88, .28), (.92, .16), (.92, 0)], 'trim', (6.0, iy, .24), seg=16)

    # ---- shop: brick to .9, light walls over, blue band under the flat roof.
    box(-8.5, 0, .45, 9, 18, .9, 'brick')
    box(-8.5, 0, 2.55, 9, 18, 2.7, 'white')
    box(-8.5, 0, 4.10, 8.9, 17.9, .20, 'concrete')                 # roof, lower than the wall round it
    for s in (1, -1):
        box(-8.5, s * 8.98, 4.14, 9.16, .24, .56, 'white')
        box(-8.5 + s * 4.48, 0, 4.14, .24, 18.16, .56, 'white')
    box(-8.5, 0, 4.02, 9.22, 18.22, .20, 'blue')
    box(-3.86, 0, 4.10, .16, 4.6, 1.0, 'white')                    # blank sign field over the door
    box(-3.90, 0, 4.10, .14, 4.8, 1.2, 'steel')
    box(-3.60, 0, 3.50, .70, 3.6, .08, 'steel')                    # small roof over the door
    box(-3.60, 0, 3.45, .50, 2.6, .03, 'light_front')
    box(-8.5, 0, .93, 9.08, 18.08, .06, 'concrete')                # sill course on the brick

    # Glass front (+X face at x=-4) with a double sliding door in the middle.
    glass_run((-4.0, 0, 0), (1, 0), -8.6, -1.7, 1.0, 3.9, splits=(-6.3, -4.0), mid=2.45)
    glass_run((-4.0, 0, 0), (1, 0), 1.7, 8.6, 1.0, 3.9, splits=(4.0, 6.3), mid=2.45)
    glass_run((-4.0, 0, 0), (1, 0), -1.5, 1.5, .06, 3.35, splits=(0,), mid=2.6)

    # Side and back windows.
    for s in (1, -1):
        window((0, s * 9.0, 0), (0, s), -5.9, 2.2, 1.5, 3.3)
    for cy in (-6.5, 5.5):                                          # small high windows at the back
        window((-13, 0, 0), (-1, 0), cy, 1.2, 2.5, 3.2)
    m.rod((-13.08, -8.7, .1), (-13.08, -8.7, 3.95), .05, 'steel', seg=8)
    box(-13.25, 3.2, .75, .5, 1.0, 1.1, 'steel')                    # meter cabinet
    box(-13.04, 0, 1.5, .06, 1.1, 2.2, 'steel')       # steel back door
    box(-13.08, 0, 1.5, .04, .06, .30, 'trim')

    # Ice box and gas-bottle rack beside the door, in front of the glass.
    box(-3.25, 2.6, .64, .9, 1.5, 1.15, 'white')
    box(-3.25, 2.6, 1.24, .94, 1.54, .08, 'blue')
    box(-3.25, 2.6, .19, .8, 1.4, .12, 'trim')
    m.rod((-3.5, -3.7, .92), (-3.5, -1.7, .92), .02, 'steel', seg=8)
    for by in (-3.7, -1.7):
        m.rod((-3.5, by, .06), (-3.5, by, .92), .025, 'steel', seg=8)
    box(-3.5, -2.7, .12, .4, 2.2, .08, 'trim')
    for by in (-3.45, -2.95, -2.45, -1.95):
        m.lathe([(0, .16), (.95, .16)], 'steel', (-3.5, by, .16), seg=14)

    # Two vent boxes on the shop roof.
    for vx, vy in ((-11, -5), (-6, 5)):
        box(vx, vy, 4.66, 1.2, 1.2, .6, 'steel')
        box(vx, vy, 5.0, 1.4, 1.4, .08, 'trim')
