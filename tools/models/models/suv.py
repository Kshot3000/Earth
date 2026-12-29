"""Two-row utility vehicle with sculpted shoulders and a framed liftgate."""
import kit


def build(m):
    kit.new_mat('paint', (.095, .224, .29), .24, .38)
    front, rear, r, track, tread = 1.42, -1.40, .37, .82, .24
    wells = [(x, s*track, r+.01, r+.055, .61) for x in (front, rear) for s in (-1, 1)]

    def panel(x, w, base, h):
        return x, [(0, base), (.88*w, base), (.979*w, base+.083),
                   (w, base+.208), (.991*w, h-.222), (w, h-.138),
                   (.959*w, h-.061), (.856*w, h-.018), (.55*w, h), (0, h+.012)]

    skin = m.loft([
        panel(-2.34,0.729,0.364,1.119),
        panel(-2.304,0.84,0.294,1.133),
        panel(-2.144,0.936,0.246,1.141),
        panel(-1.45,0.968,0.239,1.132),
        panel(-0.53,0.948,0.214,1.086),
        panel(0.55,0.948,0.214,1.056),
        panel(1.42,0.967,0.24,1.043),
        panel(2.06,0.923,0.265,1.003),
        panel(2.298,0.817,0.312,0.94),
        panel(2.375,0.648,0.35,0.883),
    ], 'paint', smooth=2, cuts=wells + [(-.1, 0, .964, 2.26, 1.395, .713)])

    def roof(x, w, sill, crown):
        return x, [(0, sill-.087), (w-.04, sill-.087), (w, sill),
                   (w-.115, crown-.074), (w-.17, crown-.022),
                   (w-.29, crown), (0, crown+.017)]

    canopy = m.loft([
        roof(-2.286,0.839,1.112,1.21),
        roof(-2.047,0.864,1.113,1.605),
        roof(-1.856,0.877,1.104,1.68),
        roof(-0.43,0.879,1.056,1.699),
        roof(0.294,0.868,1.046,1.655),
        roof(0.544,0.856,1.042,1.564),
        roof(1.29,0.825,1.027,1.116),
    ], 'paint', smooth=2, mats=lambda i, j: 'none' if j == 0 else None)
    m.area(canopy, 'trim', x=(-2.31, -1.981), y=(-.71, .71), z=(1.139, 1.641))
    m.area(canopy, 'glass', x=(-2.31, -2.024), y=(-.657, .657), z=(1.199, 1.588))
    m.area(canopy, 'glass', x=(.495, 1.32), y=(-.704, .704), z=(1.085, 1.58))
    m.area(canopy, 'trim', x=(-1.885, .969), y=(.751, 1), z=(1.096, 1.579))
    for a, b in ((-1.821, -1.264), (-1.173, -.262), (-.151, .897)):
        m.area(canopy, 'glass', x=(a, b), y=(.754, 1), z=(1.134, 1.538))

    m.area(skin, 'trim', x=(2.268, 2.6), y=(-.49, .49), z=(.457, .83), depth=.018)
    m.area(skin, 'light_front', x=(2.063, 2.5), y=(.488, 1), z=(.743, .845))
    m.area(skin, 'trim', z=(.2, .343))
    for z in (.495, .574, .653, .732, .811):
        m.box(2.349, 0, z, .04, .936, .018, 'rim', 0)
    m.box(2.306, 0, .372, .134, 1.41, .092, 'trim', .033)
    m.box(.924, 0, .994, .436, 1.49, .155, 'trim', .035)

    # Dark bezels with inset lenses and a recessed rear plate.
    m.area(skin, 'trim', x=(-2.4, -2.153), y=(.495, .901), z=(.692, 1.079))
    m.area(skin, 'light_rear', x=(-2.4, -2.217), y=(.542, .797), z=(.721, 1.058))
    m.area(skin, 'trim', x=(-2.4, -2.28), y=(-.267, .267), z=(.643, .851), depth=.043)
    m.box(-2.303, 0, .745, .023, .391, .139, 'rim', .009)
    m.box(-2.297, 0, .421, .172, 1.678, .187, 'trim', .052)
    m.area(skin, 'trim', x=(-2.4, -2.18), y=(.493, .884), z=(.789, .996))
    m.area(skin, 'light_rear', x=(-2.4, -2.213), y=(.738, .797), z=(.788, .994))
    m.box(-2.345, 0, .918, .044, .977, .056, 'trim', .014)
    m.box(-2.381, 0, .395, .031, 1.062, .063, 'rim', .009)
    m.box(-2.069, 0, 1.635, .229, 1.319, .068, 'paint', .023)
    m.box(-2.179, 0, 1.632, .031, .496, .039, 'light_rear')
    m.rod((-2.274, .04, 1.233), (-2.236, -.503, 1.288), .018, 'trim')

    for x in (-1.189, -.216, .947):
        m.area(skin, 'trim', x=(x, x+.013), y=(.72, 1.2), z=(.334, 1.071), depth=.006)
    for s in (-1, 1):
        m.box(.803, s*.984, 1.13, .182, .197, .118, 'trim', .022)
        m.box(.813, s*.866, 1.086, .091, .18, .066, 'paint')
        m.seat(.175, s*.414, .703)
        m.seat(-.802, s*.407, .727)
        for x in (front, rear):
            m.arch(x, s*.961, r+.01, r+.055, .049, .091)
        # Keep the distant rails flush when the kit omits the feet.
        rail_z = 1.69 if kit.LOD else 1.747
        m.rod((-1.67, s*.601, rail_z), (.052, s*.601, rail_z), .031, 'trim')
        for x in (-1.028, .034):
            m.box(x, s*.95, .971, .163, .032, .031, 'rim', .007)
        m.box(-2.374, s*.691, .458, .023, .185, .041, 'light_rear')
        for x in (-1.608, -.042):
            m.box(x, s*.601, 1.696, .143, .076, .102, 'trim')
        m.box(-2.34, s*.395, .936, .043, .205, .025, 'rim', .006)
        m.box(.718, s*.984, 1.13, .018, .144, .067, 'glass', .006)
    for axle, x in (('F', front), ('R', rear)):
        for name, s in (('L', 1), ('R', -1)):
            m.wheel('wheel_' + axle + name, x, s*track, r, tread)
