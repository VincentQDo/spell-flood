"""Regenerate the four adventurers and their 4× contact sheet.

Run python3 -B art/sprites/heroes.py with Pillow installed. Each actor
uses a 48 × 48 cell with four idle and four running poses, facing right.
"""
from pathlib import Path
from PIL import Image

from hero import hero
from paint import base, outline, stamp, surface

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'public/sprites'


def ramp(hexes):
    return ['#'+v for v in hexes.split()]


silver = ramp('37274d 554269 736597 928cc1 b2b7df d6e8ff f8ffff')
skin = ramp('793041 a84943 d57352 f2a868 ffc887 ffeeac')
ruby = ramp('661339 99183d da2540 f9423d ff7050 ffaf6f fff2c1')
ivy = ramp('0f2737 0d4644 087058 17995e 49c969 9deb6d efffa0')
silk = ramp('582349 8a3965 ae5b7b e6958b ffd6a3 fff4d6 fffff4')
sakura = ramp('741b63 a71e6d d92475 ff4b84 ff8ebb ffbece fff2e8')
sky = ramp('161945 1d307a 164dbe 1b77e4 2fa7ff 69ddff d8ffff')
bolt = ramp('3e58ac 657cf1 20aaf7 1de8ff 73faff afffff ffffff')


def palette(cloth, accent):
    return {**base, **dict(zip('0123456',cloth)), **dict(zip('HIJKLMN',silver)),
            **dict(zip('PQRSTU',skin)), **dict(zip('mnopqrs',accent))}


def pose(frame):
    walk = frame>=4
    t = frame%4
    stride = (-1,3,1,-2)[t] if walk else 0
    lift = (0,-1,0,-1)[t] if walk else (0,0,1,1)[t]
    arm = (0,-2,0,2)[t] if walk else 0
    return t,walk,stride,lift,arm


def boots(d, stride, pal, armored=False):
    for side in (1,-1):
        offset = side*stride
        stamp(d,21+side*4+offset,33+min(0,offset),"""
.01110
.HJKKI
.I2231
.2ccd1
.IKLKKI
.HJJJJI
.HHHHHH
""" if armored else """
.ghhig
.ijdji
.ighhg
.ghijji
.ghiiih
.hiihhh
.gggggg
""",pal)


def cloak(d,x,y,t,walk,cloth):
    """A folded mantle lifting as the wearer gathers speed."""
    for v in range(18):
        edge = (1,0,-1,0)[(t+v//4)%4]
        h = 8 + (v%5)//2 + edge - ((17-v)//4 if walk else 0) + min(3,v//3)
        top = y+min(6,max(0,13-v)//2) + (0 if not walk else -2)
        xx = x-18+v
        d.line((xx,top,xx,y+h),cloth[0])
        color = cloth[(1,2,3,3,2,2)[v%6]]
        d.line((xx,top,xx,y+h-2),color)
        d.point((xx,top),cloth[4])
        d.point((xx,y+h-1),cloth[1])


def ranger(frame):
    t,walk,stride,lift,arm=pose(frame)
    im,d=surface(48)
    p=palette(ivy, silk)
    x,y=24+int(walk),24+lift
    cloak(d,x,y,t,walk,ivy)
    # Leaf-fletched quiver and carved leather scabbard.
    stamp(d,x-16,y-8,"""
.54..54
.455.654
..34c.34
...3k..k
....ji.j
....ijjkj
..aaacccdda
..acddbcbba
...ahhijja
...ghhijig
....ghiiih
....gghhi
""",p)
    boots(d,stride,p)
    stamp(d,x-9,y-2,"""
...122122222221
..23422233223221
.233332123432i221
.32122113323ijh11
.3321211121ija211
.232221222ijh2211
.12222211ijh12111
..122211ijh11211
..11hijjbacbaahii
..12221aacdea1211
.1223121abba123221
.13222110001112231
.22aa1110001111ba1
.1acddba0011abdcb
....1aacbaabcba
""",p)
    # Hood and the sun-gold lining framing two jade eyes.
    stamp(d,x-10,y-14,"""
.12322234555432
..223345655554332
...234554443344432
...3454433333334432
..2344433321abbcdec2
..24433321acdeeeddec
.23433322cdeca111acda
.2333322ade100@@@@@ab
.123322acb1@@@@@@@@@a
.123322cb1@@@@@@@@@@a
.122321ca1@@56@@@56@a
.122212ca1@@66@@@66@a
.122122ac10@54@@@45@1
.112212aca00@@@@@@011
.1112111acba00000111
..112221112cccccb11
...223333222233321
....1222344444321
""",p)
    stamp(d,x-13,y-6,"""
.UUR.......1
..TSTR
...SRRQQcb
....RSSPcdc
.....QQacdea
........acb
""",p)
    # Twin feathers nod independently from the hood pin.
    stamp(d,x-15+int(t==1),y-17+(t==3),"""
.fed
..eefd
..cdfee
...cdeed
....cdeca
.ed..bcdea
..edc.acda
..dedccbca
...ccdedcb
.....bccda
.......abc
""",p)
    stamp(d,x-10,y-9,"""
..cd
.cdea
.cDdb
.acba
""",p)
    stamp(d,x-5,y+1,"""
.ba
cded
.bda
""",p)
    # Bracer reaching over to the bow.
    stamp(d,x+6,y+2,"""
.231
.23432a
.13221de
..111abc
....aabc
""",p)
    bx=x+12+int(t==2)
    by=y-12-abs(arm)//2
    d.line([(bx,by+1),(bx-5,by+15),(bx,by+23)],'#d28c5d')
    stamp(d,bx-2,by,"""
.e
.ad
..de
..bcda
..1bdd
...1cde
....1adc
.....1bdc
.....1ade
......1bd
......1bd
......acb
......bdc
......ghj
......ghj
......ghj
......bdc
......acb
.....1ade
....1adc
...1cde
..1bdd
..bca
..de
.ad
""",p)
    stamp(d,bx+1,by+12,"""
..abc
.ikjka
.iiija
.hhih
..gh
""",p)
    # An arrow catching the light.
    stamp(d,bx-12,by+13,"""
.45............54
..455..........6543
.456deeeeeeeeeeefa65
..234..........6543
.23............43
""",p)
    stamp(d,x-9+arm//2,y-1,"""
..23432
.2345432
.2333332a
.132222bdc
.122112cdehjii
..1221acbajkjhh
...11abcaijjihh
.....1aaghihhh
""",p)
    if t in (1,2):
        d.point((bx+3,by+13),p['6'])
    return outline(im)



def knightess(frame):
    t,walk,stride,lift,arm=pose(frame)
    im,d=surface(48)
    p=palette(ruby, silk)
    x,y=24+int(walk),24+lift
    cloak(d,x-2,y,t,walk,ruby)
    boots(d,stride,p,True)
    # Heavy red lamellar and a sunburst clasp.
    stamp(d,x-8,y-2,"""
....b22222222cc
...3332322221cd2222
..3344411222cd23332
..2333ed211dd323321
...123adccdd2331211
...12221cdcb33211
...01121bcba12111
...1aacaa1100acba
..12111accdeeca11
..122111cc24da111
.1222110acdcb01221
.12332211aa0112221
..b222211bec112221
..accccbadeabccca
....aaaaabaaaaa
""",p)
    stamp(d,x+6,y,"""
.233432
.3423343
.3222231
.aacdddb
..bcaca
..IJJKJ
...HKKKJ
""",p)
    # The plume streams behind the helm, rippling from root to tip.
    for i in range(20):
        wave=(0,-1,-1,-1,0,0,1,1,1,0,0,0)[(i+t*3)%12]
        xx=x-19+i
        yy=y-18+wave+(max(0,8-i)//2 if not walk else 0)+max(0,i-13)//3
        h=min(6,2+i)
        d.line((xx,yy,xx,yy+h),ruby[1])
        d.line((xx,yy,xx,yy+h-2),ruby[2])
        d.line((xx,yy,xx,yy+2),ruby[3])
        d.point((xx,yy),ruby[4])
        if i in range(9,15):
            d.point((xx,yy+1),ruby[5])
    stamp(d,x-3,y-16,"""
..cdddc
..bdeedb
..acdca
""",p)
    # Golden winged helm with a crimson jewel.
    stamp(d,x-9,y-14,"""
.......bcdeedcb
.....cdedcaacdddb
....cedbJLLMMJadeb
...cdbIKLMMMMMKJadc
..bdcJKLMLKLKJJKJad
..dcJKLKJJbcbaJJKadc
..cdJKKJ12deedbJJbdc
..acbJJ12de54edaddca
...cdaaade4324eddbc
...acabcced22cddba
...aba0@aabccbba@@a
...bd10@@@@@@@@@@@b
...bc10@@ee@@@ed@@a
...bcH0@@ff@@@fe@@a
...ccIH@@dd@@@ed@0a
...baaIH0@@@@@@@01a
....abaIJ1100001Ic
.....aacbcaIaabdc
.......aaacdcba
""",p)
    stamp(d,x-13,y-11,"""
N
MN
LMNL
KLMMN
.KLNMMN
.LJLLMMN
.MKLKKLM
..MMLKaddb
..LKJJdedc
....Jaccdca
......aaab
""",p)
    # The near pauldron lifts with the stride.
    stamp(d,x-11+arm//2,y+1,"""
....cdde
..cdedddcc
.de333432ac
.cd344333bc
.abc232231
.1acdddeca
..1baabca
..1KJKLKI
...HMKKKJ
...HJKJKI
....HHHH
""",p)
    sx=x+13+int(t==2)
    sy=y+6+arm//2-(t==1)
    # Greatsword with a long blue fuller and gilded guard.
    stamp(d,sx-6,sy-25,"""
......N
.....NML
.....MML
....NMNMJ
....MNMLJ
...NMNEMKJ
...NMNDMLJ
...NMNDMLJ
...NMNDLLJ
...NMNDLKJ
...NMNDLKJ
...NMNDLKJ
...NMNDLKJ
...NMNDLKJ
...NMNDLKJ
...NMNDLKJ
...KMLCLKJ
...KMNCLKJ
...JLMCKKI
.c.JLMbKII.d
.de.JLdaH.de
.cdedceddedc
..acde54edca
....cc22cc
.....bacb
.....IJI
.....JKI
.....IJI
.....bca
....cdeec
.....cdb
""",p)
    stamp(d,sx-5,sy-1,"""
.aJMLLJ
.IKKLKK
.HJJLJJ
..HJJJI
...HHI
""",p)
    yy=sy-19+t*4
    d.line((sx-3,yy+1,sx+3,yy-2),silver[6],2)
    if t==1:
        d.line((sx+2,yy-3,sx+2,yy+1),silver[6])
    return outline(im)



def kitsune(frame):
    t,walk,stride,lift,arm=pose(frame)
    im,d=surface(48)
    p=palette(silk, sakura)
    x,y=24+int(walk),24+lift
    # Three fox tails, each trailing the previous one by a quarter beat.
    curl=(0,-1,0,1)
    stamp(d,x-17+curl[(t+1)%4],y-13+curl[t],"""
..4
..55
..456
..4566
..34566
..345666
..3445554
..23324444
...2222333
...nn122212
....mnooo1o
....mnoopoop
.....monopppo
......mnopppp
.......mnopppo
.........mnoooo
..........mnon
""",p)
    stamp(d,x-21,y-7+curl[(t+1)%4]-int(walk),"""
.55
..66654
..456665
..455666655
..3455556655
..23444524444
...2344422222p
....12333222npo
.....1222nnooop
.......mnooppopo
........mnnpopoop
..........mmnoooo
............mmnoo
""",p)
    stamp(d,x-22+int(not walk),y+1+curl[(t+2)%4]-int(walk)*2,"""
.5
.5654
.456665
.3456666666542
.23555665553442
..234455553222qp
...12344422nppppp
....122222nnopopop
......1nnnnnnooooo
.........mmnnnnnn
""",p)
    boots(d,stride,p)
    # Flared sleeves and a brocade sash.
    stamp(d,x-8,y-1,"""
....3p44444p3
..444no545oo445
.4544on453no4444
.5545po44no445554
.44354ponop435444
.434444op444344334
..443333p4333332
..2nnnooopoooonn
...obbbbceddboo
..oppppabdebaoon
..poppooababaopp
.ooppooooponnoopo
.oppopooonoonnooo
..2224443nno22344
..1334455nn23443
""",p)
    # Silken fox mask, swept cheek tufts and coral ears.
    stamp(d,x-10,y-18,"""
...6.............6
...56...........56
...566.........565
...6pr6........6q5
...5oqr6...55.5rp5
...4nppr655665ppn4
...4nnp56666665nn4
...442456556655544
...4445555pp555554
..45555554qpq45554
..4555544224223455
..4455432@@@@@@245
.3454421@@@@@@@@14
.4444221@@@@@@@@@2
.35543p1@@pr@@rp@@
.2453po1@@rs@@sr@@
..343431@@qp@@pq@@
..3554441@@@@@@@13
..34555443@@@@@14
..345544442222245
...3444345554554
.....22..23.233
""",p)
    stamp(d,x-11,y-9,"""
...qr
.qpqrsq
.rrcdrp
.pqdeqr
..pqop
...b
...e
...p
..pq
""",p)
    # Long bell sleeve, cuff and silken glove.
    stamp(d,x-10+arm//2,y+2,"""
...4543
..554454
.45434454
.544443344
.445443oob
.34442oppd4
.4443oppde54
.4333ondb443
.3343ooba
.223oono
..2noo
""",p)
    stamp(d,x+5,y,"""
.2444
.34544
..34444ba..5..5
..34443de355455
..34442bd34443
...344ood2321
...432noa
...32noa
....2nn
""",p)
    # Suspended cherry-blossom fire.
    sx=x+15+int(t==2)
    sy=y-4+curl[t]
    stamp(d,sx-5,sy-6,"""
......q
.....rp
.....qr
...rqqppq
..qrqqqrqp
..prrrsrrp
..prrsssro
..pqrqsqro
...oprrqp
....mppn
""",p)
    d.point((sx-4,sy-2),sakura[4])
    d.point((sx+4,sy+1),sakura[5])
    if t in (1,2):
        d.line((sx-3,sy-3,sx-3,sy+1),sakura[6])
        d.line((sx-4,sy-1,sx-2,sy-1),sakura[6])
    return outline(im)



def gauntlet(d,x,y,t,p):
    stamp(d,x,y,"""
....abcde
..adcbbdeda
.aceJKLMKbd
.cdJKKJIJda
.bcHIoEMJa
.adInpsoIdb
.abIHoqIJbc
.abcIHIHab
..acbbccd
...aacbba
""",p)
    stamp(d,x+5,y+1,"""
...bdca
..acdeed
..bdJMNK
...HJLLK
...LMKKI
...HIIJI
...JKKKI
....HII
""",p)
    arcs=[
        [(1,7),(0,4),(2,5),(1,1),(4,2)],
        [(0,8),(2,4),(0,5),(1,2),(4,0)],
        [(2,9),(0,6),(1,4),(3,5),(1,1)],
        [(0,6),(1,3),(3,4),(2,1),(5,2)],
    ]
    d.line([(x+i,y+j) for i,j in arcs[t]],p['q'])
    d.point((x+5,y+5),p['s'])


def tempest(frame):
    t,walk,stride,lift,arm=pose(frame)
    im,d=surface(48)
    p=palette(sky,bolt)
    x,y=24+int(walk),24+lift
    # Two bands of wind-whipped silk.
    for i in range(16):
        off=(0,1,1,1,0,0,-1,-2,-2,-1,-1,0)[(i+t*3)%12]
        yy=y-6+off+i//3-(2 if walk else 0)
        xx=x-20+i
        d.line((xx,yy,xx,yy+3),sky[1])
        d.line((xx,yy,xx,yy+1),sky[3])
        d.point((xx,yy),sky[4])
        if i==2:
            d.line((xx,yy,xx,yy+2),p['e'])
        yy=y+4-off-(3 if walk else 0)
        d.line((xx+1,yy,xx+1,yy+2),sky[2])
        d.point((xx+1,yy),sky[3])
    boots(d,stride,p)
    # Blue gi, wrapped boots, lightning crest.
    stamp(d,x-9,y-2,"""
....J..3333332234
...ILJ1222222343
...1IKLJ122234333
...11IKLLJ13333221
...112IKKLJ3332321
...1111ILLMJJ33211
...112211ILLMJJ211
...1112111IKLMJJ11
...011000011IKLJI1
...1cdaaaaaaacddbc
...12ccdddeffedcc1
...1211111caacb0011
..112232111ca121221
..123332211cb1122321
..1221221111ca122321
...1111111..ac11111
""",p)
    # Face and gold headband.
    stamp(d,x-10,y-12,"""
.....22455555443
...234455666654443
..23443444455444342
..234322223334333221
..12332111aaaa111121
...1121accdeffffffedb
...1bbdeeeedddcddccca
...1ca1111@@@ab@@@@1
...1210@@@@@@@@@@@@1
...1200@@qs@@@sq@@@0
..01110@@ss@@@ss@@01
..01110@@qp@@@pq@@01
...112100@@@@@@@@011
....111110000000111
....a1233322211112
.....112344433334
""",p)
    # Lightning locks sweep toward the back. The brightest tips dance.
    stamp(d,x-15,y-19+(t==1),"""
...............q
..............qs
...........q.pqs
....q.....pqprsp..s
....rs...pprrsq..qs
.....qs.pqrrrqpqqrp
.....prqpsrrqppqrpp
.q....pqsrrqppprqrq..q
.pqpppqsrrqopppqqqppqs
..pqrsrrrqopppqqpoqrrp
...prrrqpopppqqooopqp
....pqqopppqqqopooqop
..poppppppqqnnnpomno
..nppopopqnmnnooom
..pnooooponmnnon
....nnooononnmm
...onomnnomn
..oonn..mm
""",p)
    stamp(d,x-8,y-7,"""
.cdeca
.bdedb
.aacba
..ca
..de
""",p)
    # One fist jabs forward as the other guards the belt.
    stamp(d,x+5,y+1,"""
.13332
.2322321
.2211221
.1111121
""",p)
    gauntlet(d,x+7-arm//2,y-2+arm//2-(t==1),(t+2)%4,p)
    gauntlet(d,x-13+arm,y+2+(t==2),t,p)
    sparks=[(14,4),(11,1),(20,5),(17,3)]
    d.point((x-9+sparks[t][0],y-18+sparks[t][1]),p['q'])
    if t in (0,1):
        d.line([(x-6,y-18),(x-9,y-15),(x-11,y-16)],p['q'])
    if t in (1,2):
        d.line([(x+19,y-2),(x+17,y-5),(x+16,y-3),(x+14,y-7)],p['q'])
    return outline(im)


def write_sheet(fn):
    sheet,_=surface(384,48)
    for i in range(8):
        frame=fn(i)
        l,t,r,b=frame.getbbox()
        assert min(l,t,48-r,48-b)>=1,(fn.__name__,i,frame.getbbox())
        sheet.paste(frame,(48*i,0))
    if fn!=hero:
        sheet.save(OUT/(fn.__name__+'.png'))
    return sheet


def proof(team):
    page=Image.new('RGBA',(384,48*len(team)),'#334265')
    for row,fn in enumerate(team):
        page.alpha_composite(write_sheet(fn),(0,48*row))
    page.resize((page.width*4,page.height*4),Image.Resampling.NEAREST).save(HERE/'heroes.png')


if __name__=='__main__':
    proof([hero,ranger,knightess,kitsune,tempest])
