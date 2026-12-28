"""Fuel island: raised concrete island with rounded ends, two pumps
facing both ways, hoses, and bollards at each end. No roof.
Materials: concrete, steel, trim. Length along X, pumps face +/-Y."""


def build(m):
    # Island: straight slab plus a round end at each X end (centre +-1.9, r .6).
    m.box(0, 0, .075, 3.8, 1.2, .15, 'concrete', .015)
    for x in (1.9, -1.9):
        m.lathe([(0, .6), (.15, .6)], 'concrete', (x, 0, 0), seg=20)

    def pump(px):
        # Pump body: steel, .85 along X x .55 deep, from island top to z 1.82.
        m.box(px, 0, .18, .93, .63, .06, 'trim', 0)          # plinth
        m.box(px, 0, .985, .85, .55, 1.67, 'steel', .025)    # body
        m.box(px, 0, .95, .87, .57, .06, 'trim', 0)          # waist band
        m.box(px, 0, 1.875, .86, .56, .05, 'trim', 0)        # top cap
        for s in (1, -1):
            f = s * .275                                        # the face
            m.box(px - .10, f, 1.36, .50, .03, .70, 'trim', 0)      # dark surround of screen and keypad
            m.box(px - .10, f + s * .012, 1.29, .42, .03, .03, 'steel', 0)   # bar between them
            m.box(px - .10, f + s * .012, 1.12, .16, .03, .12, 'steel', 0)   # keypad
            m.box(px - .10, f, .58, .55, .02, .50, 'trim', 0)       # service door: dark joint, steel leaf
            m.box(px - .10, f + s * .006, .58, .53, .02, .48, 'steel', 0)
            # Nozzle hanging in its holster, spout up.
            x = px + .30
            m.box(x, f, 1.16, .16, .05, .42, 'trim', 0)
            m.box(x, f + s * .055, 1.05, .055, .08, .24, 'steel', 0)
            m.rod((x, f + s * .055, 1.15), (x, f + s * .02, 1.34), .018, 'steel', seg=6)
            # Hose: from the top of the pump, down in a loop, up to the nozzle.
            pts = [(.38, .01, 1.70), (.40, .10, 1.62), (.40, .13, 1.20), (.40, .13, .62), (.37, .13, .46),
                   (.33, .12, .46), (.30, .10, .62), (.30, .06, .95)]
            for a, b in zip(pts, pts[1:]):
                m.rod((px + a[0], f + s * a[1], a[2]), (px + b[0], f + s * b[1], b[2]), .017, 'trim', seg=5)

    for px in (-1.1, 1.1):
        pump(px)

    # Two steel bollards at each end, standing on the island.
    for x in (2.16, -2.16):
        for y in (.36, -.36):
            m.lathe([(0, .085), (.68, .085), (.75, .07), (.75, 0)], 'steel', (x, y, .15), seg=12)
