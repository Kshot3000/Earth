"""American street light. Pole at (0, 0), arm reaching forward (+X)."""
import math


def build(m):
    # Base flange r .20, .08 thick, stepping into the pole.
    m.lathe([(0, .20), (.08, .20), (.08, .13), (.06, .12)], 'steel', (0, 0, 0), seg=28)
    # Tapered pole: r .12 at the foot to r .075 at z = 8.5.
    m.lathe([(0.06, .12), (8.5, .075)], 'steel', (0, 0, 0), seg=24)
    # Base sleeve ring, so the foot does not vanish into the flange.
    m.lathe([(0.30, .135), (0.38, .135), (0.38, .125)], 'steel', (0, 0, 0), seg=24)
    # Collar under the arm joint.
    m.lathe([(8.30, .095), (8.40, .095), (8.40, .082), (8.52, .082)], 'steel', (0, 0, 0), seg=24)
    # Four flange bolts on a .17 radius circle: rod shaft + hex head.
    for a in (45, 135, 225, 315):
        x, y = .17 * math.cos(math.radians(a)), .17 * math.sin(math.radians(a))
        m.rod((x, y, .06), (x, y, .105), .016, 'steel', seg=8)
        m.lathe([(0, .024), (.03, .024), (.03, .016)], 'steel', (x, y, .105), seg=6)
    # Hand-hole cover on the +X face, about 1.3 m up (pole r there is ~.118).
    m.box(.135, 0, 1.30, .03, .16, .22, 'steel', .005)
    # Arm: five short rods in a gentle rise from the pole top to x = 2.1.
    pts = [(-.02, 0, 8.38), (.5, 0, 8.56), (1.0, 0, 8.68), (1.5, 0, 8.73), (2.1, 0, 8.77)]
    for a, b in zip(pts, pts[1:]):
        m.rod(a, b, .048, 'steel', r2=.040, seg=10)
    # Flat LED head, x = 2.0 to 2.7, .30 wide, height .12 at the pole
    # end tapering to .06 at the tip; bottom flat at z = 8.73.
    m.loft([(2.0, [(0, 8.73), (.15, 8.73), (.15, 8.85), (0, 8.85)]),
            (2.7, [(0, 8.73), (.15, 8.73), (.15, 8.79), (0, 8.79)])], 'steel', smooth=0)
    # Lamp under the head: .55 x .22, middle exactly at (2.35, 0, 8.70).
    m.box(2.35, 0, 8.70, .55, .22, .06, 'light_front', .008)
