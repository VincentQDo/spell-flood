"""Thunder Wyrm. Generate the 8 × 96 px sheet with Python 3 and Pillow.

Frames 0–3 form a hovering wingbeat. Frames 4–7 charge a storm in the jaws.
The folded wing has separate wrist, wingtip and trailing edge positions.
"""
from pathlib import Path

from PIL import Image

from paint import base, outline, stamp, surface

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'public/sprites/dragon.png'


def ramp(hexes):
    return ['#'+v for v in hexes.split()]


sea = ramp('132040 0b3653 035a77 017d90 09a7a4 2dd7bb 92ffe1')
gold = ramp('75333e b55b2f e99133 ffc742 ffeb80 fffdda')
wing = ramp('1c1647 212366 234397 2061bd 238cd5 5dcbef 9afffa')
bolt = ramp('2c55b5 1696d2 11d1eb 64f7f9 c6ffff ffffff')
teeth = ramp('945764 bf8381 daaca0 ffe3b7 fff9e4')
pal = {**base, **dict(zip('0123456',sea)), **dict(zip('abcdef',gold)),
       **dict(zip('HIJKLMN',wing)), **dict(zip('ABCDEF',bolt)),
       **dict(zip('PQRST',teeth))}


def mix(p, q, v=.5):
    return (round(p[0]*(1-v) + q[0]*v), round(p[1]*(1-v) + q[1]*v))


def add(p,x,y):
    return p[0]+x,p[1]+y


def curve(points, n=48):
    """Integer points on a short Bezier arc."""
    for k in range(n+1):
        t=k/n
        work=points
        while len(work)>1:
            work=[(x+t*(u-x),y+t*(v-y)) for (x,y),(u,v) in zip(work,work[1:])]
        yield tuple(round(v) for v in work[0])


def gem(d,x,y,n=2):
    d.line((x-n+1,y,x+n-1,y),bolt[3])
    d.line((x,y-n,x,y+n),bolt[3])
    d.point((x,y),bolt[-1])


def membrane(d,near,t,bob,attack):
    def pos(x,y):
        x=max(4,x)
        return (x if near else 95-x,y+bob+(0 if near else -1))

    def poly(k,*points):
        d.polygon(points,pal[k])

    def line(k,*points,width=1):
        d.line(points,pal[k],width=width)

    elbow = pos(30,33)
    root = pos(39,49)
    wrist = pos(*[(19,15),(26,10),(16,17),(12,29)][t])
    outer = pos(*[(7,22),(14,8),(6,25),(5,37)][t])
    tip = pos(*[(3,47),(5,32),(3,51),(7,56)][t])
    middle = pos(*[(15,44),(16,36),(13,47),(18,53)][t])
    inner = pos(*[(24,48),(24,40),(23,46),(27,52)][t])
    sign=1 if near else -1

    # Ribbed membrane stretched between the hand and the trailing digit tips.
    for i,(left,right) in enumerate(zip([tip,middle,inner],[middle,inner,root])):
        high=add(mix(left,right),0,-8+i)
        low=add(high,0,2)
        a=mix(left,high)
        b=mix(right,high)
        edge=[left,a,low,b,right]
        poly('H',wrist,*edge)
        poly('I',wrist,mix(left,wrist,.1),add(a,0,-2),
             add(low,0,-1),add(b,0,-2),mix(right,wrist,.1))
        poly('J',wrist,mix(left,wrist,.24),add(a,0,-5),
             add(low,0,-5),mix(right,wrist,.30))
        poly('K',wrist,mix(left,wrist,.42),mix(right,wrist,.43))
        poly('L',wrist,mix(left,wrist,.53),mix(right,wrist,.66))
        line('L',*edge)
        line('K',add(a,0,-2),add(low,0,-2),add(b,0,-2))
        if attack:
            path=[mix(wrist,high,.23),mix(wrist,left,.49),mix(wrist,high,.54),mix(wrist,right,.78)]
            line('D', *path)

    # A thin scale rib separates the two largest membrane panels.
    for end in [middle,inner]:
        line('2',wrist,end,width=3)
        line('4',wrist,end,width=2)
        line('5',wrist,mix(wrist,end,.64))
        line('d',mix(wrist,end,.82),end)
        d.point(end,pal['f'])
    # Strengthened leading edge.
    bend=add(mix(outer,tip),-2*sign,-2)
    bend=(max(4,min(91,bend[0])),bend[1])
    poly('J',wrist,outer,bend,tip)
    poly('K',wrist,outer,mix(bend,tip,.55))
    poly('L',wrist,outer,mix(outer,bend,.65))
    line('4',wrist,tip)
    mid=add(mix(outer,wrist),-1*sign,-2)
    path=[tip,bend,outer,mid,wrist,elbow,root]
    for k,r,offset in [('0',5,2),('2',5,0),('4',3,-1),('5',1,-2)]:
        d.line([add(p,0,offset) for p in path],pal[k],width=r,joint='curve')
    line('6',add(outer,0,-2),add(mid,0,-2),add(wrist,0,-2))
    line('e',tip,add(mix(tip,bend),-1*sign,-1))

    # An articulated, gold-capped wing claw.
    x,y=wrist
    for i,row in enumerate("""
....f
...ef
..ded
.cedb
.ceb
aceb
.cea
.cdca
.adca
..abc
""".strip().splitlines()):
        for k,c in enumerate(row):
            if c!='.':
                d.point((x+sign*(2-k),y-8+i),pal[c])
    d.ellipse((x-3,y-2,x+3,y+3),pal['1'],pal['c'])
    d.ellipse((x-2,y-1,x+2,y+2),pal['4'])
    d.point((x,y),pal['6'])
    if attack and t in (0,2):
        gem(d,x,y)


def tail(d,t,bob,attack):
    # The long tail curls forward, with the fin continuing the wave as
    # the chest rises. Lay in the dark silhouette from the tip to the hip.
    tip=[(10,58),(10,53),(10,55),(13,62)][t]
    if attack:
        tip=add(tip,-2,2)
    points=list(curve([tip,(3,83+bob),(28,85+bob),(47,65+bob)],72))
    bands=[]
    for i,(x,y) in enumerate(points):
        r=2 + round(6*(i/72)**1.4)
        bands.append((x,y,r))
    for shade,shrink,lift in [('0',-1,0),('1',0,0),('2',1,-1),('3',2,-2),('4',3,-2)]:
        for x,y,r in bands:
            rr=max(0,r-shrink)
            d.ellipse((x-rr,y-rr+lift,x+rr,y+rr+lift),pal[shade])
    # Sun-gold ridges and the lightning-shaped tail barb.
    for i in [1,10,20,29,38,47]:
        x,y,r=bands[i]
        pts=[(x-r,y+r-1),(x-r-3,y+r+3),(x+1,y+r)]
        d.polygon(pts,pal['c'])
        d.line(pts[:2],pal['e'])
        d.line([(x-r+1,y),(x-r+2,y+r-1),(x+1,y+r)],pal['1'])
        if i>=20:
            d.line([(x-2,y-r+1),(x,y-r+3),(x+2,y-r+1)],pal['5'])
    tx,ty=tip
    stamp(d,tx-5,ty-11,"""
..........f
.........ed
........ee
......dfe
....dfee
...dfed
..ceCddccc
.aceDEEDb
...cDCDa
..cDCCa
.cDCCa
.cDca
.ada
""",pal)
    if t in (1,2):
        gem(d,tx+1,ty-6)


def talons(d,x,y):
    stamp(d,x,y,"""
...01234320
..1234454431
.123432324432
.132343344321
.121210120112
.002232233210
..1QRS1QS1QR
..#QTS#RT#QT
....QT..T..T
.....T
""",pal)


def underbelly(d,t,bob):
    # Back leg, set well behind the far forearm.
    yy=bob+(0,-1,1,2)[t]
    d.ellipse((45,54+bob,59,72+yy),sea[1],pal['#'])
    talons(d,51,67+yy)
    # Rounded hip and taper into the serpentine tail.
    d.ellipse((24,37+bob,63,74+bob),sea[1])
    d.ellipse((26,36+bob,63,70+bob),sea[2])
    d.ellipse((32,34+bob,62,65+bob),sea[3])
    stamp(d,39,40+bob,"""
.....11222233333222211221
....123332111122222222111
....111321111112211222222
...2221122211111111111110
...1233322211111111110000
...1223222000000000111100
...01110000aa000100000000
....0111aabbbcccccccbaaa
....001aabcddcdeedddcccb
....11aabcdeeeeeeddddcba
....111accdeeddddddccbaa
...0111aaabbbcccccbbbaa
...12221aacccdddddccca
...12321bcdddeeeeddcba
...12211acccccddccbba
...12111aaabbbbbbaaa
...11111bbccccccccba
...11211bcccdedddcb
...12221bcddcccccba
...11211aaaaabbbaaa
...01211abbcccccba
...12211bcdddddca
...11211bcccccbba
...01111aaaaaaba
...01111bcccccba
...11211bccdcba
...11111abbbba
...1111aabbbb
..01111bbcca
..0121abbba
..011abbb
...01aaa
....00
""",pal)
    stamp(d,56,52+bob,"""
.122111
.1223211
.1232121
.122321
.121221
.22321
.12321
.12210
.12210
.1210
.110
""",pal)
    # Scaled haunches.
    stamp(d,23,52+bob,"""
......001221
....001222111
...01233332111
..012344443321
..012334433322
.01222333332111
012343212233211
012433332112321
123432344322221
1233223334321121
1233322333211111
1221212232210101
.12122212222101
.11222321222111
..111221112221
...0111112221
.....0111121
""",pal)
    talons(d,23,68+bob-(1 if t==1 else 0))


def forearm(im,x,y,far,attack):
    # Forearms curl into golden cuffs and upturned scythe claws.
    leg,tmp=surface(22,27)
    stamp(tmp,0,0,"""
.........01111110
.......01122223210
.....01223454433210
....012345544433210
...0123444343322210
..0123344323332210
..012344321222210
.0123322341122210
.123432344321110
.12334211222110
.1233444321100
.01233444431
.0012234321
.0ca12222111
.0bca11111ac
.0abcdaaaacd
..1acdeedcba
...1abccba1
""",pal)
    shift=1 if attack else 0
    stamp(tmp,2-shift,17,"""
..011223321110
.0123344443331
.12345543455431
.123432232344321
.012210232112210
.00RSQ0RSRQ0QSR
..#STQ#QTS1#QTT
....TT..RT...RT
.....T...T....T
""",pal)
    if far:
        leg=leg.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    im.alpha_composite(leg,(x,y))


def head(d,x,y,t,attack):
    # Far horn and ear, partially hidden by the brow.
    stamp(d,x+24,y-8,"""
................e
...............fe
..............fe
.............fed
............fed
...........fedb
..........eedb
.........eedca
........efedb
.......efedca
.....deeedba
....deedcba
...cedccbaa
..bcccbbaa....ddef
..01cbbaa..cdddef
.00111aa2acdeccd
.011122322bcbba
.021233432cca
.011112221aa
""",pal)
    # High crest containing a captive bolt of lightning.
    stamp(d,x-1,y-12,"""
..............6
..............66
.....6........656
.....56.......6556
.....566......65556
.....5566....655456
......5566...6544456
......54466..5543346.6
..6...544456.544354656
..56...54445554345456
..5566.54444444344356
...4556654443443434556
...3445544433333333446
....33444433322233334456
....2334433322122233344556
.....1233222122333221333346
.....0122212223333322122223
......011222333333332211221
""",pal)
    # The cranium and cheek scales.
    stamp(d,x,y,"""
..........2344444332343321
........234455555433455544321
.......234555444345545555544320
......23444433344455444444343320
.....2344333323344444433333433320
....123333332223344444332222323320
...1233322332212234433322223213330
..12333232222110222222222122321120
.012332221111211122222221100012111
.122322111112211112221211000111110
.123232111011112212112111000111100
.013232222211011111221110000000010
..01232212222211001111001110455320
..01222211211121101101111221332110
.011222111000000111001101021212100
.122111000000000011221111111100000
.123211000000000001232222100000000
.013221000000000001233332100000000
..01232210000000001233333220000000
...123332100000000122233322111111
...012333211101011233334333212111
....0123333321111233333443333210
....0122233333332333344444433330
.....011222233332233344444433331
......01122233322123334444333310
.......011112222112223333332110
........0011111111111222221110
..........001110111111111100
.............0000000000000
""",pal)
    stamp(d,x+10,y-1,"""
......cc
.....cedd
....cedCdb
...cedCECd
..cdbeDFECd
..abaeDECa
...abaCCa
....abad
.....ab
""",pal)
    # Winglike ears and a serrated jade mane.
    stamp(d,x-11,y+5,"""
..6
..65
..6556
...555556
...654445566
....55443445666
....4543223344556
.....454321123344556
......3443211122333456
...66555543211233332211
....55544432212343222111
.....34433333223433221111
.....233322112343322111
......12221122332111111
......122233433222321111
....344455544323334322211
...2345433332223443322111
..34433332222344543221111
.45432111233445543321111
.43210013345443222111110
.2...013443322122333321
....0123432223345543221
....1232223345544332111
....12.223344332111111
......122233211111100
.....1233211011100
.....1221
.....1
""",pal)
    # Back-swept horn and golden eyebrow.
    stamp(d,x-8,y-8,"""
f
fe
fed
.edc
.eedb
..eedc
..deedb
...defec
...cdeedc
....ceeedca
....bdeeeddca
.....bceeeedcbba
......bcddeeedcbba
.......bbcddeeedcba
.........abbcddeedba
..........0aabccedcba
...........00aabcedca
..........0111aacddca
.........0122111accca
..........1122211acba
...........0123211aa
""",pal)
    # Eyes sit deep in shadow below the gilded ridge.
    stamp(d,x+7,y+12,"""
00000000000001100000000000
0@@@0000000001100000000@@@
0@deedb@@@@@@110@@@@@@@de@
1@ceefeedb@@@11122@@@ceed@
11@bdefeeeb@@11122@@deeea0
011@abdeed@@011222@0aeda01
01110@aaa@@01222322100@011
""",pal)
    stamp(d,x+2,y+5,"""
..dec
..bddedca................bcde
...aceeeedca............beeec
....abdeeeeddb........cdeeedb
.....aacdedeeddb....cdeedcba
....3311aabcdeedb..ceedba1
.....233211aabcdecbdedc1
......1122111aabecbeba1
.......0111221aabbcca
""",pal)
    # Jaw is animated separately from the fixed upper fangs.
    gap = (0,0,1,0)[t] if not attack else (4,6,5,3)[t]
    stamp(d,x+12,y+22+gap,"""
..00000000000000000000000
..0@@@@@@@@@@@@@@@@@@@@@0
..0@@@@@@@ABCBCBA@@@@@@@0
..0@@@@@@CDEDEDEC@@@@@@@0
..011@@@@BCDEEDCB@@@@@@10
...0211@@@BBCCDCA@@@11210
...1232111@@@@@@@1112321
....01233322111123333310
.....012333344444433210
......0122223333322110
........011111111110
""",pal)
    if attack:
        stamp(d,x+16,y+26,"""
...@@@@BBBBAAAA
..@@ABCDEDCCDBA
...ABCDEFFEFEDCC
...BCDEFFFFFFECA
....CDDEFFFEEDC
.....BCCDDDCCB
""",pal)
    stamp(d,x+11,y+19,"""
.12334221122345543222211
..123332234455555555554432
...112223445666655665544432
..01112233444555555444444321
..10111222233455554433333321
..0101233221233@@134333@@321
..0201234321221@0123321@0211
..0221122321110101222210110
..01T211222222111112221110
...0TSQ1111122222222111QT
....TS@.RRS........RRS.TT
.....T...S..........T..T
""",pal)
    if attack:
        glowx=x+24
        glowy=y+29
        d.line((glowx-3,glowy,glowx+3,glowy),pal['E'])
        gem(d,glowx,glowy,2+t%2)
    # Short beard tassels arc away from the jawline in flight.
    dy=(0,1,-1,-2)[t]
    for side in [1,-1]:
        ax=x+(35 if side==1 else 19)
        ay=y+25
        path=list(curve([(ax,ay),(ax+side*14,ay-2+dy),
                         (ax+side*10,ay+12+dy),(ax+side*18,ay+8+dy)],26))
        d.line(path,pal['a'],3)
        d.line(path,pal['e'])
        if attack:
            spark=path[12+t*4]
            gem(d,*spark,2)
            if side>0:
                x0,y0=path[-1]
                d.line([(x0,y0),(x0+2,y0-3),(x0+3,y0-1),(x0+6,y0-4)],pal['D'])


def dragon(frame):
    im,d=surface(96)
    t=frame%4
    attack=frame>=4
    bob=(0,2,0,-2)[t]
    membrane(d,False,t,bob,attack)
    membrane(d,True,t,bob,attack)
    tail(d,t,bob,attack)
    forearm(im,55+(3 if attack else 0),41+bob+(0,2,0,-2)[t],True,attack)
    underbelly(d,t,bob)
    forearm(im,23-(2 if attack else 0),40+bob+(0,-2,0,1)[t],False,attack)
    head(d,32,19+bob,t,attack)
    if attack:
        gem(d,53,22+bob,2+t%2)
        paths=[
            [(33,18),(30,20),(30,15),(28,17),(26,12)],
            [(33,17),(32,21),(29,18),(29,22)],
            [(31,19),(28,18),(28,21),(24,19)],
            [(27,19),(32,20),(32,16),(36,18)],
        ]
        d.line([(x,y+bob) for x,y in paths[t]],pal['D'])
    return outline(im)


def build():
    sheet,_=surface(8*96,96)
    for i in range(8):
        frame=dragon(i)
        l,t,r,b=frame.getbbox()
        assert min(l,t,96-r,96-b)>=1,(i,frame.getbbox())
        sheet.paste(frame,(i*96,0))
    sheet.save(OUT)


if __name__=='__main__':
    build()
