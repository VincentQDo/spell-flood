from paint import base, outline, stamp, surface

iron = ['#211629','#382642','#5d4361','#87617a','#b68a91','#deb5a6','#fff7d6']
bone = ['#483049','#926167','#cd9280','#ffd198','#fff4c5','#fffdf1']
pal = { **base, **dict(zip('0123456',iron)), **dict(zip('HIJKLM',bone)) }

def boot(d,x,y):
    stamp(d,x,y,"""
.uwwvuv
.vwvwvu
.vvuwvu
.auuuua
.accdda
.122320
.2344332
.13032122
.11011111
""",pal)

def fist(d,x,y):
    stamp(d,x,y,"""
..22222322
.21uvuvv10
.1avwwuva10
.aavuuvvba0
.2cbacdc332
..122221211
..vwvwvuvv
..vwxvwwv#
..2vwwvvv
""",pal)

def arm(d,x,y):
    stamp(d,x,y,"""
......L
....##KJ
.K...#KKJ
.KJ.##JJI
.JJ23445532
..I244333443
.234333223332
.343322112332
.3321111cd322
.22121caacde1
.21bccd321abc
.cbda1122210a
.adauuvvvuvv
.1uvvwvvwvvu
..vwxwwuwvu
..1uwwvuvu
""",pal)
    stamp(d,x,y+14,"""
..cd#1acba
.cc23422ca
.2344333332
.1332213232
.1211112121
.aba101a1ca
.cadcbcbcca
""",pal)
    fist(d,x,y+17)

def brute(n):
    im,d=surface(48)
    t=n%4
    run=n>3
    x,y=5,5
    step=(0,4,0,-3)[t] if run else 0
    swing=(-1,2,0,-2)[t] if run else (0,0,1,0)[t]
    boot(d,x+20+step,y+28+min(step,0))
    boot(d,x+9-step,y+28+min(-step,0))
    if run: x+=1
    y+=(0,-1,1,-1)[t] if run else (0,0,1,1)[t]
    arm(d,x+25-swing,y+9-(1 if t==1 else 0))
    stamp(d,x+6,y+4,"""
......vvxxwwwvvuvvv
.....vwxyxxwxxwvuvuv
....uvvwwwwwvwwwwvvvvu
..vwwuvvwwvvvwwvvvvwwvu
..vwvvwwvvvvvwwwwuvvwvu
.vwwwvvwwwvvvvvvvvvvvvvu
.vwwwvvwwwvvvvvvvvvvvvvu
.vwwwvvwwwvvvvvvvvvvvvvu
.vwwwvvwwwvvvvvvvvvvvvvu
.vwwwvvwwwvvvvvvvvvvvvvu
.vvvuvvvuwvvvvvvvvvwwwvu
.uvvvvwvuvvvvwvvuvvwwwvu
.vvvuwvwvwwvvvvvuuvvwwvu
.vvvuvvvwwwwvvvuuuvvvvvu
.uvvuvvuvvvvvvuuuuvuvvvu
..uuuuvuvvvvuuuvuvuvuvv
..#112aauvvuuuvvvuvvvuv
..#2213abaauuuuvvuvvuv
...#2111cdbbaaaaaaaaba
...#222110abcdeedcaca
....#1022210ad11cb012
....#ab10111bd11cb010
.....abcccabcdedecbbb
.....2111aabcaacbaac
.....112211100001121
.....221122100011221
""",pal)
    arm(d,x+swing,y+9+(1 if t==2 else 0))
    x+= 2 if run else 0
    y+= 1 if run else 0
    # The far horn tucks behind the head.
    stamp(d,x+26,y,"""
.........L
........LK
........LK
.......LLK
......LLKI
..c..LLKKI
.cdaLLKJI
.cdaKKJI
.acbJI
..aa
""",pal)
    stamp(d,x+9,y+1,"""
...............x
........wxx...xwwv
......uvvwxwyxxxwwv
....uvwwwwxyxxwwxwwu
...vwxwwwwxxwvwvwxwvu
..vwxxvwxwvwwvvwvvwww
.uvvwvwvwvvvwvvwvvwwv
.uvvwvvvvwvvwvvwvvwww
.uvvvvvvuvvwuuvuwwwww
.uuvvvuvvuuuuvvuuvvvu
.uuuvuuv@@@uvvvvu@@@u
.uvuvvv@defd@uu@dffdu
..uvvuv@ceff@uu@efew
..uvvvuuv@@@1233221v
..uuvvwvvv11233333221
...uuvvwv1123H@322@32
....uvvLv1221@1121@21
....uuvLK01111111112L
.....uuKJ1@@@@@@@@@JK
......vvJJuvuuvvuvuI
.......uuvwwwwvvwwv
........uvvvwvvwvv
.........uuuuvuvu
""",pal)
    # Back-swept near horn with a ring at its root.
    stamp(d,x+3,y+1,"""
L
KL
KL
JKL.........bda
.IKLL......becb
.IKKLLL...bedac
..IKKKLLL.edaa
...IJJKLLLdaaa
....IIJKKKdaaa
......IIJJcab
........IIab
""",pal)
    return outline(im)
