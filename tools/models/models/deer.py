"""White-tailed doe in winter pelage."""
import kit
from models.goose import skin


def build(m):
    coat, bib, ink, hoof, lining = 'deer_taupe', 'deer_ivory', 'deer_ink', 'deer_horn', 'deer_buff'
    for name, color in [(coat, (.31,.225,.155)), (bib, (.88,.84,.75)),
                        (ink, (.013,.009,.007)), (hoof, (.092,.076,.055)), (lining, (.58,.42,.31))]:
        kit.new_mat(name, color)

    skin(m, [(-.65,0,.793,.074,.095), (-.56,0,.795,.21,.208),
             (-.43,0,.801,.228,.225), (-.22,0,.796,.194,.191),
             (.036,0,.746,.248,.244), (.226,0,.754,.222,.258),
             (.34,0,.766,.155,.196), (.403,0,.79,.062,.099)],
         [coat,bib], lambda x,y,z: int(z < .568 + .136*abs(x) and x < .22 or (x < -.57 and z < .76)), seg=16)
    m.part('tail', (-.59,0,.899))
    skin(m, [(-.556,0,.907,.05,.05), (-.67,0,.88,.075,.058),
             (-.744,0,.792,.061,.04), (-.771,0,.698,.009,.008)],
         [coat,bib], lambda x,y,z: int(x+z < .158), seg=10)

    m.part('neck', (.282,0,.878))
    skin(m, [(.219,0,.777,.175,.196), (.345,0,.923,.143,.16),
             (.414,0,1.08,.098,.117), (.493,0,1.211,.087,.094)],
         [coat,bib], lambda x,y,z: int(z > .94 and x > .433 + (z-1)*.49 and abs(y) < .066 + (z-1)*.09), seg=16, smooth=2)
    skin(m, [(.413,0,1.222,.047,.055), (.505,0,1.231,.102,.109),
             (.589,0,1.217,.096,.108), (.679,0,1.17,.065,.074),
             (.757,0,1.141,.051,.047), (.781,0,1.14,.039,.038)],
         [coat,bib], lambda x,y,z: int(z < 1.109 or (x > .7 and z < 1.137)))
    m.ball(.781,0,1.153,.059,.097,.056,ink,seg=10)
    for s in (1, -1):
        m.ball(.603,s*.086,1.239,.045,.031,.043,ink,seg=9)
        skin(m, [(.506,s*.044,1.28,.022,.025), (.483,s*.116,1.344,.05,.034),
                 (.454,s*.189,1.4,.046,.026), (.421,s*.237,1.446,.006,.005)],
             [coat,lining], lambda x,y,z: int(x > .54-.39*abs(y)), seg=9)

    for s, side in [(1,'L'), (-1,'R')]:
        for end, hip, knee, ankle in [('F',.24,.195,.245), ('R',-.46,-.398,-.49)]:
            front = end == 'F'
            y = s * .132
            m.part('thigh_'+end+side, (hip,y,.82))
            m.limb([(knee,y,.425,.04,.035), (knee,y,.49,.065,.05),
                    (hip,y,.68,.106 if front else .156,.088),
                    (hip,y,.826,.122,.09), (hip,y,.94,.062,.037)], coat, seg=10)
            m.part('shin_'+end+side, (knee,y,.47))
            m.limb([(ankle,y,.04,.029,.024), (ankle-.015,y,.096,.034,.029),
                    (ankle-.014,y,.145,.024,.023), (ankle-.024,y,.3,.032,.03),
                    (ankle-.019,y,.34,.042,.034), (knee,y,.46,.048,.042),
                    (knee,y,.52,.034,.028)], coat, seg=8, smooth=0)
            m.limb([(ankle+.021,y,0,.058,.036), (ankle+.018,y,.03,.054,.035),
                    (ankle,y,.068,.033,.03)], hoof, seg=8, smooth=0, power=3)
