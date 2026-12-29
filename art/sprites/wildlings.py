"""Wildlands mob variations. Run python3 -B art/sprites/wildlings.py.
Use --proof /path/to/keys.png for a comparison with the base silhouettes.
"""
from argparse import ArgumentParser
from pathlib import Path
from PIL import Image

from paint import base, outline, stamp, surface
from brute import bone

def shades(codes):
    return ['#'+c for c in codes.split()]

def palette(main, accent):
    return {**base,**dict(zip('0123456',shades(main))),
            **dict(zip('HIJKLM',bone)),**dict(zip('nopqrst',shades(accent)))}

jade=palette('0b2726 10523d 13823d 17af42 6cdc34 a7f656 edffac',
             '1b173a 352144 532339 80383e c74646 eb8860 ffcb6b')
ivory=palette('50314a 8a5757 bc856d e8af7d ffda99 fff6c4 ffffee',
              '231025 4c102e 791741 b42646 d73942 f76a4a ffb868')
poison=palette('1a132a 381b48 612669 9b3596 da4dba f89fe2 ffe7db',
               '132437 184443 337042 58a82c 8cda36 c1f449 f4ffac')
sun=palette('4e162d 98202c dc3921 f47027 ffa727 ffe357 fff8bf',
            '210e29 421736 692043 9d2934 dc4631 f4783e ffb35b')


def wisp2(n):
    """Dew slime. The base spreads on landing while suspended bubbles lag."""
    im,d=surface(24)
    t=n%4
    moving=n>=4
    x=4+(0,1,0,-1)[t]*moving
    y=(6,4,5,7)[t] if moving else (6,5,6,7)[t]
    def paint(dx,dy,src):
        stamp(d,x+dx,y+dy,src,jade)
    # Pool at the base.
    r=(8,7,8,9)[t] if moving else (8,8,8,8)[t]
    h=min(19,y+13)
    d.ellipse((x+8-r,h-5,x+8+r,h),jade['1'])
    d.ellipse((x+9-r,h-5,x+7+r,h-1),jade['2'])
    paint(0,0,"""
......345443
....3455554432
...455665544432
..34566444334432
..35344333333332
.3453333332333332
.3423332112221222
.3322321001110122
.2322320000000012
.2212221110011112
.2211222222112221
.1322212222223311
..11221111111211
""")
    paint(4,5,"""
..00......00
.0dff0...@ee
.0xff@00@xff
..0de@00@0dc
...00.00..0
""")
    paint(6,10,"""
.0@@@000@
..0M@u@M
""")
    paint(-1,h-y-4,"""
..22.........32
.34122......3432
.432332...2322322
.2233211122222111
..1111....1111
""")
    # Crest and trailing beads make the direction of travel clear.
    dx=((0,-1,-2,-1) if moving else (0,1,1,0))[t]
    paint(2+dx,-2,"""
.43
.543..3
..44433
...343
""")
    paint(10,-1 if t!=3 else 0,"""
.44
.543
""")
    if t in (0,1):
        paint(-1,4-t,"""
.5
.43
""")
    if moving:
        yy=h-2-(t+2)%4
        d.point((3,yy),jade['4'])
        if t%2==0:d.point((3,yy-1),jade['5'])
    else:
        d.point((x+3,h-1),jade['3' if t==0 else '4'])
    return outline(im)


def wisp3(n):
    """A marching skeleton with a faded crimson mantle."""
    im,d=surface(24)
    t=n%4
    moving=n>=4
    y=3+((0,-1,0,-1)[t] if moving else (0,0,1,1)[t])
    x=5+int(moving and t==1)
    def paint(dx,dy,src):
        stamp(d,x+dx,y+dy,src,ivory)
    step=(0,2,0,-2)[t] if moving else 0
    for j in (-1,1):
        paint(5+j*(2+step),14+min(0,step*j)-y+3-int(moving and t%2==1),"""
.2
.32
.343
.2232
""")
    tail=(0,-1,0,1)[t]
    paint(-3,10+tail-int(moving),"""
.r
..rrp
..nprrpp
.pqqprqp
.p.oopq
.o...o
""")
    paint(1,8,"""
..ppoorppo
.pprrrsrqqpo
.oqprrrqpopq
..1poooo001
..n3432441n
..n0232320n
..n3432442n
..o0bcdcboo
""")
    # Tiny skeletal fists on opposite strokes.
    u=(0,-1,1,2)[t] if moving else (1,1,0,0)[t]
    paint(11,11+u,"""
.p
.1322
..454
..232
""")
    paint(-1+int(moving),11-u,"""
..12
.232
..222
..454
..232
""")
    paint(0,0,"""
.....344443
...3456553543
..345655435544
..3555555355442
..3444455444443
..2432100341001
..21@@qrr@1@rq@
..12@@txf@2@fx@
..013@qxx@2@xq0
...134430@@043
....123434343
.....2122221
""")
    paint(1,11,"""
..nqrrssrrqpp
..oprrpqqppn
...n1243421
""")
    if t in (1,2):
        d.point((x+7,y+6),ivory['t'])
        d.point((x+12,y+6),ivory['t'])
    return outline(im)


# Wing art is laid out from hinge to tip. Four poses give one full stroke.
acid_wing=[
"""
......443rrsrr
....34ssrtrrrq
...43rrsrsqqqq
..2qqsrnnn11oq
.2qqrrn245nqpo
.3rorqn153nqpo
.2qqrrn1nnrpo
.1pnqrrrrqno
.2qqpqqpo11
.12pqppprro
.13rrqrssq
..2qsnqrqo
..1pqqpq1
...1pp11
""",
"""
.........rss
.........strr
........rsrqq
......4rsrrqp
.....3srnnnpr
....3rrn145nq
...2qsqn253np
...2qrrnn22q
..1pqrsrnqo
..2qorrrqp
..1pqqqqp
.1opqppp
.2qppppqpo
.3prqrrspq
.2rqpnsrq
.1pqrqro
..1pqp1
""",
"""
.......4rrrs
.....3rssrqrq
....3rrrqooqq
...2qsrnnnnqq
..2qrqn245npq
..1pqqpn43pq
.2npqqrrrqqo
.1pppqrrqp1
.2qrrqp11
.3qpnqrqo
.2pqsrqo
..1prqp
...111
""",
"""
.21
.qrppp
.qrrqqp
.1pqqrrqppp
.1qqpqqrqrrqo
..pprpqrqqsrrq
..pqsnrqqn12rq
...1pqron345sq
....11pqrn1qrp
.......pqrqrp
........1pqq1
"""]


def wings(im,art,y,pal,move,t):
    wing,tmp=surface(16,21)
    stamp(tmp,0,0,art,pal)
    im.alpha_composite(wing.transpose(Image.Transpose.FLIP_LEFT_RIGHT),(2,y))
    im.alpha_composite(wing,(22,y+(-1 if not move or t%2==0 else 0)))


def bat2(n):
    """Poison moth. Amber eyes and orchid eyespots break up its lime wings."""
    im,d=surface(40)
    t=n%4
    moving=n>=4
    y=12+(0,1,0,-1)[t]
    wings(im,acid_wing[t],y+(0,-7,2,6)[t],poison,moving,t)
    x=14+int(moving)
    def paint(dx,dy,src):
        stamp(d,x+dx,y+dy,src,poison)
    # Swallowtail and striped abdomen.
    paint(-int(moving),8,"""
...1pqqrp1
...11ppp1
...2pqrp2
...1npon1
...1prrq1
....1pp1
....1qo1
....1p1
.....1
""")
    paint(0,1,"""
..r..pq.qp.r
..prrqssrrqq
..qssrttrsrp
..2334rr4322
.232221111122
.210000000001
.11@eed@0@ee@
.11@xff@0@ff@
..1@wye@0@ey@
..1100011001
..1rpqrrqpr1
...srsttsrs
...prqqqqrp
....11pp11
""")
    bend=(0,-1,0,1)[t] if moving else 0
    for side in (-1,1):
        u=x+6+side*4
        d.line((u,y+4,u+side*3,y-1+bend),poison['2'])
        d.point((u+side*3,y-1+bend),poison['s'])
    return outline(im)


solar_wing=[
"""
......45555566
....45555554
...45555444455
..34554444333
..344433333455
.33433222334
.32332122234
.232211212
.231121112
.121111
..121
""",
"""
..........56
.........565
........564.5
.......564.56
......554454
.....554454
....55444345
...45443344
...4443334.4
..344322234
..33222123
.32321112
.2321111
.211100
..110
""",
"""
......445555
....44555445
...455544355
..345443345
..344333344
.234332234
.2333222234
.232211122
..2111012
..12110
...01
""",
"""
.33
.344322
.24444333
..244553332
...44554443
...345654332
....345654442
.....34455544
......33444554
........334455
..........3445
"""]


def bat3(n):
    """Sunbird. Separated primary feathers, hooked beak and a forked tail."""
    im,d=surface(40)
    t=n%4
    moving=n>=4
    y=12+(0,1,0,-1)[t]
    wings(im,solar_wing[t],y+(1,-7,3,6)[t],sun,moving,t)
    x=13+int(moving)
    def paint(dx,dy,src):
        stamp(d,x+dx,y+dy,src,sun)
    u=(0,1,0,-1)[t]
    paint(-4-2*int(moving),9+u,"""
........2334432
......23332221
.....34433321
...344332001
.454321.211
...231.232
..331.23
..3..44
.....4
""")
    paint(0,0,"""
...3..5
...34.54..45
...345554455
...245655543
..23444554432
..23334443323
..12210002100
..121@f5@n0@5
..122@x6@33443
..01235@143322
...1332454322
...124553332
..122456542
..12134432
...112322
...11.11
""")
    paint(10,8,"""
.4543
.23343
..1043
....2
""")
    paint(1,12,"""
.22
.123
..12..10
...o..o
""")
    if t in (0,1):d.point((x+7,y+4),sun['6'])
    return outline(im)


def build(proof=None):
    out=Path(__file__).resolve().parents[2]/'public/sprites'
    out.mkdir(exist_ok=True,parents=True)
    page=Image.new('RGBA',(320,210),'#252947')
    for j,painter in enumerate((wisp2,wisp3,bat2,bat3)):
        frames=[painter(n) for n in range(8)]
        w=frames[0].width
        template=Image.open(out/('wisp.png' if w==24 else 'bat.png'))
        sheet=Image.new('RGBA',template.size)
        boxes=[]
        for n,im in enumerate(frames):
            x,y,u,v=im.getbbox()
            boxes.append((u-x,v-y))
            assert min(x,y,w-u,w-v)>=1,(painter.__name__,n,im.getbbox())
            # The renderer retains the original mob's hitbox and shadow.
            ref=template.crop((n*w,0,(n+1)*w,w))
            left,top,right,bottom=ref.getbbox()
            assert abs((u-x)/(right-left)-1)<.15 and abs((v-y)/(bottom-top)-1)<.15
            sheet.paste(im,(w*n,0))
        assert len(set(f.tobytes() for f in frames))==8
        print(painter.__name__,boxes)
        sheet.save(out/(painter.__name__+'.png'))
        if j in (0,2):page.alpha_composite(template,(0,0 if j==0 else 84))
        page.alpha_composite(sheet,(0,(28,56,126,168)[j]))
    if proof:
        page.resize((1280,840),Image.Resampling.NEAREST).save(proof)


if __name__=='__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('--proof',type=Path)
    build(parser.parse_args().proof)
