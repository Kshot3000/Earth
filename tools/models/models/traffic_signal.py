"""American traffic signal for a street corner. Pole at (0, 0), mast arm to the
left (+Y), two housings facing backward (-X)."""
import math

import kit


def build(m):
    kit.new_mat('lens_red', (.35, .01, .01), .25)
    kit.new_mat('lens_amber', (.4, .16, .01), .25)
    kit.new_mat('lens_green', (.01, .25, .1), .25)

    # Base plate .38 x .44 (the visor tips set the length), four hex bolts, foot flange.
    m.box(0, 0, .025, .38, .44, .05, 'steel', .01)
    for x in (.13, -.13):
        for y in (.16, -.16):
            m.lathe([(0, .022), (.035, .022), (.035, .016)], 'steel', (x, y, .05), seg=6)
    m.lathe([(0, .16), (.08, .16), (.08, .13)], 'steel', (0, 0, .04), seg=20)
    # Tapered pole r .12 at the foot to .09 at z = 6.1, with a rounded cap to 6.15.
    m.lathe([(0, .12), (6.1, .09), (6.14, .055), (6.15, 0)], 'steel', (0, 0, 0), seg=20)
    # Collar where the arm leaves the pole.
    m.lathe([(5.60, .13), (5.90, .13), (5.90, .11), (5.60, .11)], 'steel', (0, 0, 0), seg=16)
    # Mast arm to the left, thinning towards the end.
    m.rod((0, 0, 5.75), (0, 5.7, 5.75), .065, 'steel', r2=.045, seg=10)
    # Housings: .24 deep (X), .36 wide (Y), 1.08 high, yellow, small bevel.
    m.box(0, 5.7, 5.55, .24, .36, 1.08, 'yellow', .015)          # hanging from the arm
    m.box(-.24, 0, 3.6, .24, .36, 1.08, 'yellow', .015)         # on the pole
    # Two short steel brackets hold the pole housing to the pole.
    for z in (3.95, 3.25):
        m.rod((-.08, 0, z), (-.17, 0, z), .02, 'steel', seg=6)

    def visor(cx, cy, z):
        # Half-round hood over the lens, .20 long in -X, open at the bottom.
        # Four flat sheets follow the semicircle of r .13 in the Y-Z plane.
        r, x0, x1 = .13, cx - .12, cx - .32
        pts = [(cy + r * math.cos(math.radians(a)), z + r * math.sin(math.radians(a)))
               for a in (0, 45, 90, 135, 180)]
        for (y1, z1), (y2, z2) in zip(pts, pts[1:]):
            m.sheet([(x0, y1, z1), (x0, y2, z2), (x1, y2, z2), (x1, y1, z1)], .012, 'trim')

    def lens(name, mat, cx, cy, z):
        # Slightly domed lens on the -X face; its own part, pivot at its middle.
        m.part(name, (cx - .145, cy, z))
        m.lathe([(0, .115), (.04, .115), (.05, .09), (.065, 0)], mat,
                (cx - .11, cy, z), (-1, 0, 0), seg=14)
        m.part('body')

    for cx, cy, cz, tag in ((0, 5.7, 5.55, '1'), (-.24, 0, 3.6, '2')):
        for name, mat, dz in (('red', 'lens_red', .34), ('amber', 'lens_amber', 0),
                              ('green', 'lens_green', -.34)):
            z = cz + dz
            lens(name + '_' + tag, mat, cx, cy, z)
            visor(cx, cy, z)
