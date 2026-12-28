"""City bicycle, no rider. Front to +X. Rider points are exact: saddle
(-.25, 0, .955), handlebar (.24, +/-.29, 1.0), pedal axle (-.05, 0, .30),
right pedal (.03, -.15, .17), left pedal (-.13, .15, .43), axles
(.53, 0, .34) and (-.52, 0, .34), wheel radius .34."""
import math


def wheel(m, name, axle):
    x, z = axle
    m.part(name, (x, 0, z))
    # Slim tyre: closed rectangular ring, r .315 to .34, .036 wide.
    m.lathe([(-.018, .315), (-.018, .34), (.018, .34), (.018, .315), (-.018, .315)],
            'tire', (x, 0, z), (0, 1, 0), seg=40, caps=False)
    # Slim rim ring: r .30 to .316, .024 wide.
    m.lathe([(-.012, .30), (-.012, .316), (.012, .316), (.012, .30), (-.012, .30)],
            'rim', (x, 0, z), (0, 1, 0), seg=40, caps=False)
    m.rod((x, -.045, z), (x, .045, z), .025, 'rim', seg=12)  # hub along Y
    for i in range(18):
        a = 2 * math.pi * i / 18
        s = 1 if i % 2 == 0 else -1
        m.rod((x + math.cos(a) * .03, s * .03, z + math.sin(a) * .03),
              (x + math.cos(a) * .30, s * .012, z + math.sin(a) * .30),
              .002, 'rim', seg=3)
    m.part('body')


def build(m):
    wheel(m, 'wheel_FL', (.53, .34))
    wheel(m, 'wheel_RL', (-.52, .34))

    bb = (-.05, 0, .30)          # pedal axle
    head_top = (.30, 0, .96)
    head_bot = (.36, 0, .78)
    seat_top = (-.27, 0, .90)

    # Frame in paint, all rods.
    m.rod(bb, seat_top, .02, 'paint')                       # seat tube
    m.rod(head_bot, bb, .02, 'paint')                       # down tube
    m.rod((.29, 0, .93), seat_top, .018, 'paint')           # top tube
    m.rod(head_top, head_bot, .022, 'paint')                # head tube
    for s in (1, -1):                                       # fork legs
        m.rod((.36, s * .03, .78), (.53, s * .035, .34), .012, 'paint')
        m.rod(bb[:1] + (s * .035,) + bb[2:], (-.52, s * .035, .34), .011, 'paint')  # chain stays
        m.rod((seat_top[0], s * .03, .88), (-.52, s * .035, .34), .011, 'paint')  # seat stays

    # Handlebar: bar in rim, grips in trim, stem in rim.
    m.rod((.24, .29, 1.0), (.24, -.29, 1.0), .014, 'rim')
    for s in (1, -1):
        m.rod((.24, s * .20, 1.0), (.24, s * .30, 1.0), .02, 'trim', seg=12)
    m.rod(head_top, (.24, 0, 1.0), .014, 'rim')             # stem

    # Saddle in trim: a padded shell, wide at the back, with a slim nose.
    m.loft([
        (.02, [(0, .915), (.014, .918), (.020, .930), (.013, .940), (0, .942)]),
        (-.08, [(0, .905), (.022, .910), (.032, .930), (.022, .946), (0, .949)]),
        (-.20, [(0, .895), (.055, .905), (.075, .930), (.055, .950), (0, .954)]),
        (-.31, [(0, .890), (.080, .900), (.105, .928), (.080, .954), (0, .957)]),
        (-.37, [(0, .905), (.055, .912), (.075, .930), (.055, .948), (0, .950)]),
    ], 'trim', smooth=2)
    m.rod((-.27, 0, .88), (-.25, 0, .935), .013, 'rim')  # seat post

    # Drivetrain: chain ring and rear cog in rim, chain in trim, cranks in rim.
    m.lathe([(-.015, .09), (-.015, .10), (.015, .10), (.015, .09), (-.015, .09)],
            'rim', bb, (0, 1, 0), seg=24, caps=False)
    m.lathe([(-.015, .03), (-.015, .038), (.015, .038), (.015, .03), (-.015, .03)],
            'rim', (-.52, -.05, .34), (0, 1, 0), seg=16, caps=False)
    m.rod((-.05, -.06, .39), (-.52, -.06, .378), .006, 'trim', seg=5)  # chain, top
    m.rod((-.05, -.06, .21), (-.52, -.06, .302), .006, 'trim', seg=5)  # chain, bottom
    m.rod(bb, (.03, -.15, .17), .012, 'rim')                 # right crank
    m.rod(bb, (-.13, .15, .43), .012, 'rim')                 # left crank
    m.box(.03, -.15, .17, .11, .07, .018, 'trim', .004)      # right pedal
    m.box(-.13, .15, .43, .11, .07, .018, 'trim', .004)      # left pedal

    # Mudguards: thin bands with a gap above the tyre, held by a stay on each side.
    for x, a0, a1 in ((.53, 62, 200), (-.52, 28, 195)):
        q = [math.radians(a0 + (a1 - a0) * i / 14) for i in range(15)]
        at = lambda a, y, r=.363: (x + math.cos(a) * r, y, .34 + math.sin(a) * r)
        for c, d in zip(q, q[1:]):
            m.sheet([at(c, -.026), at(c, .026), at(d, .026), at(d, -.026)], .003, 'paint')
        for y in (-.03, .03):
            m.rod((x, y * 1.3, .34), at(q[-2], y * .85), .003, 'rim', seg=5)
    # Brake cable, bell, and lamps on the head tube and the rear mudguard.
    m.rod((.25, .10, 1.0), (.345, .028, .84), .003, 'trim', seg=5)
    m.lathe([(0, .022), (.012, .021), (.020, .012), (.022, 0)], 'rim', (.24, -.13, 1.014), (0, 0, 1), 14)
    m.rod((.33, 0, .87), (.40, 0, .87), .010, 'trim', seg=8)
    m.lathe([(0, .018), (.03, .034), (.045, .036)], 'trim', (.385, 0, .87), (1, 0, 0), 18)
    m.lathe([(.040, .031), (.050, .028), (.054, 0)], 'light_front', (.385, 0, .87), (1, 0, 0), 18)
    m.box(-.868, 0, .47, .03, .05, .055, 'trim', .005)
    m.box(-.882, 0, .47, .014, .044, .046, 'light_rear', .005)
