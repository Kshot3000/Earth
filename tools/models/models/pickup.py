"""Full-size crew-cab pickup, 5.85 x 2.4 x 1.93. Skin 2.03 wide, high flat
bonnet at 1.25, belt line 1.28, cabin x=1.10 to -0.95, and an open cargo
bed from x=-1.05 to -2.80 cut out of the skin (0.50 deep, walls ~0.08)."""


def body(x, w, zb, belt, top):
    # Half of a cross-section: floor, sill, side, shoulder line, bonnet or deck.
    return (x, [(0, zb), (w * .86, zb), (w * .97, zb + .10), (w, zb + (belt - zb) * .55), (w * .985, belt - .05), (w * .93, belt), (w * .60, top), (0, top + .015)])


def cabin(x, w0, z0, w1, z1):
    # Half of the glasshouse: w0,z0 at the bottom of the glass, w1,z1 at the edge of the roof.
    return (x, [(0, z0 - .06), (w0, z0 - .06), (w0, z0), (w1 + .03, z1 - .05), (w1 - .04, z1), (0, z1 + .025)])


def build(m):
    F, B, R = 1.90, -1.75, .41
    wells = [(x, y, R + .01, R + .055, .56) for x in (F, B) for y in (.90, -.90)]
    # Bed cut: floor at z=0.78 (belt 1.28 - 0.50), top overshoots the flat
    # 1.28 bed top so the bed is open. Interior cut is inside the cabin feet.
    skin = m.loft([
        body(-2.93, .72, .38, 1.20, 1.28),
        body(-2.85, .97, .28, 1.28, 1.28),
        body(-2.60, 1.015, .25, 1.28, 1.28),
        body(-1.80, 1.015, .24, 1.28, 1.28),
        body(-1.05, 1.015, .24, 1.28, 1.28),
        body(-0.50, 1.015, .24, 1.28, 1.28),
        body(0.00, 1.015, .24, 1.28, 1.28),
        body(0.95, 1.015, .24, 1.28, 1.28),
        body(1.10, 1.01, .25, 1.28, 1.28),
        body(1.55, 1.01, .25, 1.27, 1.25),
        body(2.20, .99, .27, 1.20, 1.18),
        body(2.70, .93, .29, 1.10, 1.12),
        body(2.93, .80, .32, 1.04, 1.08),
    ], 'paint', cuts=wells + [(-.075, 0, 1.0, 1.75, 1.55, 1.0), (-1.925, 0, 1.08, 1.75, 1.86, .60)])

    # Glasshouse, back to front: back-glass foot, roof rear, roof mid,
    # A-pillar top, windscreen foot. Back glass rises 0.60 over 0.15 in x.
    st = [
        cabin(-1.05, .92, 1.26, .88, 1.30),
        cabin(-0.90, .94, 1.28, .90, 1.88),
        cabin(-0.35, .94, 1.28, .90, 1.905),
        cabin(0.45, .94, 1.28, .90, 1.905),
        cabin(.95, .93, 1.27, .87, 1.64),
        cabin(1.38, .92, 1.24, .90, 1.25),
    ]

    def strips(i, j):
        if j == 0:
            return 'none'                     # open below, so that you look into the car
        if j == 1:
            return 'paint'                    # narrow belt band below the glass
        if j == 2:
            return 'glass' if i in (1, 2) else 'paint'   # side windows only; paint beside windscreen/back glass
        if j in (3, 4):
            return 'glass' if i in (0, 3, 4) else 'paint'   # back glass and windscreen (i 3-4) only, else roof/pillars
        return 'paint'

    glass = m.loft(st, 'paint', smooth=2, mats=strips)
    # Painted B-pillar splits the side glass into two door windows a side.
    m.area(glass, 'paint', x=(-.11, .01), y=(.65, 1.0), z=(1.26, 1.92), depth=.006)

    # Lamps, grille and gaps are areas of the skin, so they follow its curve.
    m.area(skin, 'light_front', x=(2.70, 2.95), y=(.55, .92), z=(.62, .84), depth=.006)
    m.area(skin, 'trim', x=(-2.95, -2.60), y=(.40, .95), z=(.50, 1.24), depth=.006)    # rear lamp frame
    m.area(skin, 'light_rear', x=(-2.95, -2.66), y=(.46, .92), z=(.55, 1.20), depth=.012)
    m.area(skin, 'trim', x=(2.70, 2.95), y=(-.52, .52), z=(.52, 1.04), depth=.02)          # tall grille
    m.area(skin, 'trim', x=(2.70, 2.95), y=(-.62, .62), z=(.30, .48), depth=.025)           # lower intake
    m.area(skin, 'trim', x=(-2.95, -2.90), y=(-.85, .85), z=(1.20, 1.23), depth=.012)       # tailgate gap line
    m.area(skin, 'trim', x=(-1.28, 1.43), y=(.60, 1.1), z=(.26, .38), depth=.012)           # black sill trim
    for x in (0.95, -.05, -0.85):                                                          # door gaps
        m.area(skin, 'trim', x=(x, x + .012), y=(.65, 1.1), z=(.27, 1.27), depth=.012)
    for z in (.62, .76, .90, 1.02):                                                        # 4 grille bars
        m.box(2.945, 0, z, .03, 1.05, .012, 'rim', .002)
    m.box(-2.94, 0, 1.05, .03, .30, .05, 'rim', .005)                                       # tailgate handle
    m.box(-2.94, 0, .32, .10, 1.80, .22, 'rim', .01)                                        # steel back bumper

    def side(s):
        m.box(1.05, s * 1.10, 1.38, .16, .20, .14, 'paint', .04, top=(.8, .9))             # mirror
        m.box(1.04, s * 1.115, 1.38, .015, .15, .09, 'glass', .003)
        m.box(1.06, s * 1.03, 1.30, .07, .12, .035, 'trim', .01)
        for x in (.10, -.70):                                                              # door handles
            m.box(x, s * 1.018, 1.08, .17, .025, .025, 'rim', .008)
        m.box(-2.80, s * .55, .28, .10, .12, .06, 'rim', .01)                              # exhaust
        m.box(0.075, s * .99, .32, 2.60, .14, .07, 'trim', .02)                            # running board, clear of both wells
        m.arch(F, s * .98, R + .01, R + .055)
        m.arch(B, s * .98, R + .01, R + .055)
        m.box(B, s * .79, .86, 1.05, .36, .20, 'trim', .04)                                # wheel housing in the bed
        m.seat(.35, s * .36, .68)
        m.seat(-.55, s * .36, .68)
    m.both(side)
    m.box(.95, 0, 1.05, .30, 1.60, .18, 'trim', .04)                                        # dashboard
    m.lathe([(-.012, .17), (-.012, .19), (.012, .19), (.012, .17)], 'trim', (.75, .36, 1.10), (-.9, 0, .45), 18)

    m.wheel('wheel_FL', F, .90, R, .26)
    m.wheel('wheel_FR', F, -.90, R, .26)
    m.wheel('wheel_RL', B, .90, R, .26)
    m.wheel('wheel_RR', B, -.90, R, .26)
