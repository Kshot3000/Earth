"""American crow, all black. Built from goose.skin / goose.spread, as the other birds are."""
import math
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from goose import skin, spread
import kit


def build(m):
    kit.new_mat('crow_black', (.012, .012, .016), .45)
    kit.new_mat('crow_gray', (.03, .03, .035), .6)
    kit.new_mat('crow_beak', (.015, .012, .01), .35)

    # Body: slim toward the tail, full at the breast. It ends well before the tail feathers do.
    skin(m, [(-.150, 0, .200, .014, .012), (-.120, 0, .198, .030, .028), (-.060, 0, .193, .050, .050), (0, 0, .193, .058, .061),
             (.055, 0, .207, .053, .059), (.095, 0, .232, .040, .045), (.115, 0, .250, .020, .022)], 'crow_black', seg=10)

    # Tail: five long feathers side by side, a little fanned.
    for i in range(-2, 3):
        y, e = i * .008, i * .019
        m.sheet([(-.110, y - .010, .204 - abs(i) * .001), (-.110, y + .010, .204 - abs(i) * .001),
                 (-.245 + abs(i) * .006, e + .012, .200 - abs(i) * .001), (-.245 + abs(i) * .006, e - .012, .200 - abs(i) * .001)], .003, 'crow_black')

    # Neck and head in one skin, then the strong beak that bends down at its tip.
    m.part('neck', (.080, 0, .230))
    skin(m, [(.055, 0, .212, .043, .046), (.088, 0, .255, .037, .042), (.112, 0, .297, .031, .036), (.132, 0, .328, .030, .034),
             (.156, 0, .345, .029, .031), (.178, 0, .343, .021, .022), (.190, 0, .340, .014, .016)], 'crow_black', seg=8)
    skin(m, [(.172, 0, .342, .015, .019), (.200, 0, .339, .011, .015), (.222, 0, .331, .007, .010), (.236, 0, .322, .002, .003)], 'crow_beak', seg=6, smooth=0)
    m.both(lambda s: m.ball(.164, s * .026, .352, .010, .007, .010, 'crow_beak', seg=6))

    # Wings folded flat against the body; their long feathers lie on the tail.
    m.part('folded')
    m.both(lambda s: skin(m, [(.088, s * .036, .225, .008, .016), (.060, s * .052, .222, .012, .036), (.010, s * .058, .214, .013, .046), (-.050, s * .051, .212, .012, .041),
                              (-.110, s * .036, .212, .009, .028), (-.170, s * .020, .208, .006, .014), (-.232, s * .009, .204, .002, .004)], 'crow_black', seg=8, smooth=0))

    # Spread wings with five long separate feathers at the tip.
    for s in (1, -1):
        spread(m, s, (.050, .045, .228),
               [(-.02, .025, .10), (.08, .042, .095), (.18, .047, .080), (.27, .027, .055), (.33, .002, .035)],
               [(-.02, -.050, .115), (.08, -.038, .125), (.18, -.022, .125), (.27, -.020, .100), (.33, -.030, .065)],
               'crow_black', 'crow_gray', 'crow_gray',
               [(.30, .012, .420, -.010), (.31, -.008, .431, -.045), (.305, -.028, .422, -.082), (.29, -.048, .397, -.113), (.27, -.066, .360, -.134)], .024, .018)

    # Legs: short feathered thighs, thin shanks, three toes forward and one back.
    for s, side in ((1, 'L'), (-1, 'R')):
        m.part('leg_' + side, (.005, s * .034, .165))
        skin(m, [(.005, s * .034, .180, .018, .026), (.000, s * .035, .145, .015, .019), (-.006, s * .035, .112, .007, .008), (-.004, s * .035, .060, .0045, .005), (.004, s * .035, .008, .005, .006)], 'crow_black', seg=6)
        for a in (-.45, 0, .45):
            m.rod((.002, s * .035, .007), (.002 + .046 * math.cos(a), s * .035 + .046 * math.sin(a), .004), .004, 'crow_black', seg=4)
        m.rod((.002, s * .035, .007), (-.032, s * .035, .004), .004, 'crow_black', seg=4)
