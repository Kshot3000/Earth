"""Wooden utility pole, 0.8 x 2.4 x 11.1. Pole at (0, 0), crossarm along Y."""
import math


def build(m):
    # Pole: r .17 at the foot tapering to .12 at the top (z = 10.88).
    m.lathe([(0, .17), (.4, .165), (5, .145), (10.2, .125), (10.88, .12)],
            'wood', (0, 0, 0), seg=14)
    # Crossarm, 2.4 wide along Y at z = 10.2.
    m.box(.165, 0, 10.20, .10, 2.4, .13, 'wood', .01)
    m.rod((-.15, 0, 10.20), (.235, 0, 10.20), .016, 'steel', seg=6)   # through bolt
    # Two diagonal steel braces from the pole up to the crossarm ends.
    m.rod((.135, 0, 9.60), (.165, .80, 10.15), .018, 'steel', seg=6)
    m.rod((.135, 0, 9.60), (.165, -.80, 10.15), .018, 'steel', seg=6)
    # Insulator profile: stacked discs, base at the given z.
    def insulator(x, y, z):
        m.lathe([(0, .07), (.05, .05), (.10, .075), (.15, .05),
                 (.20, .075), (.26, .04)], 'steel', (x, y, z), seg=10)
    # Four insulators on the crossarm.
    for y in (.55, 1.05, -.55, -1.05):
        insulator(.165, y, 10.255)
    # One on top of the pole.
    insulator(0, 0, 10.86)
    # Transformer drum hung beside the pole (+X), z = 8.0 to 8.8, with a rolled lid and base.
    m.lathe([(0, .20), (.02, .235), (.05, .235), (.06, .225), (.72, .225), (.73, .245), (.77, .245), (.82, .12), (.825, 0)],
            'steel', (.40, 0, 8.0), seg=18)
    for z in (8.18, 8.62):                                    # hangers
        m.box(.165, 0, z, .12, .14, .07, 'steel', .006)
    for a in (-60, -20, 20, 60):                              # cooling fins on the far side
        c, d = math.cos(math.radians(a)), math.sin(math.radians(a))
        m.sheet([(.40 + c * .21, d * .21, 8.12), (.40 + c * .27, d * .27, 8.14), (.40 + c * .27, d * .27, 8.62), (.40 + c * .21, d * .21, 8.64)], .012, 'steel')
    # Two bushings on the lid, and thin cables up to the arm and down the pole.
    for y in (.11, -.11):
        m.lathe([(0, .045), (.05, .028), (.10, .042), (.15, .026), (.20, .034), (.23, .014)], 'steel', (.40, y, 8.76), seg=8)
    m.rod((.40, .11, 8.97), (.30, .40, 9.55), .010, 'trim', seg=5)
    m.rod((.30, .40, 9.55), (.165, .55, 10.27), .010, 'trim', seg=5)
    m.rod((.40, -.11, 8.97), (.13, -.07, 9.25), .010, 'trim', seg=5)
    m.rod((.02, -.155, 0.0), (.02, -.128, 8.9), .012, 'trim', seg=5)          # ground wire
    m.box(.158, 0, 1.75, .015, .12, .16, 'steel', .003)                       # blank number plate
