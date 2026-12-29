"""An armored swordsman. The blade burns hotter on the upswing."""
from paint import base, cherry, outline, stamp, surface

steel = ['#171429','#332441','#503f60','#715f82','#9d87ab','#dcbace','#fff6ff']
flame = ['#a12035','#f54b25','#ff8a24','#ffb736','#fff471','#fffdee']
pal = {**base, **dict(zip('0123456',steel)), **dict(zip('HIJKLM',flame))}

def sabaton(d,x,y):
    stamp(d,x,y,"""
.21234321
.11333211
.00111101
..aabcbba
..1213222
..12223221
..11211100
..112334322
..2233211222
..1112111112
..0001000000
""",pal)

def pauldron(d,x,y):
    stamp(d,x,y,"""
...d
...ec
...cda.2332
..1acca454432
..223334333432
.23433222233432
.34332111322233
234322110022123
334211100001112
2343211012221bc
a1234333332bdda
.cb1122221bdea
.acdcbbacddba
.1abcdedca21
.1232aaaa01
..11211221
""",pal)

def sword(d,x,y,t):
    stamp(d,x-3,y-25,"""
...M
..LMK
..LMK
.KLLKJ
.KLMKJ
JKMLKKJ
JKMLKKJ
JKMLLKJ
JLMLLKJ
JLMLKLJ
JKLMKLJ
JKLMKLJ
JKKMLLJ
JLMLLKJ
JLMLLKJ
JKMLKKJ
JKMLKKJ
JKKLLKJ
JKKLLKJ
JKMLMLJ
.KLLLJ
.ILKKI
.IKKJI
.HIJII
..IJI
""",pal)
    for i in range(4):
        sy=y-18+i*5
        h = [3,6,1,4][(i+t)%4]
        direction = (-1 if i%2 else 1)
        d.line((x+direction*3,sy,x+direction*5,sy-h), flame[1])
        d.line((x+direction*3,sy+1,x+direction*4,sy-h//2), flame[2])
        d.point((x+direction*6,sy-h-2), flame[2])
    stamp(d,x-7,y-4,"""
c.............d
dc...........de
cdc..abeba..cdc
.1cccbxywbccca
..adccyzxccba
...abccwccca
.....abcba
......ihi
......ihh
......ihh
......ihh
......cab
.....bdeed
.....cdeca
......aba
""",pal)
    stamp(d,x-6,y+2,"""
..0233332
.001222232
.001333222
.000122332
...001112
""",pal)

def visor(d,x,y):
    # Rear wing and lacquered faceplate.
    stamp(d,x+20,y,"""
.......e
......de
.....cde
....cde
...bddd
..bcdea
..adee
.bdec
.bdc
..c
""",pal)
    stamp(d,x+3,y+3,"""
.........345442
.......2344aca442
.....233321adc12342
....233210bdec111332
...2332111cdec111123
..23321111bdea1111223
..332110001ad11100123
..2111a1110ac1001123c
.12112ccca11c1112bdec
.12111abdecccdddddca@
.1211100@aabddbba@@@I
.121110@IIH@@0@@HJKLI
.021110@JLLKI@HILLMJ@
.00121c1HIKLMKHKLJI0c
.01112c212aaIIHHaa22c
.01112ba1232aacc1233c
..0112ba121012331122b
..0011ca121012331122b
...001ca121012330121a
....001a221012330121a
......1ca1111122111a
........bcaa11111ab
..........abcccca
""",pal)
    stamp(d,x-1,y,"""
e
ed
ced
.cec
.acdc
..cdec...a
..acedc.ada
...bcecbdea
....bcdedba
..dc.bdcbca
...cdccbaa
....acbcc
.....aba
""",pal)

def knight(n):
    im,d=surface(56)
    t=n%4
    run=n>=4
    y=(0,-1,1,-1)[t] if run else (0,0,1,1)[t]
    x=1 if run else 0
    stride=(0,4,0,-4)[t] if run else 0
    # Torn red cape.
    for i in range(28):
        xx=i+3+((0,1,0,-1)[t] if i<10 else 0)
        yy=48-i%6-(3 if i%3==0 else 0)-(6 if run else 0)
        top=20+(9-i if i<9 else 0)+y
        d.line((xx,top,xx,yy),cherry[0 if i>11 else 1])
        d.line((xx,top,xx-1,yy-3),cherry[2 if i%5<3 and i<14 else 1])
    sabaton(d,28+stride,39+min(0,stride))
    sabaton(d,14-stride,39+min(0,-stride))
    # Torso and sword arm.
    stamp(d,x+12,y+19,"""
.......wwwvuuuuvvvvwwww
.....vwwwwwwwwwvwwwwwwvu
....uvvvwwwwwwvuuuvvvuwwv
...uvvvvvvvvvvvvuuvvvuuuv
...uvvvvuuuuvvvvuuvuuvvvu
...1uuuvvvuuuuuuvvvvvvuu1
...1uuuuuuuuuuuuuuuuuuuu1
...1uuuvvvvvuuuuuuvvvvuu1
...1111100000000001111111
...0123432211000133443212
...1122222222222333221111
...1112211123322211111121
...0011111011111110011100
....012211000000001122110
....0cbb11112223331111aa
....01accccaa1111accccca
....0a0000abdddeedca0001
...00a010100bd111ac111011
...012211011bd121ac012211
..01233321aacdeeedba12131
..01222221101aabb11011221
..01111111111uvvu11101111
..00aaba1111uvvwvvu1abcc
...000a11011uvwwwvu1100
............uvvvvvvu
.............uuvvuu
""",pal)
    pauldron(d,x+29,y+17)
    stamp(d,x+33,y+30,"""
.122220
.1123321
.101122210
.00111222122
..12222112211
...011122111
""",pal)
    visor(d,x+11+(1 if run else 0),y+4+(1 if run else 0))
    a = (0,2,0,-2)[t] if run else 0
    pauldron(d,x+7+a,y+17)
    # Buckler.
    stamp(d,x+6+a,y+29,"""
......adeddca
....bccccdddcba
..bcdaa2222aacca
.acda211331212acb
.ab1122233222111b
.ab11222bb222111b
.aa1122cxyc22111b
.aa122cxzywc2211a
.aa1122cywc22111b
..b11122cb222111b
..ac11122222211c
...ab112211111ba
....ab1111111ba
.....abb111aba
.......abcba
.........b
""",pal)
    sword(d,46-a//2,y+34+a,t)
    return outline(im)
