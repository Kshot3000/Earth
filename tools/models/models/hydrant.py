"""Red cast-iron hydrant, 0.4 x 0.5 x 0.8 m. Front outlet faces +X,
side outlets along Y. 'red' body, 'steel' caps and bolts."""

import math


def build(m):
    # Barrel in one lathe profile: base flange, slight taper, second flange
    # at z = .46-.50, upper barrel and bonnet neck, closed flat at z = .66.
    m.lathe([(0, 0), (0, .17), (.035, .17), (.04, .125),
             (.46, .096), (.46, .135), (.50, .135), (.50, .103),
             (.58, .098), (.58, .112), (.62, .112), (.62, .095),
             (.66, .095), (.66, 0)], 'red', (0, 0, 0), seg=14)

    # Base flange: 8 steel hex bolts on a .145 circle.
    for k in range(8):
        a = math.radians(22.5 + 45 * k)
        m.lathe([(0, .019), (.02, .015)], 'steel',
                (.145 * math.cos(a), .145 * math.sin(a), .030), seg=6)
    # Second flange: 6 steel hex bolts on a .115 circle.
    for k in range(6):
        a = math.radians(30 + 60 * k)
        m.lathe([(0, .015), (.018, .012)], 'steel',
                (.115 * math.cos(a), .115 * math.sin(a), .495), seg=6)

    # Side outlets along Y: red boss, steel hex nut, steel domed cap to
    # y = +/-.25, with a five-sided face nut on the cap.
    def side(s):
        m.lathe([(0, .052), (.08, .052), (.112, .058)], 'red',
                (0, s * .03, .38), (0, s, 0), seg=12)
        m.lathe([(0, .070), (.055, .062)], 'steel',
                (0, s * .135, .38), (0, s, 0), seg=6)
        m.lathe([(0, .072), (.03, .070), (.055, .050), (.06, .028)], 'steel',
                (0, s * .19, .38), (0, s, 0), seg=12)
        m.lathe([(0, .024), (.014, .019)], 'steel',
                (0, s * .236, .38), (0, s, 0), seg=5)
    m.both(side)

    # Larger front outlet (+X): red boss, steel hex nut, steel cap to x = .21.
    m.lathe([(0, .070), (.08, .066), (.112, .070)], 'red',
            (.03, 0, .38), (1, 0, 0), seg=12)
    m.lathe([(0, .085), (.05, .078)], 'steel',
            (.135, 0, .38), (1, 0, 0), seg=6)
    m.lathe([(0, .070), (.015, .062), (.025, .038)], 'steel',
            (.185, 0, .38), (1, 0, 0), seg=12)

    # Domed bonnet on the neck, z = .66 to .775.
    m.lathe([(0.66, .108), (0.70, .100), (0.73, .080), (0.755, .052),
             (0.768, .028), (0.775, 0)], 'red', (0, 0, 0), seg=12)

    # Five ribs: thin red sheets following the dome arc, root inside the dome.
    outer = [(.115, .662), (.106, .695), (.086, .732), (.030, .772)]
    inner = [(.018, .764), (.044, .750), (.090, .688), (.103, .657)]
    for k in range(5):
        a = math.radians(36 + 72 * k)
        pts = [(math.cos(a) * r, math.sin(a) * r, z) for r, z in outer]
        pts += [(math.cos(a) * r, math.sin(a) * r, z) for r, z in reversed(inner)]
        m.sheet(pts, .006, 'red')

    # Five-sided steel nut on top, to z = .815.
    m.lathe([(0, .042), (.03, .042), (.03, .026), (.05, .026)], 'steel',
            (0, 0, .765), seg=5)
