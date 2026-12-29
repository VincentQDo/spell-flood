"""Original creatures for Spell Flood. Run python3 -B art/sprites/depths.py
with Pillow. Optional --proof /path/to/preview.png renders a contact sheet.
Each row has four idle animation frames and four movement frames.
"""
from argparse import ArgumentParser
from pathlib import Path

from PIL import Image

from paint import base, outline, stamp, surface
from brute import bone

def colors(key):
    return ['#'+c for c in key.split()]

def palette(shades):
    return {**base,**dict(zip('0123456',colors(shades))),
            **dict(zip('HIJKLM',bone)),
            **dict(zip('nopqrst',colors('032336 064038 097153 0cbc66 24f58b aaff83 fbffcd')))}

violet=palette('220e44 431466 64259b 9d38ce ce60e8 f68af6 ffd6fa')
blue=palette('151640 272471 2544a1 2a70ed 37baff 8df8ff e9ffff')
jade=palette('0e172f 103236 165247 1b8160 24c583 72ef96 efff9c')
copper=palette('35152b 712332 a5392b d55629 f9923d ffca6c fff1b6')

def mirror(art):
    rows=art.strip('\n').splitlines()
    width=max(map(len,rows))
    return '\n'.join(row.ljust(width)[::-1] for row in rows)

def burrower(n):
    """The segmented tail undulates behind a hinged, tusked jaw."""
    im,d=surface(40)
    t=n%4
    moving=n>=4
    def part(x,y,art):
        stamp(d,x,y,art,violet)
    # Narrow segments at the tail, wide at the shoulder.
    for j in range(3):
        z=(t+3-j)%4
        lift=(1,0,-2,-1)[z] if moving else (0,-1,0,0)[z]
        x=3+4*j+((0,1,0,-1)[z] if moving else 0)
        y=24-j+lift
        part(x,y,"""
...43
..3523
..444331
.34222221
.22141111
.11031001
..001100
""")
    part(12,19,"""
....222221
...354444321
..344323332211
.24113322221110
.231011311LLKJI
.221100121JKLLL
..23110001HJIJK
..24111100HJJJI
...3432210HIIH
....243322210
....12233221100
.....11222222210
......0111111110
........000000
""")
    u=(0,1,0,-1)[t]
    x=11+(2+u if moving else u)
    y=6+((1,2,1,-1)[t] if moving else (0,-1,0,1)[t])
    gap=(0,1,3,1)[t] if moving else (1,1,0,0)[t]
    # Jaw hinge and open mouth.
    d.rectangle((x+4,y+8,x+18,y+13+gap),violet['0'])
    d.rectangle((x+7,y+9,x+17,y+13+gap),violet['@'])
    part(x+1,y+11+gap,"""
.2113.............L
.2213..K..J..L..K.K
..110..K..JwwKvvK.K
..1211JKvwxwywwvJJ
...12330uvwwwuvu21
....13443222222331
......12333332221
........1111111
""")
    part(x-2,y-1,"""
......4
......43....433
..4...343..34321
..44.3455554433332
...45544334333333432
..3543311233322113432
.344321100122011123331
.24321@@@00120@@@01321
.2321@xefed@10@def@221
.13210@dffy@01@yfe@110
.12210@@bb@1233@b@3321
..1211222234434544332
..1221333LJKJKLJJKJKL
...12134LK@K@@K@@K@KL
....1033LK@K@@@@@@@KJ
.....012KJ.........J
......01J
""")
    # Near mandible protrudes and curves upward.
    part(x-2,y+10+gap//2,"""
.K
.LK
.KLK
..KLK
..JKKJI
...IJKJ1
....IJK12
......1I1
""")
    part(x+4,y+16+gap,"""
.22111IH
.132212IJII
.0132321HIJJI
..0133221HIII
...0122211HH
.....1111
""")
    if t in (1,2):
        part(x+14,y+14+gap,"""q
r
s""")
    return outline(im)

def warder(n):
    """Sapphire shield crab, with independent scuttling legs and bucklers."""
    im,d=surface(48)
    t=n%4
    moving=n>=4
    def part(x,y,art):
        stamp(d,x,y,art,blue)
    leg="""
....34332
...3221121
..23bcdba1
..32baa10
.432100
.2310
.340
.21
"""
    for side in (-1,1):
        for j in range(3):
            k=(t+j+side)%4
            lift=(0,-2,0,0)[k] if moving else 0
            dx=(2,0,-2,0)[k] if moving else 0
            part(19+side*(13-j*4)+dx,28+j+lift,leg if side<0 else mirror(leg))
    y=8+((0,-1,0,-1)[t] if moving else (0,0,1,1)[t])
    # Crown spines and ridged shell.
    part(8,y,"""
.....5....................5
.....54....4.............45
.5...453...54.....45....354
.45..4543..454...354...3454..5
.355..35544454334554344553..54
..4553444444544455444444433543
..3454442334433333333333445442
..245332222333223222222333443
..3442333322111232111123334432
.34323322332000022000002333343
.34232211111cddcb1bcddcb122243
.2322210aabbceddbeeebccbaa11232
.12211110aaaaaa1deda1aaaaaa1121
.121002344433333222233333444221
.120101112210000000111000000121
..1102233210@vwvvv@@11@@vvw@021
..1103111110@@xeffw@00@xeyy@011
..12102211100@@cfe@1221@ee@0121
..12110000000233333222333320121
...1211222322332H10001H3222121
...12212221121L10@HHHH@01L1121
....1211111111KJ0@1211@0JK101
......11000000HIJH1211HJI11
........1110HJKJJJJKJH111
..........11100000001111
...........12222122221
.............0111110
""")
    # Far pincer peeks over its guard.
    z=0 if moving else (0,-1,0,1)[t]
    part(35,y+8+z,"""
......L
..L..LK
..KJ.LJ
..JKLKJ
..IKKJ1
.2322332
.34dde43
.3abca42
.4b22143
.4b22143
.3b33143
.2b22232
.2c2232
.1bc32
..1c2
...1
""")
    # Main shield is the near claw, a beveled blue gem set with gold.
    dx=((0,2,0,-1)[t] if moving else (0,0,1,1)[t])
    dy=(0,1,0,-1)[t]
    part(3+dx,y+11+dy,"""
.5........33
.54......3443
.455...3443321
.34544333defca
..34eeeefeedddcba
.3cedddcbaaabccdda
.4ddcb34555443bcdba
.3dca4554433332abc1
.2dc344332433222ac1
.2cb342234543122ac1
.2cb332346654312bc1
.1cb322345654212bb0
.1bb221234543112cb
..1bc2221343122bc1
...1bc22213122bc1
....1cc322222cc1
.....1cdd22cdc1
.......1cdec1
.........ab
""")
    glint=(3,6,9,12)[t]
    d.point((3+dx+glint,y+15+dy),blue['f'])
    return outline(im)


def summoner(n):
    """A bone mask, tattered verdigris cloak and two wisps of soul fire."""
    im,d=surface(48)
    t=n%4
    moving=n>=4
    def part(x,y,art):
        stamp(d,x,y,art,jade)
    def soul(x,y,k):
        part(x,y,("""
...r
...qr..s
..qsr.qr
..qrrqq
p.qsrrq
pqqsrsq
.qrstsr
.qsttsr
..qrsrq
""","""
..q...r
..q..qr
..qq.qs
..qrprq
.pqrqrr
.prsrrqp
.qstrsrp
.qsttsrq
..qssrq
""","""
....r
..rq
..pqr
..pqr.q
..qrrrq
.pqrssqp
.qrsstrp
.qsttsrp
..qrrrp
""","""
.....s
.q..pr
.pq.qr
.pq.qsr
..qqrrqp
.qssrsrq
.qstrtsq
.qrstsr
..qrsp
""")[k])
    dy=(0,-1,0,1)[t]
    y=7+dy
    x=8+(2 if moving else 0)
    # Distorted cloth hem in two depths.
    for j in range(19):
        dx=x+j+3
        taper=j%4+max(0,6-j) if moving else j%3
        h=30+(1,3,1,0)[(j//3+t)%4]-taper
        d.line((dx,y+21,dx,y+h),jade['1210200'[j%7]])
        if j%4==3:
            d.point((dx-int(moving),y+h+2),jade['pq'[t%2]])
    part(x+1,y+11,"""
..........3221333
.......3433221223332
.....233332210112233
....23322111J00112233
...23221110HJH00012232
..23221010J0J0J00112221
..3221010H00H00H011232212
.232211000000000011122211
.23221121abcba110112213211
.3212110cdefedba12123113221
.321210abdrsrdca010121.1321
.3212100abtrtcb1010121..121
.21101a10abbba100101210...1
.2111acb01011000ba01121
.211ba2a10010010bc0112
.210c2aa010100011aa012
.11ab2a10n00001111a0121
.1ac21a00o0n00n011aa021
.1a21a0npo0po0no011a011
..21a00po0nqponoo011a01
..2100op00opo0o0o10111
..11...p..op...po11.11
""")
    # Gold filigree and the small bones of the rib cage.
    part(x+5,y+17,"""
.3bbbaa000aabca
..abaadcacdcba
...1abrsrsba
...00brtrb00
...IJJbpbaJK
..IJ00HJJ00IJ
..H.HJIJHJI.H
...IJ0HJH0JI
...H..HJH..H
""")
    head=x+int(moving)
    part(head,y,"""
........34
.......354.....4
......3543..3434
.....3455444554432
....344422234443332
...34332333333232342
..2432322abdeda12343
..342321adekedeca1343
.233211abHKKLKKJba132
.23211acIJKLLLLLKLc12
.23211bIJKLLKKKLKKcb2
.12211aHJKJJKKKKJKJc1
.122110I@@@@@JK@@@@J1
.122210I@prs@IK@rs@I1
..12120IJ@rp@IJ@rp@J1
..12110IJKJJI@@IKKJI0
..121110IJKLJIIJLKJ0
..1112110IJJKJLJKJI0
...111110IJIJIJIJI
....11100IHIHIHIHI
""")
    # Green bounce light from both fires, a robe trim that fades into mist.
    part(x+8,y+23,"""
..c...p.q...c
.b....qrq....b
.2....psp....c
.c.....p.....b
b...p.....p...2
3..qp..p..qp..c
..qp..op...qo..b
.op...qo...pqo
.p...op.....po
......o
""")
    part(x+18,y+14,"""
.....qp
.....rqpp
......qrqp
.......pqp
........op
""")
    part(x+1,y+8,"""
.p
.qp
.rq
qrp
qrp
pq
""")
    # Wide, swept antlers frame the hood.
    part(head-3,y-2,"""
.L
.KL...L
.IK..KL
..KJ.KJ
..JKJKI
..IJKKJ
...IJKLJ
....IJKKJ..b
......IJKKdd
........Jcca
.........ba
""")
    part(head+18,y-2,"""
.......K
...L..LK
...K..KJ
...JKLKI
...IKLJ
..IKLJ
..JKJ
.cdJ
.ab
""")
    if t in (0,3):
        d.point((head+11,y+13),jade['t'])
        d.point((head+17,y+13),jade['t'])
    # Crook holding a second spirit.
    sx=37+int(moving)+(0,0,1,0)[t]
    sy=y-((0,1,0,-1)[t])
    d.line((sx,sy+11,sx-2,sy+31),jade['g'],width=3)
    d.line((sx,sy+11,sx-2,sy+31),jade['k'])
    part(sx-6,sy+3,"""
....cb.....b
...de.....de
..cda.....cd
..cca.....bd
..bcc.....bc
..acc.....ca
...bcc...cc
....cddedc
.....accb
.....1bdc
.....1cda
""")
    soul(sx-3,sy,t)
    part(sx-6,sy+19,"""
.22HJKL
.10HIJJI
.2.HJKL
...IJKL
....HII
""")
    # Foreground arm extends in front of the cowl.
    ax=3+int(moving)
    ay=23+(0,1,0,-1)[t]
    part(ax,ay,"""
..J..J..J
..KL.K..K..J
...IJKIJKJI
....IJKKJI
...aabbbba
..2bcdeedba
..321bcbc11
.3433211122
.332232222
.32212332
.221.122
.21..11
.1
""")
    soul(ax+1,ay-8,(t+2)%4)
    return outline(im)


def gunner(n):
    """Striped copper armor and an arched tail snap forward as it skitters."""
    im,d=surface(48)
    t=n%4
    moving=n>=4
    def part(x,y,art):
        stamp(d,x,y,art,copper)
    y=21+((0,-1,0,-1)[t] if moving else (0,0,1,1)[t])
    # Far legs and far claw.
    leg="""
..1121
.322210
.212210
.10
.1
.2
.1
"""
    for j in range(4):
        z=(t+j)%4
        dy=(0,-2,0,0)[z] if moving else 0
        dx=(-1,0,2,0)[z] if moving else 0
        part(7+j*5+dx,30+j%2+dy,leg)
    claw="""
....34321
..3455433345
.344322234
.33221110
.3211110...4
.2212222223
..11233433
...112321
"""
    part(32,y-1+int(t==2),claw)
    # Tail segments are elaborated separately to keep hard edges when curling.
    bx=1 if moving else 0
    segments=[
        (9,22),(6,18),(6,14),(8,10),(12,8),(16,7),(20,7)
    ]
    for j,(xx,yy) in enumerate(segments):
        drift=(0,1,0,-1)[t] if moving else (0,0,-1,0)[t]
        lift=(0,1,0,-1)[t] if moving else (-1,0,1,0)[t]
        xx+=bx + (drift if j>=3 else 0)
        yy+=lift if j>=3 else 0
        part(xx,yy,"""
..4432
.354433
.432222
.321111
.210011
..1000
""")
    # A glowing, poisonous sting.
    sx=xx+3
    sy=yy-2
    part(sx,sy,"""
...vvwxxwv
..vwxzyxxwv
.2wxzzzzxywv
.33vxyzzyyxwv
.32vwwxxwyxwv
.221uvuuvwxwv
.1110u..uvxwu
..........vwu
..........vw
..........v
""")
    if t!=3:
        d.line((sx+6,sy+1,sx+6,sy+3),copper['f'])
        d.line((sx+5,sy+2,sx+7,sy+2),copper['f'])
    if t in (1,2):
        d.point((sx+10,sy+9+t),copper['x'])
    # Segmented abdomen curving away from viewer.
    part(10,y,"""
....3432233332112
...35443454333443221
..3432134311234333211
.243212431233443223321
.332012212233222122210
.221012102221001112110
.221011010011011101111
..11100101110121101110
..0111001122221101000
....011100111110000
.....011110000000
""")
    # Near legs.
    for j in range(3):
        z=(t+j)%4
        dy=(0,0,-2,0)[z] if moving else 0
        dx=(-1,0,2,0)[z] if moving else 0
        part(5+j*5+dx,28+j+dy,"""
....43321
...3443221
..34211110
..432100
.322
.21
.4
.2
""")
    # Horned carapace over burning eyes.
    part(17+bx,y-2,"""
...5.....3.....4
...44...343...34
...4533444433453
...3454433455443
..344432343334433
.34322333322223432
.33211121332111222
.2100@@001110@@012
.11@wxyww@0@wyxw01
.10@wzffz@1@zffx01
.110@wyy@010@yyv11
..101110012100011
...21KJI0@@@0IJ1
....1KLJ0@@@0LK
.....IKJI00IJK
.......I....I
""")
    # Near pincer opening and closing.
    cx=18+(0,1,2,1)[t] if moving else 18
    cy=y+11+(0,1,0,-1)[t]
    part(cx-5,cy-1,"""
..2211
.344321
.432123322
.211223432
..110112221
....011111
""")
    part(cx,cy,"""
.....3443321
...344554433334
..3454333322345
.344322211....3
.33221100
.321110
.21110
..110
""")
    part(cx,cy+4+int(t in (1,2)),"""
.2110........4
.2322211....34
.123443333333
..1223333222
....111111
""")
    return outline(im)


def build(proof=None):
    out=Path(__file__).resolve().parents[2]/'public/sprites'
    page=Image.new('RGBA',(384,192),'#243153')
    for j,paint in enumerate((burrower,warder,summoner,gunner)):
        for n in range(8):
            frame=paint(n)
            w,h=frame.size
            if n==0:
                sheet=Image.new('RGBA',(8*w,h))
            bounds=frame.getbbox()
            assert bounds and min(*bounds[:2],w-bounds[2],h-bounds[3])>=1,(paint.__name__,n,bounds)
            sheet.paste(frame,(n*w,0))
            page.alpha_composite(frame,(n*48+(48-w)//2,j*48+(48-h)//2))
        sheet.save(out/(paint.__name__+'.png'))
    if proof:
        page.resize((1536,768),Image.Resampling.NEAREST).save(proof)

if __name__=='__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('--proof',type=Path)
    build(parser.parse_args().proof)
