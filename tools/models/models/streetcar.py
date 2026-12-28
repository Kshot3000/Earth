"""1940s streamlined electric streetcar, 14.1 x 2.54 x 3.6. One loft,
paint below the belt line (z=1.55) and paint2 above, a long row of
glass windows with small standee windows above, two folding doors on
the right, steel bogie wheels hidden behind the skirts, roof housing
and a trolley pole slanting up to the back."""


def sec(x, w, zb, top):
    # Half of a cross-section: bottom, floor edge, skirt, belt, window head, roof edge, roof middle.
    h = top - 1.55
    return (x, [(0, zb), (w * .90, zb), (w, zb + .16), (w, 1.55), (w * .985, 1.55 + h * .72), (w * .80, 1.55 + h * .94), (0, top)])


def build(m):
    # Both ends are rounded from above, and the roof falls over the windscreen, so the glass leans back.
    nose = [(7.05, .50, .72, 1.72), (7.00, .72, .60, 2.00), (6.90, .92, .52, 2.45), (6.72, 1.08, .46, 2.92), (6.40, 1.20, .42, 3.20), (5.85, 1.27, .40, 3.32)]
    tail = [(-5.85, 1.27, .40, 3.32), (-6.45, 1.22, .42, 3.26), (-6.80, 1.08, .46, 3.08), (-6.97, .88, .54, 2.80), (-7.05, .62, .66, 2.45)]
    skin = m.loft([sec(*q) for q in tail[::-1] + [(-2, 1.27, .40, 3.34), (2, 1.27, .40, 3.34)] + nose[::-1]], 'paint',
                  mats=lambda i, j: 'paint2' if j >= 3 else 'paint', cuts=[(0, 0, 1.82, 11.6, 2.24, 2.04)])
    # The flat end caps are one face each, so the upper colour is laid on above the belt.
    m.area(skin, 'paint2', x=(7.03, 7.1), y=(-1, 1), z=(1.56, 3.4), depth=0)
    m.area(skin, 'paint2', x=(-7.1, -7.03), y=(-1, 1), z=(1.56, 3.4), depth=0)
    for side in (1, -1):
        def Y(a, b, side=side):
            return (a, b) if side > 0 else (-b, -a)
        # Windscreen in two halves with a pillar, and curved corner windows.
        m.area(skin, 'glass', x=(6.3, 7.1), y=Y(.03, .80), z=(1.78, 2.72), depth=.01, mirror=False)
        m.area(skin, 'glass', x=(6.05, 7.0), y=Y(.86, 1.4), z=(1.72, 2.42), depth=.01, mirror=False)
        m.area(skin, 'glass', x=(-7.1, -6.4), y=Y(.03, .72), z=(1.75, 2.35), depth=.01, mirror=False)
        m.area(skin, 'light_rear', x=(-7.1, -6.7), y=Y(.62, .80), z=(.95, 1.15), depth=.006, mirror=False)
        for k in range(12):
            x1 = 5.86 - k * 1.0
            x0 = x1 - .86
            door = side < 0 and k in (0, 5)
            if door:                                            # folding door: four tall panes and dark seams
                m.area(skin, 'trim', x=(x0 - .02, x1 + .02), y=Y(1.0, 1.4), z=(.50, 2.44), depth=.015, mirror=False)
                for q in range(2):
                    a, b = x0 + .03 + q * .43, x0 + .40 + q * .43
                    for z0, z1 in ((.72, 1.42), (1.54, 2.36)):
                        m.box((a + b) / 2, -1.262, (z0 + z1) / 2, b - a, .02, z1 - z0, 'glass', 0)
            else:
                m.area(skin, 'glass', x=(x0, x1), y=Y(1.0, 1.4), z=(1.66, 2.40), depth=.01, mirror=False)
            m.area(skin, 'glass', x=(x0 + .04, x1 - .04), y=Y(1.0, 1.4), z=(2.53, 2.70), depth=.01, mirror=False)
    m.area(skin, 'rim', x=(-6.9, 6.0), y=(1.0, 1.4), z=(1.555, 1.60), depth=0)
    m.box(7.00, 0, .56, .16, 1.10, .16, 'trim', .04)
    m.box(-7.00, 0, .56, .16, 1.10, .16, 'trim', .04)
    m.box(6.58, 0, 3.10, .30, 1.10, .24, 'trim', .06)            # blank destination sign

    # One round headlamp in the middle of the front, proud of the cap.
    m.lathe([(-.03, .19), (.02, .19), (.05, .14), (.06, 0)],
            'light_front', (7.055, 0, 1.12), (1, 0, 0), 24)

    # Two bogies: small steel wheels and a dark frame behind the skirt.
    for bx in (3.9, -3.9):
        m.both(lambda q: m.box(bx, q * .98, .42, 2.5, .10, .22, 'trim', .03))
        for x in (bx - .85, bx + .85):
            m.both(lambda q: m.lathe([(-.05, .33), (.05, .33), (.05, .24), (.03, .22), (.03, 0)], 'steel', (x, q * .92, .33), (0, q, 0), 20))

    # Roof: low housing and the trolley pole, lowered and hooked down at the back.
    m.box(.2, 0, 3.38, 4.6, .95, .16, 'paint2', .06)
    m.box(-.6, 0, 3.48, .7, .5, .08, 'trim', .02)
    m.rod((-.5, 0, 3.52), (-6.2, 0, 3.57), .028, 'trim')
    m.box(-6.2, 0, 3.42, .08, .30, .30, 'trim', .02)

    # Interior: floor and two longitudinal bench rows.
    m.box(0, 0, .64, 11.4, 2.2, .40, 'trim', .02)
    for s in (1, -1):
        m.box(0, s * .72, 1.25, 11.2, .68, .16, 'trim', .04)
        m.box(0, s * 1.02, 1.55, 11.2, .14, .60, 'trim', .04, top=(1, .85))
