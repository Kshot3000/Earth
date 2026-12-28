"""Charter fishing boat, 10.6 x 3.6 x 5.2. One node `body`.
Waterline at z = .45, keel cut flat at z = 0. Bow to +X.
High flared bow (deck 1.9), low flat stern (deck 1.15), big open cockpit
behind a cabin with an upper steering place under a canvas top at z = 3.9.
No mast, no sails."""
import math
import kit


def sec(x, w, keel, deck, low=.82):
    # Left half: bottom middle, V, flared side, gunwale, deck middle. A smaller `low` gives more flare.
    return (x, [(0, keel), (w * low * .55, keel + .08), (w * low, keel + .40),
                (w * (low + 2) / 3, deck - .30), (w, deck), (0, deck + .02)])


def build(m):
    kit.new_mat('paint', (.80, .80, .78), .35, .05)
    kit.new_mat('blue', (.03, .12, .36), .45, .05)
    kit.new_mat('window', (.012, .016, .022), .08, 0)
    skin = m.loft([
        sec(-5.25, 1.62, .40, 1.15, .88),   # flat stern
        sec(-5.10, 1.70, .22, 1.15, .90),
        sec(-4.20, 1.77, .05, 1.15, .92),
        sec(-2.00, 1.80, .00, 1.15, .94),
        sec(0.00, 1.80, .00, 1.19, .92),
        sec(1.50, 1.76, .02, 1.32, .86),
        sec(3.00, 1.52, .10, 1.56, .72),
        sec(4.20, 1.00, .28, 1.78, .52),    # flared bow
        sec(4.95, .46, .62, 1.88, .36),
        sec(5.32, .05, 1.10, 1.92, .30),    # pointed, and leaning forward
    ], 'paint', smooth=2, cuts=[(-2.95, 0, 1.10, 3.60, 2.80, .90)])  # the cockpit is cut into the deck
    m.area(skin, 'blue', z=(-.10, .47))                              # bottom paint up to the waterline
    m.area(skin, 'blue', x=(-5.4, 1.0), y=(1.45, 1.9), z=(.90, 1.02), depth=.004)
    m.area(skin, 'blue', x=(1.0, 5.4), y=(.01, 1.9), z=(.90, 1.02), depth=.004)

    # Cabin as one loft: upright back, raked windscreen, low trunk in front of it.
    def cab(x, w, top, base=1.10):
        return (x, [(0, base), (w, base), (w * .97, base + (top - base) * .55), (w * .90, top), (0, top + .05)])
    cabin = m.loft([cab(-1.15, 1.18, 2.42), cab(0, 1.18, 2.42), cab(1.10, 1.16, 2.42), cab(1.95, 1.08, 1.74),
                    cab(2.10, 1.04, 1.70), cab(2.80, .80, 1.66), cab(3.25, .50, 1.58)], 'white', smooth=2)
    for a, b in ((-.90, .02), (.14, 1.02)):                          # two side windows a side
        m.area(cabin, 'window', x=(a, b), y=(.9, 1.3), z=(1.68, 2.24), depth=.012)
    m.area(cabin, 'window', x=(1.24, 1.88), y=(-.30, .30), z=(1.6, 2.5), depth=.012, mirror=False)   # three front panes
    m.area(cabin, 'window', x=(1.24, 1.88), y=(.36, .90), z=(1.6, 2.5), depth=.012)
    m.box(2.65, 0, 1.73, .50, .50, .05, 'window', .01)               # deck hatch
    m.box(-1.16, -.25, 1.55, .04, .66, 1.62, 'trim', .008)           # cabin door and a window beside it
    m.box(-1.18, -.25, 1.95, .03, .50, .66, 'window', .006)
    m.box(-1.17, .62, 1.95, .03, .60, .56, 'window', .006)

    # Roof that reaches back over the cockpit, on two posts.
    m.box(-.45, 0, 2.50, 3.00, 2.42, .08, 'white', .03)
    m.both(lambda s: m.rod((-1.86, s * 1.12, 1.1), (-1.86, s * 1.12, 2.48), .025, 'steel', seg=8))

    # Upper steering place: low wall round it, dark wind screen, console, wheel and seat.
    m.sheet([(1.02, -.92, 2.52), (1.02, .92, 2.52), (.86, .86, 3.00), (.86, -.86, 3.00)], .05, 'white')
    m.sheet([(.87, -.84, 2.98), (.87, .84, 2.98), (.72, .76, 3.26), (.72, -.76, 3.26)], .02, 'window')
    m.both(lambda s: m.sheet([(1.0, s * .91, 2.52), (-.75, s * .91, 2.52), (-.75, s * .91, 2.90), (.87, s * .87, 3.00)], .05, 'white'))
    m.both(lambda s: m.rod((-.75, s * .91, 2.92), (.86, s * .87, 3.02), .016, 'steel', seg=6))
    m.box(.62, 0, 2.76, .34, .90, .48, 'white', .03, top=(.6, .95), shift=.05)
    axis = (-.8, 0, .6)
    m.lathe([(-.012, .19), (0, .205), (.012, .19), (0, .175), (-.012, .19)], 'trim', (.42, 0, 3.02), axis, 18, caps=False)
    for k in range(3):
        a = math.radians(90 + 120 * k)
        m.rod((.42, 0, 3.02), (.42 + .19 * .6 * math.sin(a), .19 * math.cos(a), 3.02 + .19 * .8 * math.sin(a)), .010, 'rim', seg=5)
    m.rod((.42, 0, 3.02), (.60, 0, 2.90), .025, 'trim', seg=6)
    m.box(-.18, 0, 2.70, .46, 1.10, .34, 'white', .02)
    m.box(-.16, 0, 2.91, .46, 1.10, .10, 'trim', .03)
    m.box(-.40, 0, 3.13, .09, 1.10, .40, 'trim', .03)

    # Blue canvas top on a steel frame, with the radar dome on it.
    m.loft([(x, [(0, z - .03), (.92, z - .13), (.93, z - .10), (.55, z), (0, z + .03)])
            for x, z in ((-.80, 4.26), (-.3, 4.33), (.3, 4.34), (.92, 4.26))], 'blue', smooth=1)
    for s in (1, -1):
        m.rod((.80, s * .88, 2.98), (.72, s * .88, 4.17), .02, 'steel', seg=8)
        m.rod((-.70, s * .90, 2.52), (-.62, s * .88, 4.18), .02, 'steel', seg=8)
        m.rod((-.70, s * .90, 2.90), (.72, s * .88, 4.14), .014, 'steel', seg=6)
        m.rod((-1.05, s * 1.02, 2.52), (-1.25, s * 1.02, 5.20), .010, 'white', r2=.005, seg=5)       # aerials
    m.lathe([(0, .10), (.05, .10), (.06, .27), (.16, .29), (.25, .22), (.28, 0)], 'white', (.1, 0, 4.34), seg=18)

    # Two long outriggers folded up and back.
    for s in (1, -1):
        m.box(.55, s * 1.14, 2.36, .16, .10, .14, 'steel', .01)
        m.rod((.55, s * 1.18, 2.36), (-2.95, s * 1.55, 5.05), .026, 'rim', r2=.010, seg=8)
        m.rod((-.72, s * .91, 2.88), (-.82, s * 1.325, 3.41), .012, 'steel', seg=6)

    # Four fishing rods standing in holders at the back edge of the roof.
    for y in (-.75, -.25, .25, .75):
        m.rod((-1.72, y, 2.50), (-1.80, y, 2.86), .026, 'steel', seg=8)
        m.rod((-1.75, y, 2.66), (-1.84, y, 3.06), .016, 'trim', seg=6)
        m.rod((-1.84, y, 3.06), (-2.20, y, 4.70), .008, 'trim', r2=.004, seg=5)
        m.lathe([(-.035, .045), (.035, .045)], 'rim', (-1.88, y, 2.96), (0, 1, 0), 10)

    # Cockpit: floor, padded rim, fish box at the stern and a chair on a post.
    m.box(-2.95, 0, .67, 3.60, 2.78, .06, 'white', 0)
    for k in range(9):
        m.box(-2.95, -1.12 + k * .28, .705, 3.50, .24, .015, 'wood', 0)
    m.both(lambda s: m.box(-2.98, s * 1.43, 1.20, 3.66, .12, .12, 'trim', .02))
    m.box(-4.78, 0, 1.20, .12, 2.90, .12, 'trim', .02)
    m.box(-4.50, 0, .92, .42, 1.50, .44, 'white', .03)
    m.lathe([(0, .20), (.03, .20), (.05, .05), (.42, .05)], 'steel', (-3.05, 0, .70), seg=14)
    m.box(-3.05, 0, 1.15, .50, .52, .08, 'wood', .02)
    m.box(-2.82, 0, 1.42, .06, .52, .48, 'wood', .02)
    m.both(lambda s: m.box(-3.05, s * .28, 1.33, .46, .05, .04, 'wood', .01))
    m.both(lambda s: m.rod((-3.22, s * .28, 1.16), (-3.22, s * .28, 1.33), .015, 'steel', seg=5))

    # Ladder from the cockpit to the roof, on the left side.
    for y in (.52, .92):
        m.rod((-2.18, y, .70), (-1.93, y, 2.52), .018, 'steel', seg=6)
        m.rod((-1.93, y, 2.52), (-1.90, y, 3.05), .018, 'steel', seg=6)
    for k in range(6):
        t = (k + .7) / 6.3
        m.rod((-2.18 + .25 * t, .52, .70 + 1.82 * t), (-2.18 + .25 * t, .92, .70 + 1.82 * t), .015, 'steel', seg=5)

    # Railings on bow and stern, posts down to the deck.
    def line(points, r, mat='steel'):
        for a, b in zip(points, points[1:]):
            m.rod(a, b, r, mat, seg=6)

    for s in (1, -1):
        posts = ((1.60, 1.64, 1.98, 1.30), (2.60, 1.52, 2.14, 1.45), (3.50, 1.24, 2.28, 1.62), (4.35, .82, 2.40, 1.76), (5.05, .30, 2.48, 1.86))
        line([(x, s * y, z) for x, y, z, _ in posts] + [(5.24, 0, 2.50)], .016)
        for x, y, z, foot in posts:
            m.rod((x, s * (y - .03), foot), (x, s * y, z), .012, 'steel', seg=6)
        m.box(4.10, s * .72, 1.80, .20, .05, .05, 'steel', .005)         # cleats
        m.box(-4.95, s * 1.35, 1.19, .20, .05, .05, 'steel', .005)

    # Four fenders hanging from the side, swim step at the stern.
    for x in (1.0, -2.5):
        for s in (1, -1):
            m.lathe([(0, .02), (.03, .055), (.07, .07), (.37, .07), (.41, .055), (.44, .02)],
                    'white', (x, s * 1.78, .55), (0, 0, 1), 12)
            m.rod((x, s * 1.78, .99), (x, s * 1.66, 1.18), .008, 'trim', seg=4)
    m.box(-5.36, 0, .56, .34, 2.20, .06, 'wood', .01)
    m.both(lambda s: m.rod((-5.24, s * .8, .42), (-5.48, s * .8, .54), .02, 'steel', seg=6))
