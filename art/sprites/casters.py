from paint import aqua, base, outline, stamp, surface
from brute import bone

venom = ['#10202f','#163740','#266350','#47935c','#80c957','#c2eb64','#f4ff97']
frost = ['#1a153a','#222050','#253981','#3062b4','#5ca1f2','#7ceffe','#baffff']
archer_pal = { **base, **dict(zip('0123456',venom)), **dict(zip('HIJKLM',bone)) }
mage_pal = { **base, **dict(zip('0123456',frost)), **dict(zip('HIJKLM',['#342650','#7c6381','#b591a4','#e4bbc9','#ffe2bf','#fffdfa'])) }

def archer(n):
    im,d=surface(32)
    t=n%4
    x,y=4,3
    stride=(0,2,0,-2)[t] if n>=4 else 0
    for i in (-1,1):
        stamp(d,x+7+3*i+i*stride,y+20+min(i*stride,0),"""
.11
.ii
.hhi
.ijijj
.gghhh
""",archer_pal)
    y+= (0,-1,0,-1)[t] if n>=4 else (0,0,1,1)[t]
    stamp(d,x,y+9,"""
......2233332
....2343322322
....23322232123
...233231232121
...323221123210
..2332212331211
..2322211121ha0
.2322323aaaaacb
.1323312iighb10
.2233122211h0112
.123212311101120
.132111111101112
.12..101100.0112
.1...1.10...0.1
""",archer_pal)
    stamp(d,x-2,y+6,"""
.32..33
.433.43
..44133
...k#k
..hjkkk
..giiig
..ghiij
...hiih
...hiih
...hig
""",archer_pal)
    stamp(d,x+2,y,"""
......2344332
....23455544322
...2344543334332
..234433322223332
..343332123332242
.23332123JKKLKJ13
.2322321KLLKLLKK2
.232221JKKKKLKKK1
.12221IJ@@@@K@@@1
.12211II@xy@K@yx@
.221011JK@w@K@wH1
.210011IJKLI@KKJ1
.1100111HJKKJKJ1
..11222111HIHIH
...11233321111
""",archer_pal)
    stamp(d,x+12,y+13,"""
.2322
.123332hiJK
..11221hiJK
....001hiIJ
""",archer_pal)
    bow = (0,0,-1,0)[t] if n<4 else (0,1,0,1)[t]
    xx,yy=x+18+bow,y+6
    d.line((xx,yy+1,xx-5,yy+10), bone[1])
    d.line((xx-5,yy+10,xx,yy+19), bone[1])
    stamp(d,xx,yy,"""
.d
.ac
.ib
.ji
..ji
..kji
...ji
...cj
...dc
...ii
...hi
...dc
...cj
...ji
..kji
..ji
.ji
.ib
.ac
.d
""",archer_pal)
    stamp(d,x+6,yy+8,"""
.vv..............K
..vw.............LK
.vvvijjkkkjkkkjjdkLL
..w..............JI
.v...............J
""",archer_pal)
    stamp(d,x+3,y+12,"""
..2222
.234432
.23332hiHJJ
.13322hiJKJJ
.12222hiIJJI
..2211ggHII
""",archer_pal)
    return outline(im)

def flame(d,x,y,t):
    shapes = [ """
....B
...BC
...BDC
..BCDCC..C
.BBCDDC.CC
.CDDDDCDC
.CDDDEDCD
..DDEEDD
...DDDD
""", """
......D
.....CD
..C..DC
..CCCDCB
..BCDDDC.C
..CDDDECC
.CDDEDDEC
..DEEFED
...CCDD
""", """
...C
...DC..D
..CDC.D
..CDCDD
CBBCDDEC
.CDDDEDBC
..DEDEDD
..DEFFECD
...DCDE
""", """
.....C
....C..C
...DD.C
..BCDC..
.CCDDCDC
..CDEEDDC
..DDEEED
..CEFEDD
...EDCD
""" ]
    stamp(d,x,y,shapes[t],mage_pal)

def mage(n):
    im,d=surface(40)
    t=n%4
    x,y=6,5+(0,-1,0,1)[t]
    if n>3: x+=1
    for i in range(18):
        xx=x+3+i
        yy=y+26-(i%5) + int(i%3==0) - ((18-i)//4 if n>3 else 0) + (0,1,3,1)[(i//3+t)%4]
        d.line((xx,y+16,xx,yy),frost[1+i%2])
        if i%3==0 : d.point((xx,yy+2),aqua[2])
    stamp(d,x+2,y+12,"""
......3221112232
....43433321123331
...312232322123321
..22312222110113321
..22312222110113232
..223112321101122312
.322211221a001123312
.322211221c001123312
.322211231da00ba22312
.222113312ca00ac22332
.22312312ca000bc12232
.22.2332aca0101ca1222
.12.332aba101001ca123
.1.2232ba0212011ab.23
...132aa.12211.11a..3
...121a..11.1...1
...11....1
""",mage_pal)
    stamp(d,x+1,y,"""
......2
.....22...22
.....34.23342
...2433434EE32
..23443332DD3332
..23323211bca3434
.2332213acdeaeca4
.232213aHJKLLKca13
.22311aHJKLLLKLca3
.1221aHIJKKKKKLca2
.1211aIJ@@@@K@@@c2
..211cHI@EF@J@FEc1
..121bcJH@D@J@D@b1
..1121bIJKJI@KJJ11
...1121cHJKKJKJa1
...1111aHJIJIJIb1
....11211cababca
....1.1221aEEa
.........1aDca
""",mage_pal)
    for dx,dy in [(-4,1),(17,-2)]:
        hy=y+17+dy+(0,1,0,-1)[(t+dx)%4]
        hx=x+dx
        stamp(d,hx,hy,"""
...K...J.L
...J.L.K.K
..2HJKKJJ.
..11IJJKI
..1abbbca
..231ddc1
.1232211
.1233111
.121111
.11
""",mage_pal)
        flame(d,hx+1,hy-9,(t+dx)%4)
    return outline(im)
