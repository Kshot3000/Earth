"""Gray squirrel on four feet, with an arched back and a bushy tail in an S. The pattern for small animals:
round rump, legs that begin well inside the body, paws of their own, and pale color only under the belly."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from goose import skin
import kit


def build(m):
    kit.new_mat('squirrel_gray', (.17, .15, .125), .95)
    kit.new_mat('squirrel_white', (.62, .60, .55), .95)
    kit.new_mat('squirrel_black', (.012, .012, .013), .35)
    kit.new_mat('squirrel_tail', (.215, .20, .175), 1)

    # Body: round rump, arched back, low slim shoulder. Only the underside is pale.
    skin(m, [(-.133, 0, .070, .014, .016), (-.118, 0, .074, .035, .038), (-.080, 0, .086, .048, .056), (-.030, 0, .096, .048, .056),
             (.025, 0, .094, .041, .047), (.075, 0, .088, .035, .039), (.115, 0, .096, .027, .030)],
         ['squirrel_gray', 'squirrel_white'], lambda x, y, z: 1 if x > -.08 and z < .060 else 0, seg=12)

    # Tail: thin at the root, very bushy along the back, and the tip rolls away again.
    m.part('tail', (-.110, 0, .080))
    skin(m, [(-.100, 0, .078, .018, .019), (-.140, 0, .074, .024, .027), (-.172, 0, .086, .034, .038), (-.186, 0, .120, .040, .046), (-.180, 0, .160, .042, .048),
             (-.176, 0, .196, .039, .043), (-.194, 0, .226, .029, .031), (-.226, 0, .236, .017, .017), (-.250, 0, .226, .004, .004)], 'squirrel_tail', seg=10)

    # Neck and head in one skin: almost no neck, a big round skull and a blunt nose.
    m.part('neck', (.095, 0, .100))
    skin(m, [(.080, 0, .092, .029, .032), (.115, 0, .108, .027, .031), (.145, 0, .124, .029, .031), (.172, 0, .128, .0275, .029),
             (.196, 0, .122, .020, .021), (.214, 0, .115, .013, .014), (.224, 0, .112, .006, .007)],
         ['squirrel_gray', 'squirrel_white'], lambda x, y, z: 1 if x > .15 and z < .108 else 0, seg=10)
    m.ball(.224, 0, .115, .009, .011, .008, 'squirrel_black', seg=6)
    for s in (1, -1):
        skin(m, [(.146, s * .017, .145, .009, .006), (.141, s * .021, .160, .009, .005), (.138, s * .022, .170, .004, .003)], 'squirrel_gray', seg=6, smooth=0)
        m.ball(.184, s * .0225, .131, .013, .008, .013, 'squirrel_black', seg=8)

    # Front legs: from inside the shoulder down to a small paw.
    for s, side in ((1, 'FL'), (-1, 'FR')):
        m.part('thigh_' + side, (.080, s * .020, .085))
        skin(m, [(.076, s * .018, .100, .013, .017), (.076, s * .028, .070, .014, .018), (.072, s * .032, .042, .009, .011), (.080, s * .032, .008, .008, .008)], 'squirrel_gray', seg=6)
        skin(m, [(.072, s * .032, .008, .007, .007), (.090, s * .033, .007, .009, .006), (.106, s * .034, .005, .005, .004)], 'squirrel_gray', seg=6, smooth=0)

    # Hind legs: a big round thigh against the rump, a thin shank and a long flat foot.
    for s, side in ((1, 'RL'), (-1, 'RR')):
        m.part('thigh_' + side, (-.070, s * .028, .085))
        skin(m, [(-.055, s * .030, .118, .008, .014), (-.060, s * .036, .098, .018, .034), (-.066, s * .040, .070, .019, .037), (-.080, s * .043, .040, .013, .021), (-.092, s * .045, .015, .008, .010)],
             'squirrel_gray', seg=8)
        skin(m, [(-.103, s * .045, .010, .007, .008), (-.070, s * .046, .008, .009, .008), (-.030, s * .049, .006, .010, .006), (-.012, s * .050, .005, .005, .004)], 'squirrel_gray', seg=6, smooth=0)
