"""Family crossover SUV. Based on the sedan worked example, taller and
boxier: skin 1.92 wide, floor 0.24, belt 1.10, flat roof 1.70."""
import math

def body(x, w, zb, belt, top):
    # Half of a cross-section: floor, sill, side, shoulder line, bonnet or deck.
    return (x, [(0, zb), (w * .86, zb), (w * .97, zb + .10), (w, zb + (belt - zb) * .55), (w * .985, belt - .05), (w * .93, belt), (w * .60, top), (0, top + .015)])


def cabin(x, w0, z0, w1, z1):
    # Half of the glasshouse: w0,z0 at the bottom of the glass, w1,z1 at the edge of the roof.
    return (x, [(0, z0 - .06), (w0, z0 - .06), (w0, z0), (w1 + .03, z1 - .05), (w1 - .04, z1), (0, z1 + .025)])


def build(m):
    F, B, R = 1.42, -1.40, .37
    wells = [(x, y, R + .01, R + .055, .56) for x in (F, B) for y in (.88, -.88)]
    skin = m.loft([
        body(-2.375, .66, .38, 1.08, 1.10),
        body(-2.30, .88, .28, 1.10, 1.10),
        body(-2.00, .94, .26, 1.10, 1.10),
        body(-1.20, .96, .24, 1.10, 1.10),
        body(0, .96, .24, 1.10, 1.10),
        body(1.00, .96, .24, 1.10, 1.07),
        body(1.55, .95, .26, 1.08, 1.04),
        body(2.05, .90, .28, 1.00, .98),
        body(2.30, .82, .30, .92, .95),
        body(2.375, .70, .34, .88, .92),
    ], 'paint', cuts=wells + [(-.425, 0, 1.00, 3.05, 1.55, 1.00)])

    # Glasshouse, back to front: back-glass foot, roof rear, C-pillar,
    # B-pillar, A-pillar, windscreen mid, windscreen foot.
    st = [
        cabin(-2.25, .86, 1.08, .74, 1.12),
        cabin(-1.90, .88, 1.10, .74, 1.70),
        cabin(-1.50, .88, 1.10, .74, 1.70),
        cabin(-0.50, .88, 1.10, .74, 1.70),
        cabin(0.45, .88, 1.10, .74, 1.70),
        cabin(1.05, .87, 1.09, .70, 1.45),
        cabin(1.35, .85, 1.05, .82, 1.06),
    ]

    def strips(i, j):
        if j == 0:
            return 'none'                     # open below, so that you look into the car
        if j == 1:
            return 'paint'                    # narrow belt band below the glass
        if j == 2:
            return 'glass' if i in (1, 2, 3) else 'paint'   # side windows only; paint beside windscreen/back glass
        if j in (3, 4):
            return 'glass' if i in (0, 4, 5) else 'paint'      # back glass and windscreen only, else roof/pillars
        return 'paint'

    glass = m.loft(st, 'paint', smooth=2, mats=strips)
    # Paint pillars split the long side glass into three windows plus a
    # small rear quarter window.
    for px in (-1.50, -0.50, 0.45):
        m.area(glass, 'paint', x=(px - .035, px + .035), y=(.68, .92), z=(1.10, 1.68), depth=.006)

    # Lamps, grille and gaps are areas of the skin, so they follow its curve.
    m.area(skin, 'light_front', x=(2.10, 2.45), y=(.38, .92), z=(.72, .88), depth=.006)
    m.area(skin, 'trim', x=(-2.45, -2.24), y=(.63, .95), z=(.50, 1.07), depth=.006)    # rear lamp frame, separates lamps from paint
    m.area(skin, 'light_rear', x=(-2.44, -2.26), y=(.66, .93), z=(.53, 1.04), depth=.012)   # tall, upright
    m.area(skin, 'trim', x=(2.20, 2.45), y=(-.45, .45), z=(.50, .72), depth=.02)            # large grille
    m.area(skin, 'trim', x=(2.15, 2.45), y=(-.65, .65), z=(.30, .48), depth=.025)           # lower intake
    m.area(skin, 'trim', x=(-2.45, -2.25), y=(-.65, .65), z=(.28, .42), depth=.01)          # rear bumper
    m.area(skin, 'trim', x=(-1.85, 1.85), y=(.60, 1.0), z=(.26, .38), depth=.012)           # black sill trim
    for x in (.90, -0.50, -1.50):                                                           # door gaps
        m.area(skin, 'trim', x=(x, x + .012), y=(.65, 1.0), z=(.28, 1.08), depth=.012)
    for z in (.55, .62, .69):                                                               # grille bars
        m.box(2.37, 0, z, .03, .85, .012, 'rim', .002)
    m.box(-2.37, 0, .55, .03, .34, .16, 'rim', .005)                                     # number plate

    def side(s):
        m.box(.60, s * .99, 1.12, .16, .20, .14, 'paint', .04, top=(.8, .9))             # mirror
        m.box(.59, s * 1.005, 1.12, .015, .15, .09, 'glass', .003)
        m.box(.61, s * .92, 1.05, .07, .12, .035, 'trim', .01)
        for x in (-.05, -1.05):                                                           # door handles
            m.box(x, s * .925, .98, .17, .025, .025, 'rim', .008)
        m.box(-2.35, s * .50, .30, .10, .12, .05, 'rim', .01)                            # exhaust
        m.box(0.01, s * .97, .32, 1.87, .14, .07, 'trim', .02)                           # running board, 0.05 clear of both wells
        m.arch(F, s * .955, R + .01, R + .055)
        m.arch(B, s * .955, R + .01, R + .055)
        m.seat(.15, s * .36, .62)
    m.both(side)
    m.seat(-.95, 0, .62, 1.2)
    m.box(.95, 0, .92, .30, 1.40, .18, 'trim', .04)                                      # dashboard
    m.lathe([(-.012, .17), (-.012, .19), (.012, .19), (.012, .17)], 'trim', (.65, .36, .98), (-.9, 0, .45), 18)

    # Roof rails, on the roof edges.
    m.both(lambda s: m.rod((-1.75, s * .62, 1.74), (0.35, s * .62, 1.74), .025, 'trim'))

    m.wheel('wheel_FL', F, .82, R, .24)
    m.wheel('wheel_FR', F, -.82, R, .24)
    m.wheel('wheel_RL', B, .82, R, .24)
    m.wheel('wheel_RR', B, -.82, R, .24)
