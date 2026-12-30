"""Four-seat high-wing propeller aircraft. The worked example for aircraft: fuselage as a loft, wing(), prop as its own node."""
import kit


def sec(x, w, zb, belt, top, roof=.62):
    # Left half of a cross-section: bottom, belly, side, belt line (foot of the windows), roof edge, roof, top middle.
    return (x, [(0, zb), (w * .72, zb + .05), (w, zb + (belt - zb) * .45), (w, belt), (w * .90, top - .07), (w * roof, top), (0, top + .02)])


def build(m):
    kit.new_mat('paint', (.75, .76, .78), .3, .1)
    st = [
        sec(-5.40, .05, 1.42, 1.50, 1.60), sec(-4.20, .20, 1.22, 1.50, 1.70), sec(-2.90, .38, 1.02, 1.52, 1.80),
        sec(-1.75, .50, .88, 1.54, 1.90),                                      # 3 foot of the back window
        sec(-1.15, .54, .83, 1.55, 2.10), sec(-1.08, .54, .83, 1.55, 2.12),    # 4 5
        sec(-.22, .56, .80, 1.55, 2.14), sec(-.14, .56, .80, 1.55, 2.14),      # 6 7 middle pillar
        sec(.72, .56, .80, 1.55, 2.12), sec(.80, .56, .80, 1.55, 2.10),        # 8 9 front pillar
        sec(1.42, .53, .82, 1.50, 1.66),                                       # 10 foot of the windscreen
        sec(2.10, .48, .88, 1.42, 1.60), sec(2.50, .40, .96, 1.40, 1.55), sec(2.64, .27, 1.08, 1.40, 1.50),
    ]

    skin = m.loft(st, 'paint', smooth=2, mats=lambda i, j: 'glass' if (j == 3 and i in (5, 7)) or (j in (4, 5) and i in (3, 9)) else None)
    m.area(skin, 'trim', x=(-4.6, 2.3), y=(.1, .7), z=(1.33, 1.40), depth=.003)            # stripe
    for x in (.62, -.20):                                                                   # door gaps
        m.area(skin, 'trim', x=(x, x + .012), y=(.4, .7), z=(.90, 1.55), depth=.008)
    m.area(skin, 'trim', x=(2.40, 2.7), y=(.14, .34), z=(1.18, 1.32), depth=.03)           # air intakes

    # Wing: slight upward angle towards the tips, straight inside, tapering outside.
    m.wing([(.62, -5.5, 2.29, 1.05, .11), (.72, -5.35, 2.28, 1.15, .14), (.80, -2.7, 2.22, 1.55, .19), (.80, 0, 2.17, 1.55, .20),
            (.80, 2.7, 2.22, 1.55, .19), (.72, 5.35, 2.28, 1.15, .14), (.62, 5.5, 2.29, 1.05, .11)], 'paint')
    m.both(lambda s: m.rod((.30, s * .40, .90), (.20, s * 2.65, 2.18), .035, 'paint'))
    m.wing([(-4.45, -1.7, 1.58, .62, .06), (-4.25, 0, 1.58, .98, .09), (-4.45, 1.7, 1.58, .62, .06)], 'paint')
    m.wing([(-3.55, 0, 1.68, 1.75, .06), (-4.05, 0, 1.85, 1.30, .09), (-4.72, 0, 2.70, .72, .06)], 'paint', up=(0, 1, 0))
    m.both(lambda s: m.box(.63, s * 5.42, 2.29, .08, .10, .05, 'light_front', .01))
    m.box(-5.42, 0, 1.58, .05, .06, .06, 'light_rear', .01)
    m.box(-4.98, 0, 2.66, .10, .05, .06, 'light_rear', .01)
    m.both(lambda s: m.seat(.18, s * .26, 1.18, .44))
    m.box(.98, 0, 1.52, .20, .90, .16, 'trim', .03)

    # Fixed undercarriage, lathe tyres only.
    def tyre(x, yy, r, w):
        m.lathe([(-w / 2, r * .66), (-w / 2, r * .90), (-w * .28, r),
                 (w * .28, r), (w / 2, r * .90), (w / 2, r * .66)],
                'tire', (x, yy, r), (0, 1, 0), 20)

    tyre(1.85, 0, .22, .14)          # nose wheel
    tyre(.20, 1.20, .30, .18)        # main wheels, 2.4 apart
    tyre(.20, -1.20, .30, .18)
    m.rod((1.85, 0, 1.02), (1.85, 0, .24), .035, 'trim')
    def leg(s):
        m.rod((.20, s * .32, .95), (.20, s * 1.20, .32), .04, 'trim')
    m.both(leg)

    m.both(lambda s: m.lathe([(0, .13), (.02, .12), (.03, 0)], 'rim', (.20, s * 1.28, .30), (0, s, 0), 14))   # hubs

    # Propeller: pivot at the nose, two twisted blades 1.9 across, pointed spinner.
    m.part('prop', (2.72, 0, 1.30))
    m.lathe([(0, .15), (.08, .145), (.20, .10), (.29, .04), (.31, 0)], 'paint', (2.63, 0, 1.30), (1, 0, 0), 20)
    m.wing([(2.78, .06, 1.30, .12, .05), (2.80, .45, 1.30, .17, .035), (2.77, .95, 1.30, .09, .015)], 'trim', up=(.75, 0, .66))
    m.wing([(2.78, -.95, 1.30, .09, .015), (2.80, -.45, 1.30, .17, .035), (2.78, -.06, 1.30, .12, .05)], 'trim', up=(.75, 0, -.66))
    m.part('body')
