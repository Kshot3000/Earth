"""Small cruising sailboat, sails down, 8.2 x 2.7 x 11.5. One node `body`.
z = 0 is the waterline minus .45, so the keel is cut flat at z = 0.
Bow to +X. Mast at x = .6, boom at z = 2.1."""
import kit


def sec(x, w, keel, deck):
    # Left half: bottom middle, V, side, gunwale, deck middle.
    return (x, [(0, keel), (w * .55, keel + .09), (w * .90, keel + .38),
                (w, deck - .28), (w * .94, deck), (0, deck + .02)])


def build(m):
    kit.new_mat('paint', (.78, .78, .76), .45, .05)
    kit.new_mat('blue', (.05, .25, .65), .55, .05)
    skin = m.loft([
        sec(-4.10, 1.02, .45, 1.25),   # flat raked transom
        sec(-3.90, 1.12, .25, 1.22),
        sec(-3.20, 1.28, .06, 1.18),
        sec(-2.00, 1.34, .00, 1.15),
        sec( 0.00, 1.35, .00, 1.12),
        sec( 1.50, 1.30, .00, 1.13),
        sec( 2.80, 1.10, .06, 1.18),   # bow line rising
        sec( 3.60, .62, .22, 1.32),
        sec( 4.08, .10, .50, 1.44),   # pointed bow
    ], 'paint', smooth=2, cuts=[(-2.35, 0, 1.10, 2.70, 1.50, .90)])    # the cockpit is cut into the deck
    m.area(skin, 'blue', x=(-4.2, 2.0), y=(.80, 1.40), z=(.92, 1.03), depth=.004)  # stripe under the edge
    m.area(skin, 'blue', x=(2.0, 4.02), y=(.02, 1.40), z=(.92, 1.03), depth=.004)
    m.area(skin, 'blue', z=(-.10, .47))                                            # painted bottom, up to the waterline

    # Low cabin that slopes down to the foredeck, with three long dark windows a side.
    def cab(x, w, top):
        return (x, [(0, 1.05), (w, 1.05), (w * .90, top), (w * .74, top + .05), (0, top + .09)])
    cabin = m.loft([cab(-1.0, .98, 1.62), cab(.4, .98, 1.62), cab(1.4, .86, 1.55), cab(2.1, .68, 1.42), cab(2.6, .50, 1.24)], 'white', smooth=2)
    kit.new_mat('window', (.012, .016, .022), .08, 0)
    for a, b in ((-.72, -.12), (.06, .62), (.80, 1.30)):
        m.area(cabin, 'window', x=(a, b), y=(.4, 1.2), z=(1.33, 1.51), depth=.01)
    m.box(-.98, 0, 1.18, .06, .62, .92, 'wood', .008)                              # way down into the cabin
    for z in (.95, 1.17, 1.39):
        m.box(-1.012, 0, z, .01, .60, .012, 'trim', 0)
    m.box(-.50, 0, 1.725, .92, .68, .05, 'white', .015)                            # sliding hatch on two rails
    m.both(lambda s: m.box(-.15, s * .37, 1.705, 1.60, .03, .05, 'wood', .005))
    m.box(1.45, 0, 1.64, .50, .50, .04, 'window', .01)                             # skylight
    m.both(lambda s: m.rod((-.6, s * .66, 1.72), (1.1, s * .60, 1.69), .014, 'wood', seg=6))   # hand rails

    # Cockpit: floor, two benches with wooden tops, and a low rim round it.
    m.box(-2.35, 0, .67, 2.70, 1.50, .06, 'white', 0)
    m.both(lambda s: m.box(-2.35, s * .56, .85, 2.70, .38, .32, 'white', .01))
    for k in range(4):
        m.both(lambda s, k=k: m.box(-2.35, s * (.42 + k * .095), 1.02, 2.62, .08, .03, 'wood', .004))
    m.box(-3.55, 0, .88, .30, 1.46, .38, 'white', .01)
    m.both(lambda s: m.box(-2.36, s * .78, 1.21, 2.80, .06, .20, 'white', .015))
    m.box(-3.73, 0, 1.22, .06, 1.60, .18, 'white', .015)
    for s in (-1, 1):                                                              # winches
        m.lathe([(0, .07), (.05, .05), (.12, .05), (.15, .065), (.17, .065)], 'steel', (-1.9, s * .92, 1.16), seg=12)

    # Mast with one pair of spreaders, and the boom.
    m.rod((.6, 0, 1.0), (.6, 0, 11.5), .055, 'rim', r2=.042, seg=12)
    m.both(lambda s: m.rod((.6, 0, 6.40), (.45, s * .78, 6.48), .024, 'rim', r2=.016, seg=8))
    m.rod((.6, 0, 2.12), (-2.75, 0, 2.12), .045, 'rim', seg=10)
    m.rod((-2.55, 0, 2.10), (-2.45, 0, 1.0), .012, 'steel', seg=6)                 # main sheet

    # Rigging: every wire ends on the mast, a spreader or the deck.
    m.rod((.62, 0, 11.0), (4.0, 0, 1.44), .009, 'steel', seg=4)                    # forestay
    m.rod((.58, 0, 11.42), (-4.03, 0, 1.24), .009, 'steel', seg=4)                 # backstay

    def shroud(s):
        m.rod((.6, 0, 10.95), (.45, s * .77, 6.48), .009, 'steel', seg=4)
        m.rod((.45, s * .77, 6.48), (.45, s * 1.24, 1.12), .009, 'steel', seg=4)
        m.rod((.6, 0, 6.35), (.15, s * 1.24, 1.12), .009, 'steel', seg=4)
    m.both(shroud)

    # Main sail folded on the boom under a blue cover; the front sail rolled round its stay.
    m.loft([(x, [(0, 2.08), (w, 2.14), (w * .9, 2.14 + h * .55), (w * .35, 2.12 + h), (0, 2.13 + h)])
            for x, w, h in ((-2.68, .06, .10), (-2.0, .10, .20), (-.8, .13, .28), (.3, .14, .38), (.70, .10, .62))], 'blue', smooth=2)
    stay = (-3.38, 0, 9.56)
    m.lathe([(.16, 0), (.16, .10), (.20, .06), (.27, .06), (.31, .10), (.31, 0)], 'trim', (4.0, 0, 1.44), stay, 12)
    m.lathe([(.36, .02), (.60, .055), (1.4, .080), (6.0, .062), (9.3, .028), (9.4, .012)], 'white', (4.0, 0, 1.44), stay, 12)

    # Rudder on the stern, with the tiller over the cockpit.
    m.box(-4.20, 0, .68, .30, .05, 1.16, 'wood', .012)
    m.rod((-4.22, 0, 1.27), (-3.0, 0, 1.40), .028, 'wood', r2=.018, seg=8)

    # Railings at bow and stern, posts between them and one wire along each side.
    def line(points, r, mat='steel'):
        for a, b in zip(points, points[1:]):
            m.rod(a, b, r, mat, seg=6)

    def rails(s):
        bow = [(2.75, s * 1.00, 1.76), (3.55, s * .56, 1.86), (4.02, 0, 1.94)]
        aft = [(-2.95, s * 1.18, 1.74), (-3.85, s * 1.02, 1.76), (-4.02, s * .45, 1.77)]
        line(bow, .014)
        line(aft, .014)
        for x, y, z, foot in ((2.75, 1.00, 1.76, 1.15), (3.55, .56, 1.86, 1.28), (-2.95, 1.18, 1.74, 1.14), (-3.85, 1.02, 1.76, 1.18), (-4.02, .45, 1.77, 1.20),
                              (1.1, 1.22, 1.72, 1.10), (-1.0, 1.24, 1.70, 1.10)):
            m.rod((x, s * y, foot), (x, s * y, z), .012, 'steel', seg=6)
        line([bow[0], (1.1, s * 1.22, 1.72), (-1.0, s * 1.24, 1.70), aft[0]], .006)
    m.both(rails)

    # Four fenders hanging from the wire, and cleats on the deck.
    for x in (1.0, -1.5):
        def fender(s, x=x):
            m.lathe([(0, .02), (.03, .055), (.07, .07), (.37, .07), (.41, .055), (.44, .02)], 'white', (x, s * 1.345, .55), (0, 0, 1), 12)
            m.rod((x, s * 1.345, .98), (x, s * 1.235, 1.70), .008, 'trim', seg=4)
        m.both(fender)
    m.box(3.72, 0, 1.40, .20, .05, .05, 'steel', .005)
    for x in (1.9, -3.4):
        m.both(lambda s, x=x: m.box(x, s * 1.12, 1.18, .20, .05, .05, 'steel', .005))
