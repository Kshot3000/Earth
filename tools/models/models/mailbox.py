"""American street collection box, 0.6 x 0.55 x 1.3 m: blue steel body on four
short legs, rounded top, pull-down hatch in front (+X). No text or emblem."""
import math
import kit


def build(m):
    kit.new_mat('mail_blue', (.02, .10, .34), .38, .15)
    B = 'mail_blue'
    r, zc = .285, 1.012                                   # radius and centre height of the round top

    m.box(0, 0, .575, r * 2, .53, .89, B, .012)           # body, z = .13 to 1.02
    m.lathe([(-.265, 0), (-.265, r - .01), (-.255, r), (.255, r), (.265, r - .01), (.265, 0)], B, (0, 0, zc), (0, 1, 0), seg=36)
    for x in (.235, -.235):                               # legs with foot plates
        for y in (.215, -.215):
            m.box(x, y, .075, .055, .055, .15, B, .006)
            m.box(x, y, .008, .10, .09, .016, 'trim', .003)
    m.box(0, 0, .150, .592, .552, .035, B, .008)          # rolled bottom edge

    # Flat rim round each side wall, following the round top.
    def rim(s):
        pts = [(r + .003, 1.0)] + [(math.cos(a) * (r + .003), zc + math.sin(a) * (r + .003)) for a in (math.pi * k / 14 for k in range(15))] + [(-r - .003, 1.0)]
        for p, q in zip(pts, pts[1:]):
            m.sheet([(p[0], s * .272, p[1]), (q[0], s * .272, q[1]), (q[0], s * .240, q[1]), (p[0], s * .240, p[1])], .008, B)
    m.both(rim)

    # Pull-down hatch on the curved front: a dark gap, the lid, and a long handle.
    def curve(a0, a1, half, rad, thick, mat, n=5):
        for k in range(n):
            a, b = (math.radians(a0 + (a1 - a0) * (k + i) / n) for i in (0, 1))
            m.sheet([(math.cos(q) * rad, y, zc + math.sin(q) * rad) for q, y in ((a, -half), (a, half), (b, half), (b, -half))], thick, mat)
    curve(4, 62, .222, r + .001, .006, 'trim')
    curve(6, 60, .213, r + .005, .010, B)
    hx, hz = math.cos(math.radians(14)) * (r + .03), zc + math.sin(math.radians(14)) * (r + .03)
    m.rod((hx, -.15, hz), (hx, .15, hz), .009, 'trim', seg=8)
    for y in (-.15, .15):
        m.rod((hx, y, hz), (hx - .035, y, hz - .008), .009, 'trim', seg=8)

    # Lower front: collection door with a dark gap, hinges and a lock; a blank white notice above it.
    m.box(r, 0, .46, .006, .43, .50, 'trim', 0)
    m.box(r + .003, 0, .46, .008, .415, .485, B, .003)
    for z in (.30, .62):
        m.rod((r + .006, .212, z - .04), (r + .006, .212, z + .04), .008, 'trim', seg=8)
    m.lathe([(0, .020), (.010, .018), (.012, 0)], 'trim', (r + .005, -.165, .48), (1, 0, 0), 14)
    m.box(r + .002, 0, .845, .006, .26, .15, 'white', .002)
