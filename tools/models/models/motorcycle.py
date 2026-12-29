"""Riderless road twin with two rotating open-spoke wheels."""
import math
import kit


def build(m):
    kit.new_mat('paint', (.68, .064, .024), .22, .38)
    front, rear, r = .77, -.77, .33
    for name, x, w in (('wheel_FL', front, .069), ('wheel_RL', rear, .092)):
        center = (x, 0, r)
        m.part(name, center)
        axis = (0, 1, 0)
        m.lathe([(-w*.69, .223), (-w, .26), (-w*.89, .301), (-w*.5, .325),
                 (0, r), (w*.5, .325), (w*.89, .301), (w, .26), (w*.69, .223)],
                'tire', center, axis, 32, caps=False)
        m.lathe([(-w*.74, .235), (-w*.72, .206), (w*.72, .206), (w*.74, .235)],
                'rim', center, axis, 32, caps=False)
        m.rod((x, -.113, r), (x, .113, r), .047, 'rim', seg=16)
        m.lathe([(.062, .046), (.062, .139), (.070, .139), (.070, .046)],
                'rim', center, axis, 24, caps=False)
        for i in range(7):
            a = i * math.tau / 7
            def spoke(t, offset):
                return x + t*math.cos(a+offset), 0, r + t*math.sin(a+offset)

            m.sheet([spoke(.038, -.42), spoke(.211, .12), spoke(.211, .22),
                     spoke(.038, .43)], .031, 'trim')
        m.part('body')

    def station(x, w, bottom, top):
        return x, [(0, bottom), (.76*w, bottom+.012), (w, (bottom+top)/2),
                   (.81*w, top-.022), (0, top)]

    m.loft([station(-.218, .102, .71, .797), station(.031, .207, .619, .927),
            station(.265, .191, .654, .943), station(.422, .074, .783, .864)], 'paint')
    m.loft([station(-.953, .106, .778, .845), station(-.69, .166, .761, .882),
            station(-.411, .185, .681, .801), station(-.154, .124, .705, .769)], 'trim')
    m.loft([station(-.986, .084, .747, .797), station(-.689, .137, .71, .799),
            station(-.321, .142, .565, .732), station(-.174, .113, .622, .736)], 'paint')
    m.box(.009, 0, .409, .423, .304, .296, 'trim', .068)
    m.box(.137, 0, .596, .248, .337, .219, 'rim', .026, shift=.081)
    for s in (-1, 1):
        y = s*.12
        m.rod((front, y, r), (.49, y, .99), .024, 'rim', seg=12)
        m.rod((front, y, r), (.643, y, .627), .036, 'trim')
        # Keep the arms and shocks outside the wider rear tire.
        y = s*.145
        m.rod((rear, y, r), (-.14, y, .394), .037, 'trim')
        m.rod((rear+.057, y, r), (-.43, y, .73), .024, 'rim')
        m.rod((-.612, y, .749), (-.161, y, .386), .03, 'trim')
        m.rod((-.161, s*.12, .386), (.438, s*.031, .847), .029, 'paint')
        m.rod((.412, 0, .954), (.324, s*.274, 1.014), .016, 'rim')
        m.rod((.332, s*.259, 1.012), (.286, s*.425, 1.03), .022, 'trim')
    m.rod((.447, 0, .814), (.412, 0, .98), .05, 'trim')
    m.box(.478, 0, .94, .182, .289, .069, 'trim', .009)
    m.rod((.473, 0, .823), (.641, 0, .823), .112, 'trim', seg=20)
    m.rod((.635, 0, .823), (.659, 0, .823), .093, 'light_front', seg=20)
    m.box(-.982, 0, .781, .045, .163, .052, 'light_rear')

    # Shaft drive inside the negative-Y swingarm, with a fixed final-drive case.
    m.lathe([(-.186, .051), (-.168, .084), (-.123, .084), (-.101, .062)],
            'rim', (rear, 0, r), (0, 1, 0), 20)
    m.rod((rear, -.195, r), (rear, -.179, r), .038, 'trim', seg=16)

    # Mirrors, cylinder fins and paired header pipes.
    for s in (-1, 1):
        m.rod((.333, s*.252, 1.012), (.41, s*.338, 1.152), .009, 'rim')
        m.box(.406, s*.345, 1.16, .052, .129, .082, 'trim', .02)
        m.box(.38, s*.345, 1.16, .009, .107, .059, 'rim', .004)
        m.lathe([(.143, .129), (.178, .125), (.199, .108), (.209, .069)],
                'rim', (-.061, 0, .404), (0, s, 0), 20)
        m.rod((-.061, s*.204, .404), (-.061, s*.218, .404), .069, 'trim', seg=16)
        m.rod((-.166, s*.114, .344), (-.166, s*.262, .344), .018, 'trim')
        points = [(.22, s*.091, .624), (.36, s*.091, .532), (.381, s*.098, .34),
                  (.292, s*.142, .221), (-.271, s*.226, .219), (-.471, s*.251, .316)]
        for a, b in zip(points, points[1:]):
            m.rod(a, b, .029, 'rim')
        m.lathe([(0, .032), (.178, .069), (.409, .068), (.426, .052)],
                'trim', points[-2], (-1, s*.125, .468), 16)
        m.rod((-.633, s*.268, .388), (-.678, s*.274, .41), .055, 'rim', seg=16)
    for i in range(5):
        m.box(.108+i*.012, 0, .538+i*.032, .262, .364, .017, 'trim', 0)

    # Front mudguard follows the tire and joins both fork legs.
    for i in range(12):
        a = .72 + i*.167
        b = a + .167

        def edge(t, y):
            return front + .363*math.cos(t), y, r + .363*math.sin(t)

        m.sheet([edge(a, -.085), edge(b, -.085), edge(b, .085), edge(a, .085)], .018, 'paint')
    for s in (-1, 1):
        m.rod((.635, s*.119, .644), (.641, s*.069, .668), .021, 'trim')
        m.rod((.504, s*.105, .944), (.49, s*.207, .932), .014, 'rim')
        m.box(.492, s*.207, .933, .059, .055, .043, 'light_front', .012)
        m.rod((-.689, s*.146, .387), (-.49, s*.146, .651), .038, 'trim')
    m.rod((.095, 0, .917), (.095, 0, .953), .058, 'rim', seg=16)
