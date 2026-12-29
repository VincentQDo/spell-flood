from paint import aqua, cherry, outline, stamp, surface

HAT = """
.22333455
.123454433432
.1321##33343332
.1#...#232344332
......12332334332
.....1233323333432
.....1223322335343
....1222233235f5344
....a112223222533344
...1aca1122222232212
..12abcdbaaaaabcdeea1
.22312abcdddeecADFea13
234432211aabbbcBDEca1344
.225554433333221123345554
...112344555555555554321
......001122223332211
"""

FACE = """
.112211110000110
1221100000000112
12100@@@@@@@@@01
1200@@de@@@de@@0
1210@@ef@@@ef@@0
12310@ed@@@ed@01
112110@@@@@@@@01
.12211000000011
"""

COAT = """
.....12110000a321
....223320aaaa3211
...2343321abc123221
..12344221dea033422
..1233321cb01023321
.12331122ce00113222
.12222221ca000123332
132222311ca000123322
12d332211bc00001132bc
..12cdddeca111aacdd3
.....111111000001
"""
SCARF = """
..vvvuu
.vxwwvvvvvvvvuuuu
vwxxyyxxwwwwwwxwv
uwvwwwwxxxxxxwwv
.uvvuuuvvvvvvvv
...uuuuuuuuu
"""
HAND = """
..####
.#jkkj#
.#jjii#
.#ijjih#
..#ihh#
...###
"""

def feet(d, x,y, front=False):
    stamp(d,x,y,"""
hiiih
hiihh
ghhijj
ghiiiii
#gggggg
""" if front else """
hiiih
hihhh
hhijjh
ggiiii
#gggg
""")

def hero(n):
    im, d = surface(48)
    run = n>=4
    t = n%4
    x,y = 4,6
    lift = (0,-1,0,-1)[t] if run else (0,0,1,1)[t]
    lean = 1 if run else 0
    # Catching the wind.
    waves = [0, 0, 1, 1, 1, 0, -1, -1, -1, -1, 0, 0]
    for i in range(16):
        stage = (i + 3*t)%12
        e = y+18 + waves[stage] + i//3 + lift - ((15-i)//4 if run else 0)

        if i > 2:
            low = y+25+waves[(i + 3*t+6)%12]-i//7+lift-((15-i)//5 if run else 0)
            d.line((x+i-1,low,x+i-1,low+2),cherry[1])
            d.point((x+i-1,low),cherry[2])
            if i==4: d.line((x+i-1,low,x+i-1,low+2),cherry[3])
        d.line((x+i-1,e,x+i-1,e+3+(1 if i<6 else 0)),cherry[0])
        d.line((x+i-1,e,x+i-1,e+2),cherry[2 if i<12 else 1])
        d.point((x+i-1,e),cherry[3])
        if i==1: d.line((x+i-1,e,x+i-1,e+4),cherry[4])
    # Stride and boots.
    step = (-1,3,1,-2)[t] if run else 0
    feet(d,x+21+step,y+29+min(step,0),True)
    feet(d,x+14-step,y+29+min(-step,0))
    x+=lean
    y+=lift
    stamp(d,x+10,y+20,COAT)
    # Left hand.
    arm = (0,-2,0,2)[t] if run else 0
    stamp(d,x+9+arm,y+21,"""
...2332
..234332
.23433221
.23332221
12322bde1
1221ceca
.12dca11
..aahhii
...#ighh
....###
""")
    stamp(d,x+12,y+14,FACE)
    stamp(d,x+11,y+20,SCARF)
    stamp(d,x+7,y+1,HAT)
    # Warm pin on the scarf.
    stamp(d,x+12,y+22,"""
.de
cefb
.bd
""")
    # Knotted wrist and the wooden staff.
    stamp(d,x+24,y+22,"""
.2321
23432ca
23322de
13221bd
1211ac
.11
""")
    sx,sy = x+32, y+10 - (0,1,1,0)[t] + (0 if not run else arm//2)
    stamp(d,sx-3,sy,"""
....E
...EDF
..EDCDF
..EDBDE
.EDCBDDE
.DCBADDE
.BDBACDC
a.BDCDb.e
eacBCD.de
.cdaacdca
.abcdec
...acb
...cda
...bda
...hib
...ijh
...ijh
...ijh
...ijh
...ihh
...ihh
...dca
...ac
""")
    stamp(d,x+28,y+22,HAND)
    # Star sparks blink around the staff crystal.
    if t in (0,1): d.point((sx+4,sy+1),aqua[4])
    if t in (1,2): d.point((sx-3,sy+3),aqua[3])
    return outline(im)
