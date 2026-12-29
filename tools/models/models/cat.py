"""Grey mackerel tabby with a low, ringed tail."""
import kit
from models.goose import skin


def build(m):
    fur, stripe, bib, eye = 'cat_silver', 'cat_slate', 'cat_pearl', 'cat_jet'
    for name, color in [(fur,(.34,.33,.32)), (stripe,(.097,.088,.082)),
                        (bib,(.7,.67,.62)), (eye,(.012,.013,.009))]:
        kit.new_mat(name, color)

    def markings(x,y,z):
        if z < .154 or (x > .19 and z < .221):
            return 2
        return int(z > .267 or (x < .158 and (z > .177 and (x + .045*z) % .056 < .022)))

    skin(m, [(-.124,0,.213,.03,.041), (-.084,0,.217,.075,.078),
             (-.023,0,.214,.079,.081), (.052,0,.205,.07,.074),
             (.13,0,.2,.074,.084), (.19,0,.201,.076,.09),
             (.226,0,.211,.041,.053)], [fur,stripe,bib], markings, seg=10, smooth=5)
    m.part('tail', (-.098,0,.234))
    skin(m, [(-.078,0,.239,.022,.022), (-.145,0,.215,.019,.02),
             (-.191,0,.144,.017,.017), (-.251,0,.094,.016,.016),
             (-.305,0,.091,.015,.015), (-.332,0,.125,.009,.01)],
         [fur,stripe], lambda x,y,z: int(x < -.301 or x % .058 < .026), seg=7, smooth=2)

    m.part('neck', (.194,0,.237))
    skin(m, [(.179,0,.207,.066,.073), (.218,0,.253,.055,.058),
             (.25,0,.293,.046,.045)], [fur,bib], lambda x,y,z: int(x > .218), seg=9)
    skin(m, [(.192,0,.295,.03,.03), (.232,0,.292,.061,.055),
             (.266,0,.291,.06,.053), (.293,0,.284,.045,.039),
             (.318,0,.274,.028,.023)], [fur,stripe,bib],
         lambda x,y,z: 2 if z < .267 else int(z > .319 and abs(y) > .027), seg=10)
    m.ball(.319,0,.283,.017,.024,.013,eye,seg=7)
    for s in (1, -1):
        m.ball(.298,s*.034,.301,.021,.018,.021,eye,seg=7)
        m.limb([(.239,s*.035,.311,.032,.023), (.232,s*.041,.336,.02,.02),
                (.219,s*.06,.374,.004,.003)], stripe, seg=7, smooth=0)

    for s, side in [(1,'L'), (-1,'R')]:
        for end, hip, knee, foot in [('F',.174,.16,.18), ('R',-.066,-.036,-.09)]:
            front = end == 'F'
            y = s*.044
            m.part('thigh_'+end+side, (hip,y,.214))
            m.limb([(foot,y,.014,.014,.014), (foot-.005,y,.047,.012,.013),
                    (foot-.006,y,.087,.016,.016), (knee,y,.131,.022,.021),
                    (hip,y,.191,.035 if front else .052,.034),
                    (hip,y,.235,.036,.028), (hip,y,.262,.019,.015)], fur, seg=8, smooth=0)
            m.limb([(foot+.012,y,0,.024,.02), (foot+.012,y,.012,.027,.021),
                    (foot,y,.026,.016,.014)], bib, seg=7, smooth=0)
