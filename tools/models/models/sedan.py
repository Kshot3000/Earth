"""Four-door fastback with a low nose and tapered deck."""
import kit


def build(m):
    kit.new_mat('paint', (.265, .28, .34), .24, .38)
    front, rear, r, track, tread = 1.42, -1.40, .335, .80, .215
    wells = [(x, s*track, r+.01, r+.055, .61) for x in (front, rear) for s in (-1, 1)]

    def panel(x, w, base, h):
        return x, [(0, base), (.88*w, base), (.979*w, base+.083),
                   (w, base+.208), (.991*w, h-.222), (w, h-.138),
                   (.959*w, h-.061), (.856*w, h-.018), (.55*w, h), (0, h+.012)]

    skin = m.loft([
        panel(-2.411,0.666,0.312,0.874),
        panel(-2.358,0.803,0.248,0.949),
        panel(-2.12,0.901,0.196,0.987),
        panel(-1.4,0.93,0.183,0.988),
        panel(-0.37,0.906,0.154,0.94),
        panel(0.67,0.907,0.156,0.902),
        panel(1.42,0.93,0.189,0.886),
        panel(2.146,0.853,0.217,0.765),
        panel(2.376,0.704,0.243,0.683),
        panel(2.42,0.483,0.291,0.633),
    ], 'paint', smooth=2, cuts=wells + [(-.068, 0, .832, 2.12, 1.363, .707)])

    def roof(x, w, sill, crown):
        return x, [(0, sill-.087), (w-.04, sill-.087), (w, sill),
                   (w-.115, crown-.074), (w-.17, crown-.022),
                   (w-.29, crown), (0, crown+.017)]

    canopy = m.loft([
        roof(-2.067,0.74,0.959,1.043),
        roof(-1.66,0.785,0.951,1.184),
        roof(-1.127,0.802,0.939,1.362),
        roof(-0.553,0.826,0.922,1.433),
        roof(0.194,0.821,0.885,1.397),
        roof(0.496,0.808,0.867,1.304),
        roof(1.308,0.795,0.85,0.958),
    ], 'paint', smooth=2, mats=lambda i, j: 'none' if j == 0 else None)
    m.area(canopy, 'glass', x=(-2.03, -1.14), y=(-.632, .632), z=(1.016, 1.365))
    m.area(canopy, 'glass', x=(.392, 1.312), y=(-.641, .641), z=(.918, 1.341))
    m.area(canopy, 'trim', x=(-1.332, .958), y=(.682, 1), z=(.958, 1.342))
    for a, b in ((-1.22, -.217), (-.118, .889)):
        m.area(canopy, 'glass', x=(a, b), y=(.694, 1), z=(.985, 1.31))
    m.area(canopy, 'trim', x=(-1.11, .871), y=(.731, 1), z=(.934, .962))

    m.area(skin, 'trim', x=(2.208, 2.5), y=(-.587, .587), z=(.273, .489), depth=.016)
    m.area(skin, 'light_front', x=(2.091, 2.46), y=(.42, .92), z=(.558, .625))
    m.area(skin, 'trim', x=(2.313, 2.5), y=(-.419, .419), z=(.539, .606))
    m.box(.951, 0, .83, .435, 1.44, .132, 'trim', .025)
    for z in (.324, .393, .457):
        m.box(2.399, 0, z, .039, .937, .012, 'rim', 0)
    m.area(skin, 'trim', x=(2.183, 2.48), y=(.643, .792), z=(.313, .504), depth=.014)

    # Wraparound tail blades above the inset licence panel.
    m.area(skin, 'trim', x=(-2.5, -2.12), y=(.27, .947), z=(.721, .842))
    m.area(skin, 'light_rear', x=(-2.5, -2.144), y=(.298, .92), z=(.758, .82))
    m.area(skin, 'trim', x=(-2.5, -2.344), y=(-.268, .268), z=(.474, .667), depth=.029)
    m.box(-2.39, 0, .568, .031, .398, .131, 'rim', .008)
    m.area(skin, 'trim', x=(-2.49, -1.991), z=(.165, .372))
    m.box(-2.376, 0, .868, .124, 1.366, .045, 'paint', .015)
    m.box(-2.403, 0, .339, .069, 1.34, .076, 'trim', .021)
    m.box(-2.405, 0, .789, .028, .584, .028, 'light_rear', .006)
    for y in (-.302, -.151, 0, .151, .302):
        m.box(-2.357, y, .302, .139, .021, .095, 'trim', .006)
    m.area(skin, 'light_rear', x=(-2.417, -2.274), y=(.616, .761), z=(.441, .467))

    for x in (-1.107, -.17, .968):
        m.area(skin, 'trim', x=(x, x+.013), y=(.72, 1.2), z=(.265, .89), depth=.006)
    for s in (-1, 1):
        m.box(.756, s*.95, 1.01, .168, .197, .099, 'paint', .033)
        m.box(.737, s*.815, .97, .083, .175, .062, 'trim')
        m.seat(.151, s*.37, .604)
        m.seat(-.737, s*.37, .608)
        for x in (-.938, -.023):
            m.box(x, s*.911, .813, .169, .04, .024, 'rim', .006)
        m.box(.677, s*.951, 1.011, .017, .149, .063, 'glass')
        m.box(-2.404, s*.497, .373, .067, .199, .074, 'rim', .019)
        m.box(-2.435, s*.497, .373, .023, .163, .046, 'trim', .01)
        m.box(.017, s*.894, .221, 1.939, .061, .052, 'trim', .014)

    for axle, x in (('F', front), ('R', rear)):
        for name, s in (('L', 1), ('R', -1)):
            m.wheel('wheel_' + axle + name, x, s*track, r, tread)

