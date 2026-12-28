"""Farm silo. Concrete cylinder r 2.75 to z 16.2, steel dome to z 19,
14 steel hoops, steel chute on +X, ladder with safety cage on -X."""
import math


def build(m):
    # Foot ring: solid disc r 3.0, 0.3 high; the cylinder rises from it.
    m.lathe([(0, 3.0), (0.3, 3.0)], 'concrete', seg=24)
    # Cylinder, 24 segments as specified.
    m.lathe([(0, 2.75), (16.2, 2.75)], 'concrete', seg=24)
    # Steel dome: elliptical quarter from the cylinder top to z 19.
    dome = [(16.2 + 2.8 * math.sin(math.radians(a)), 2.75 * math.cos(math.radians(a)))
            for a in range(0, 91, 15)]
    m.lathe(dome, 'steel', seg=24)
    # Small cap on the dome top, exactly to z 19.0.
    m.lathe([(0, .3), (.14, .3), (.18, .16), (.18, 0)], 'steel', at=(0, 0, 18.82), seg=12)
    # 14 thin steel hoops, spacing growing with height (closer at the bottom).
    for z in (0.4, 1.05, 1.8, 2.65, 3.6, 4.65, 5.8, 7.05, 8.4, 9.75, 11.1, 12.55, 14.1, 15.75):
        m.lathe([(z, 2.79), (z + .1, 2.79)], 'steel', seg=24, caps=False)

    # Covered chute on +X: z 1 to 16, outer face at x 3.2, ribs proud of its face.
    m.box(2.78, 0, 8.5, .64, .9, 15.0, 'steel', .02)
    for z in (1.6, 3.4, 5.2, 7.0, 8.8, 10.6, 12.4, 14.2, 15.9):
        m.box(2.78, 0, z, .8, .98, .09, 'steel', .01)
    m.box(2.78, 0, 16.02, .8, .94, .06, 'steel', .01)   # top cap
    m.box(2.78, 0, .85, .6, .6, .3, 'steel', .02)       # discharge outlet under it

    # Ladder on -X, rails against the shell, rungs every 0.4 m (dark rods so it reads).
    for s in (1, -1):
        m.rod((-2.82, s * .22, .15), (-2.82, s * .22, 16.25), .03, 'trim', seg=6)
    z = .5
    while z <= 15.91:
        m.rod((-2.82, -.22, z), (-2.82, .22, z), .02, 'trim', seg=4)
        z += .4
    # Safety cage from z 3: side rods, front bars and diagonal struts every 1.2 m.
    for s in (1, -1):
        m.rod((-2.82, s * .42, 3.0), (-2.82, s * .42, 16.2), .025, 'trim', seg=4)
    for z in (4.2, 5.4, 6.6, 7.8, 9.0, 10.2, 11.4, 12.6, 13.8, 15.0):
        m.rod((-3.16, -.42, z), (-3.16, .42, z), .025, 'trim', seg=4)
        m.rod((-2.82, .42, z), (-3.16, 0, z), .02, 'trim', seg=4)
        m.rod((-2.82, -.42, z), (-3.16, 0, z), .02, 'trim', seg=4)
