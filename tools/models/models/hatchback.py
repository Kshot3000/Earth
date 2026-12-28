"""Small five-door hatchback, 4.2 x 2.03 x 1.48. Skin 1.78 wide, short
sloping bonnet (0.80 front to 0.98 at the windscreen), belt rising
0.93 to 1.00 to the back, roof 1.46 to x=-1.70 then a steep back
window down to z=1.02 at x=-2.0, with a small spoiler lip."""


def body(x, w, zb, belt, top):
    # Half of a cross-section: floor, sill, side, shoulder line, bonnet or deck.
    return (x, [(0, zb), (w * .86, zb), (w * .97, zb + .10), (w, zb + (belt - zb) * .55), (w * .985, belt - .05), (w * .93, belt), (w * .60, top), (0, top + .015)])


def cabin(x, w0, z0, w1, z1):
    # Half of the glasshouse: w0,z0 at the bottom of the glass, w1,z1 at the edge of the roof.
    return (x, [(0, z0 - .06), (w0, z0 - .06), (w0, z0), (w1 + .03, z1 - .05), (w1 - .04, z1), (0, z1 + .025)])


def build(m):
    F, B, R = 1.30, -1.27, .31
    wells = [(x, y, R + .01, R + .055, .50) for x in (F, B) for y in (.80, -.80)]
    # Interior cut ends at x=1.00, behind the windscreen foot (1.08),
    # and starts at x=-1.90, in front of the back-window foot (-2.00).
    skin = m.loft([
        body(-2.10, .62, .30, .96, 1.00),
        body(-2.05, .82, .25, .98, 1.02),
        body(-1.70, .88, .20, 1.00, 1.00),
        body(-0.90, .89, .18, .97, .99),
        body(0.00, .89, .18, .95, .97),
        body(0.90, .89, .18, .94, .95),
        body(1.30, .88, .19, .92, .90),
        body(1.75, .84, .22, .86, .85),
        body(2.05, .76, .26, .78, .80),
        body(2.10, .68, .30, .74, .78),
    ], 'paint', cuts=wells + [(-0.45, 0, .85, 2.90, 1.50, .86)])

    # Glasshouse, back to front: back-window foot, roof rear, C-pillar,
    # B-pillar, A-pillar top, windscreen mid, windscreen foot.
    st = [
        cabin(-2.03, .70, 1.00, .68, 1.03),
        cabin(-1.48, .80, 1.02, .62, 1.36),
        cabin(-1.00, .81, 1.01, .64, 1.415),
        cabin(-0.28, .82, .99, .65, 1.445),
        cabin(0.42, .81, .97, .64, 1.42),
        cabin(0.80, .80, .94, .67, 1.25),
        cabin(1.22, .77, .90, .74, .945),
    ]

    def strips(i, j):
        if j == 0:
            return 'none'                     # open below, so that you look into the car
        if j == 1:
            return 'paint'                    # narrow belt band below the glass
        if j == 2:
            return 'glass' if i in (1, 2, 3) else 'paint'   # side windows only; paint beside windscreen/back glass
        if j in (3, 4):
            return 'glass' if i in (0, 4, 5) else 'paint'   # back glass and windscreen only, else roof/pillars
        return 'paint'

    glass = m.loft(st, 'paint', smooth=2, mats=strips)
    # Painted pillars split the side glass into a rear quarter window,
    # a back-door window and a front-door window a side.
    for px in (-1.00, -0.28):
        m.area(glass, 'paint', x=(px - .035, px + .035), y=(.62, .90), z=(.99, 1.43), depth=.006)

    # Lamps, grille and gaps are areas of the skin, so they follow its curve.
    m.area(skin, 'light_front', x=(1.88, 2.12), y=(.45, .85), z=(.62, .74), depth=.006)
    m.area(skin, 'light_rear', x=(-2.12, -1.95), y=(.38, .88), z=(.66, .96), depth=.006)
    m.area(skin, 'trim', x=(2.00, 2.12), y=(-.38, .38), z=(.48, .62), depth=.02)          # grille
    m.area(skin, 'trim', x=(1.95, 2.12), y=(-.58, .58), z=(.28, .40), depth=.025)         # lower intake
    m.area(skin, 'trim', x=(-2.12, -2.02), y=(-.58, .58), z=(.26, .38), depth=.01)         # rear bumper
    for x0, x1 in ((-0.88, 0.92),):                          # sill trim, clear of wells
        m.area(skin, 'trim', x=(x0, x1), y=(.60, 1.0), z=(.26, .38), depth=.012)
    for x, belt in ((0.57, .93), (-0.28, .95), (-1.02, .98)):                              # door gaps
        m.area(skin, 'trim', x=(x, x + .012), y=(.60, 1.0), z=(.26, belt), depth=.012)
    m.box(-1.45, 0, 1.362, .18, 1.10, .045, 'paint', .01)                                   # spoiler lip
    m.box(-2.10, 0, .55, .03, .30, .14, 'rim', .005)                                       # number plate

    def side(s):
        m.box(.78, s * .92, 1.03, .15, .19, .11, 'paint', .04, top=(.8, .9))             # mirror
        m.box(.703, s * .925, 1.03, .015, .12, .08, 'glass', .003)
        m.box(.79, s * .86, .96, .07, .12, .035, 'trim', .01)
        for x in (-0.12, -0.84):                                                          # door handles
            m.box(x, s * .89, .83, .17, .025, .025, 'rim', .008)
        m.box(-2.05, s * .52, .28, .10, .12, .05, 'rim', .01)                            # exhaust
        m.arch(F, s * .885, R + .01, R + .055)
        m.arch(B, s * .885, R + .01, R + .055)
        m.seat(.15, s * .36, .55)
    m.both(side)
    m.seat(-0.75, 0, .55, 1.2)
    m.box(.82, 0, .78, .28, 1.30, .16, 'trim', .04)                                      # dashboard
    m.lathe([(-.012, .17), (-.012, .19), (.012, .19), (.012, .17)], 'trim', (.55, .36, .85), (-.9, 0, .45), 18)

    m.wheel('wheel_FL', F, .79, R, .21)
    m.wheel('wheel_FR', F, -.79, R, .21)
    m.wheel('wheel_RL', B, .79, R, .21)
    m.wheel('wheel_RR', B, -.79, R, .21)
