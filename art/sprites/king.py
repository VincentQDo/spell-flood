"""The skeletal monarch. Fire, crown and clawed hands levitate independently."""
from PIL import Image
from paint import base, gilt, outline, stamp, surface

velvet = ['#161338','#292053','#402886','#6338b5','#9853e5','#c884ff','#f6d7ff']
ghost = ['#952080','#e42187','#ff4184','#ff789e','#ffe0dd','#fffaf6']
ivory = ['#492343','#935578','#c38190','#f8bdae','#ffe9bc','#fffdec']
pal = {
    **base, **dict(zip('0123456',velvet)),
    **dict(zip('HIJKLM',ivory)), **dict(zip('PQRSTU',ghost)),
}

def mantle(d,x,y):
    stamp(d,x,y,"""
.e
.cd
.ced
.acdc
..ced..be.........c
..acdebdc..bcd...dd
...bdedecddedda.bea
...acdedcdaaccaada
....acccbbbbaabca
......a12244432aa
.....12234333432aca
....1233311112322ca
...123321112111232ba
..123321112d211122ac
.123211122dcd211221ca
.13211122dacdc21121ca
.12211112cdcd211121ca
.a22100112cd2100121ca
.bda11000122000101aca
.abcda1110000111bcdc
..0aacdbbaaaabcddca
..111aabccccccbaa1
...1222111aaa11122
...011223333322211
....0011122211100
""",pal)

def skull(d,x,y):
    stamp(d,x,y,"""
......IJKLLLLLLLLKKJ
...HIIJKKLMLLLLLLLLLKK
..HIJJKKLLLLKLLLLLLLLKK
..IJKLLKLLLKJLLLLKKKLLL
..IJKLLLLLJKLLLLKJLLKKK
..IJKKKLLLLLLLLLLLLKLLL
..IIJKKKKKKLLLLLLLKKLLK
..HIJHHIJKKLLLLLLKJIIIJ
..HII@@@@HIJKKKKJI@@@@J
..HJI@@@@@@IJKKJI@@@@@I
..HJJ@@@@@@@JKKJ@@@@@@I
..HJKI@@@@@@JKLK@@@@@H
..HIJKJI@@HIJKLKI@@HIK
...HIJKKJKJKL@@KLJJKLK
....HIJIJKLL@@@@LKKKJ
.....IHIJJL@@@@@@KJJH
.....H@HKJKKKKKKKKJ@H
.....H@@JJKJKLKLKJK@H
......IH@HJ@K@J@J@H@I
......I@@@I@@@@@@I@JI
......IJI@J@K@K@K@IJ
.......IJKJJKJKJKJJI
........IIJKKKKKJJI
..........IHHHHHI
""",pal)

def crown(d,x,y):
    stamp(d,x,y,"""
.................e
................ded
...............cefe
..d.............dee............e
.dee....e......beed......e...cef
.ceb...ded.....cddd.....ef....ed
.ade...ade....cdcbc....ded..cde
..cdb..accb..cdcabc..bcdc..cdc
..bdec.abdcccdcabcdcbdcc..cddc
...cedeabccddeccddedddcecddeda
...acdecbbacccdeedcccaadeddcba
...acddeccbaadeSTedabdeeddecaa
....acbccccadeSTUSedacccbaacca
....acdaaaadeSRSTSRdeaaabcdeca
....acdededccPQRQRPccddddeedca
....abcccccbdcPPQPdcbcccabcba
.....aabbcccdadcPcdabcccccca
.....0001aaaaabccaacaaaaccb
""",pal)

def eyes(d,x,y,t):
    for xx in (x+5,x+17):
        stamp(d,xx,y+9,"""
.PQQR
.RTTS
.QSSRP
..PQ
""" if t%2==0 else """
.PQRP
.QSTTQ
.QRSR
..PQ
""",pal)

def claw(d,x,y,t):
    stamp(d,x,y,"""
..LK..........K
..JK...L...K..J
..IKL..K...K..J
.IHIJ..J..LJ.KL
..HIJ..I..KJ.JI
...IJKHJK.JI.J
...IJKIJL.JJK
...HIJKJJKJKI
....IIJKKKJI
....aaHHHHa
...bcdeeeda
...a123321ca
..1a321121ca
..1121da212ca
..121acb111ca
.1121222111ca
.1a2111111ab
.aaba0011aba
..1abbaabb
...11aaa1
""",pal)
    # Flare around a suspended crystal ember.
    x+=8
    y-=5+(0,2,1,0)[t]
    for i in range(8):
        h=(1,3,2,4,7,6,3,1)[(i*3+t)%8]
        x0=x-4+i
        y0=y-min(i,8-i)
        d.line((x0,y0,x0+1,y0-h),ghost[1])
        d.line((x0,y0,x0,y0-h//2),ghost[2])
    stamp(d,x-5,y-5,"""
...QQSRQ
..RRSSTSR
.RSTTTSRSQ
QRSTUUTSSR
.RSUUUUTSR
.RSTUUTTSQ
.QRSTTTSRQ
..PRSSRQQ
...PPQQ
""",pal)

def robes(d,x,y,n):
    run=n>=4
    t=n%4
    # High collar and royal cape. Each fold ripples in sequence.
    d.polygon([(x-26,y+18),(x-16,y+21),(x+18,y+21),(x+23,y+15),(x+20,y+37),(x-22,y+37)],velvet[1])
    d.polygon([(x-22,y+28),(x+20,y+28),(x+18,y+58),(x-23,y+53)], velvet[1])
    for i in range(44):
        v=i%9
        wave=[0,2,3,1][(t+i//4)%4]
        length=29+(v if v<5 else 9-v)+wave-(4 if i<10 else 0)
        color=velvet[3 if v in (0,1) else 2 if v in (2,3,8) else 1]
        lean=-4-(6 if run else 0)+wave
        dx=x-22+i
        y1=y+28
        for j in range(length):
            xx=dx+int(lean*(j/length)**2)
            d.line((xx-1,y1+j,xx,y1+j),color)
            if j>length-4:
                d.point((xx,y1+j),velvet[3 if v in (3,4) else 4])
        if v in (1,5):
            d.point((xx,y1+length+wave+1),velvet[4])
    stamp(d,x-13,y+30,"""
.....1221100000001222
.....1221100000001222
....12332100000001232
....122211100000001232
...1122221110000001232
...1123211110000001232
...1123211110000001232
...22211222100000012321
...22211222100000012321
...22212221100000112321
...22211222100000112321
...22211121100000012221
...11221222100000012221
...12212111222100112221
...12212111222221111221
...12211111000000011121
...1222111a0000000011221
...122111ca0000100011221
...122111ca00100010011221
...12211ca001220221001121
..122111ca001122210000121
..12111ca00100111000101221
..13111ca01011111101100121
..1311ca011111010111110121
..1311ba011100000001110121
..1311ba011000000000011121
.12311ba010000000000000122
.1311ca00110000000000111221
.1311ca01100101110100111221
.1311a0111001012101001111221
.1311a1110001123211001111221
.131a01100001122211000111121
.11a011000111001001000111121
.11..1..11..11...11...11..11
""",pal)
    for i, direction in enumerate((-1,1)):
        p=[(x+4,y+38),(x+direction*6+4,y+48),(x+4+direction*8,y+57),(x+4+direction*11,y+62)]
        d.line([(u-1,v) for u,v in p],gilt[0],3)
        d.line(p,gilt[1])
        d.line([(u-1,v) for u,v in p],gilt[3])
        d.line([(u-3*direction,v) for u,v in p],velvet[3])
    stamp(d,x-2,y+41,"""
.....bdeba
....adeTeda
...adeSTSea
.abcdeSUSedca
..abcdRSRdca
....acQQca
.....acda
......ab
""",pal)

def king(n):
    im,d=surface(80)
    t=n%4
    run=n>3
    y=5+(0,-2,0,2)[t]
    x=38 + (1 if run else 0)
    robes(d,x,y,n)
    plate, p = surface(23,26)
    mantle(p,0,0)
    im.alpha_composite(plate.transpose(Image.Transpose.FLIP_LEFT_RIGHT),(x+6,y+18+(0,1,0,-1)[t]))
    mantle(d,x-27,y+18+(0,1,0,-1)[t])
    # Hood and flames.
    d.ellipse((x-16,y+8,x+16,y+38), velvet[3], velvet[4])
    d.ellipse((x-13,y+9,x+14,y+37), velvet[1],velvet[2])
    xx=x-11
    yy=y+16
    skull(d,xx,yy)
    eyes(d,xx,yy,t)
    crown(d,xx-4,yy-15+(0,0,1,1)[t])
    claw(d,3+(0,1,2,1)[t],y+41+(0,3,0,-2)[t],t)
    claw(d,60+(0,-1,-2,-1)[t],y+37+(0,-3,0,2)[t],(t+2)%4)
    return outline(im)
