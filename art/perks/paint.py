"""24 px perk item illustrations for Spell Flood. Run with Python 3 + Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2] / "public" / "perks"


def palette(s):
    return tuple("#"+c for c in s.split())


ink = "#080923"
white = "#ffffed"
gold = palette("48203d 903944 dc673d ffaa44 ffdd69 fff6ab")
blue = palette("161543 272770 3a4fc1 318be7 53ccff a4f6ff")
cyan = palette("15224b 124e71 0d8f9f 22cebc 78ffd8 ceffe8")
red = palette("3c123b 7d1648 bc2455 f5374b ff795f ffc6a6")
pink = palette("321245 70155e ae2583 e543b2 ff77d0 ffc1e7")
violet = palette("231145 431e78 6636ac 994ce5 c989ff ebc3ff")


def point(x,y,c):
    d.point((x,y), fill=c)


def rect(x,y,w,h,c):
    d.rectangle((x,y,x+w-1,y+h-1), fill=c)


def line(c, *p):
    d.line(p, fill=c)


def poly(c, *p):
    d.polygon(p, fill=c)


def oval(x,y,rx,ry,c):
    d.ellipse((x-rx,y-ry,x+rx,y+ry), fill=c)


def diamond(x,y,rx,ry,c):
    poly(c, (x-rx,y),(x,y-ry),(x+rx,y),(x,y+ry))


def sparkle(x,y,c):
    line(c, (x-1,y),(x+1,y))
    line(c, (x,y-2),(x,y+2))
    point(x,y,white)


def star(x,y,r,c):
    x1,y1=x-r,y-r
    x2,y2=x+r,y+r
    m=max(2,r//3)
    poly(c[2],(x1,y),(x-m,y-m),(x,y1),(x+m,y-m),(x2,y),(x+m,y+m),(x,y2),(x-m,y+m))
    poly(c[4],(x1,y),(x-m,y-m),(x,y1),(x+m,y-m),(x2,y),(x,y+1))
    poly(c[3],(x1,y),(x,y),(x,y2),(x-m,y+m))
    diamond(x,y,m,m,c[5])
    line(c[5],(x1+2,y),(x2-2,y))
    line(c[5],(x,y1+1),(x,y2-2))
    diamond(x,y,1,1,white)


def power():
    # Cinders break away from the bolt's aura.
    poly(red[1], (4,8),(2,12),(2,16),(4,19),(8,20),(17,19),(21,15),
         (21,10),(20,8),(19,12),(17,7),(18,3),(12,7),(8,4),(8,9),(5,12))
    poly(red[3], (4,11),(3,15),(6,18),(11,19),(17,17),(20,14),(19,10),
         (18,14),(15,11),(16,6),(10,11),(7,9),(6,15))
    poly(gold[2], (10,17),(5,16),(4,14),(6,15),(8,12),(15,9),(18,15))
    poly(gold[0],(12,1),(19,1),(14,9),(20,9),(7,22),(10,14),(4,14))
    poly(gold[3],(12,1),(18,1),(13,9),(19,9),(7,22),(11,13),(5,13))
    poly(gold[4],(12,1),(17,1),(11,10),(17,10),(9,18),(12,12),(6,12))
    poly(gold[5],(12,1),(15,1),(9,11),(14,11),(11,15),(13,11),(7,11))
    line(white,(13,1),(7,11),(11,11))
    sparkle(5,5,gold[4])
    point(20,5,red[4])
    point(16,21,gold[3])
    point(2,9,gold[3])


def haste():
    for x,y,l in [(1,7,9),(4,9,9),(2,13,6),(1,16,8),(5,19,5)]:
        rect(x,y,l,1,blue[3])
        rect(x+l//2,y,l-l//2,1,blue[5])
    for side in [-1,1]:
        def p(x,y):
            return (x,11+y*side if side==-1 else 12+y)
        poly(blue[1],p(7,8),p(20,8),p(20,4),p(16,0),p(11,0),p(7,4))
        poly(blue[2],p(9,7),p(18,7),p(18,4),p(14,0),p(13,0),p(9,4))
        line(blue[4],p(7,7),p(7,4),p(11,0))
        line(blue[5],p(8,6),p(8,4),p(11,1))
        line(blue[3],p(20,7),p(20,4),p(16,0))
        poly(cyan[3],p(9,6),p(18,6),p(18,4),p(15,1),p(12,1),p(9,4))
        poly(cyan[4],p(10,4),p(16,4),p(14,1),p(12,1))
        line(white,p(8,6),p(8,5))
        line(blue[5],p(19,6),p(19,4))
        for y,k in [(6,1),(7,3),(8,4),(9,5)]:
            x,yy=p(7,y)
            rect(x,yy,14,1,gold[k])
            point(x,yy,gold[2])
            point(17,yy,gold[k-1])
            point(19,yy,gold[2])
            if y==8:
                rect(8,yy,3,1,white)
        x,y=p(6,8)
        point(6,y,gold[3])
        point(21,y,gold[2])
    poly(blue[2],(10,15),(12,13),(15,13),(18,16),(16,16),(14,14),(12,15))
    rect(13,11,2,3,cyan[5])
    rect(10,11,2,2,gold[3])
    point(10,11,gold[5])
    rect(15,11,2,2,gold[3])
    line(cyan[5],(10,7),(17,7))
    line(cyan[5],(10,16),(13,14),(17,16))
    point(13,8,white)
    point(15,16,white)
    point(2,10,blue[4])


def heart():
    for y,start in enumerate([5,4,3,2,2,2,2,3,4,5,6,7,8,9,10,11],4):
        rect(start,y,24-start*2,1,red[1])
        if y<17:
            rect(start+1,y,22-start*2,1,red[3])
        if y<=13:
            rect(start+1,y,18-start*2,1,red[4])
    poly(red[2],(11,18),(6,12),(9,13),(16,13),(21,9),(19,13))
    poly(red[3],(5,10),(8,6),(14,8),(17,5),(19,7),(17,10),(13,13),(9,12))
    line(red[4],(5,13),(11,19),(12,19),(16,15))
    line(red[1],(4,13),(11,20),(12,20),(16,16))
    line(red[3],(6,13),(11,18))
    line(red[4],(17,8),(14,11))
    point(12,12,red[4])
    line(red[2],(10,5),(11,7),(13,5))
    line(red[5],(4,8),(6,5),(9,5))
    rect(5,6,3,2,white)
    point(4,9,red[5])
    line(red[5],(15,5),(18,5),(20,7))
    rect(14,4,5,1,red[4])
    rect(5,4,5,1,red[5])
    d.polygon([(10,4),(13,4),(12,5),(11,5)],fill=(0,0,0,0))
    # Healing sigil.
    rect(15,10,5,11,gold[0])
    rect(12,13,11,5,gold[0])
    rect(16,11,3,9,gold[2])
    rect(13,14,9,3,gold[2])
    rect(16,11,3,8,gold[4])
    rect(13,14,9,2,gold[4])
    line(white,(16,13),(16,11),(18,11))
    line(gold[5],(13,15),(13,14),(18,14))
    point(20,14,white)
    sparkle(3,17,red[4])


def dash():
    # A buckled boot with a pale wing at the ankle.
    poly(violet[1],(9,2),(17,4),(15,12),(18,14),(21,15),(22,18),
         (20,20),(8,20),(5,19),(6,14))
    poly(violet[3],(10,5),(16,7),(14,13),(20,16),(20,18),(8,17))
    poly(violet[4],(11,6),(15,7),(13,11),(10,14))
    poly(violet[2],(8,14),(13,13),(17,17),(8,17))
    line(violet[4],(15,14),(18,15),(20,15),(21,16))
    line(violet[5],(18,15),(20,15))
    rect(6,18,16,2,gold[2])
    rect(6,18,16,1,gold[4])
    rect(7,20,4,1,gold[1])
    rect(14,20,7,1,gold[1])
    rect(13,18,6,1,gold[5])
    for y,k in [(2,5),(3,4),(4,3),(5,1)]:
        line(gold[k],(8,y),(17,y+2))
    line(white,(9,2),(12,3))
    poly(gold[1],(8,10),(15,12),(16,14),(9,14))
    line(gold[4],(9,11),(15,12))
    diamond(12,12,2,2,gold[2])
    line(gold[5],(10,12),(12,10),(14,12))
    diamond(12,12,1,1,cyan[3])
    point(12,11,white)
    poly(blue[2],(1,4),(8,7),(10,9),(10,13),(7,15),(3,12),(4,12),(1,8),(3,8))
    poly(blue[4],(1,4),(8,7),(9,9),(9,12),(6,13),(3,10),(7,11),(3,8))
    line(white,(1,4),(8,7),(9,8))
    line(blue[5],(2,8),(7,10))
    line(blue[5],(4,12),(7,13))
    point(7,14,blue[5])
    sparkle(20,9,gold[4])
    point(2,17,cyan[4])


def reach():
    for q in range(2):
        # Glowing orbital bands around the focus gem.
        d.arc((1,7+q,22,17+q),177,363,fill=violet[4-q*2])
        d.arc((4,9+q,19,15+q),180,360,fill=pink[4-q*2])
    diamond(12,11,6,10,violet[1])
    diamond(12,10,6,9,violet[3])
    poly(violet[5],(12,1),(8,9),(6,10))
    poly(violet[4],(12,1),(8,9),(12,8))
    poly(pink[4],(12,1),(12,8),(17,10))
    poly(violet[2],(12,19),(9,10),(6,10))
    poly(violet[4],(12,18),(9,10),(12,9))
    poly(pink[3],(12,9),(17,10),(12,18))
    diamond(12,10,2,5,pink[5])
    diamond(12,10,1,3,white)
    line(white,(7,9),(12,1))
    for q in range(2):
        d.arc((4,9+q,19,15+q),0,179,fill=pink[5-q*3])
        d.arc((1,7+q,22,17+q),0,180,fill=violet[5-q*3])
    line(violet[4],(10,18),(12,20),(14,18))
    point(12,19,pink[4])
    diamond(3,15,2,2,gold[3])
    diamond(3,15,1,1,gold[5])
    point(3,14,white)
    sparkle(20,6,gold[4])
    sparkle(17,20,violet[5])
    point(3,4,white)


def twin():
    d.arc((2,5,20,19),185,300,fill=blue[3],width=2)
    d.arc((2,4,20,18),186,290,fill=blue[5])
    d.arc((3,4,21,19),1,113,fill=gold[2],width=2)
    d.arc((3,4,21,19),10,110,fill=gold[4])
    star(15,8,7,gold)
    star(8,15,7,blue)
    point(5,3,white)
    point(20,20,blue[4])
    point(17,21,gold[4])
    point(3,19,blue[3])
    point(19,3,gold[3])


def surge():
    # Streamers wrap around a moving pulse.
    poly(cyan[1],(1,5),(12,7),(18,7),(21,10),(22,13),(20,16),(17,18),
         (9,17),(6,15),(1,13),(9,13),(4,10),(1,8),(8,9))
    poly(cyan[3],(2,5),(12,7),(17,8),(19,9),(21,14),(15,16),(9,16),
         (3,13),(9,14),(12,13),(3,9),(12,10))
    line(cyan[5],(3,6),(11,8),(17,7))
    line(cyan[4],(2,13),(9,15),(12,15))
    line(cyan[4],(4,9),(11,12))
    line(blue[4],(1,18),(5,18),(10,19))
    line(blue[5],(6,18),(10,19))
    line(blue[3],(3,3),(11,5))
    line(blue[5],(7,4),(11,5))
    oval(16,12,6,6,cyan[2])
    oval(16,12,5,5,cyan[4])
    oval(16,12,4,4,cyan[5])
    oval(16,12,2,2,white)
    star(16,12,6,cyan)
    line(white,(8,12),(21,12))
    sparkle(19,3,gold[4])
    sparkle(13,20,gold[4])
    point(1,10,white)
    point(21,18,blue[4])


def ward():
    def shield(x,y,s,c):
        poly(c,(x,y),(11,y-3),(12,y-3),(23-x,y),(23-x,12),(20-x,17-s),
             (12,21-s),(11,21-s),(x+3,17-s),(x,12))
    shield(3,5,-1,gold[1])
    shield(3,5,0,gold[3])
    shield(4,6,1,gold[4])
    shield(5,7,2,gold[0])
    shield(6,8,3,blue[2])
    poly(blue[3],(6,8),(11,5),(11,18),(8,15),(6,12))
    line(blue[4],(6,9),(6,8),(11,6))
    line(blue[1],(13,6),(17,8),(17,12),(14,16))
    line(gold[5],(3,11),(3,5),(11,2),(12,2),(19,5))
    line(white,(4,5),(8,4))
    line(gold[5],(6,16),(11,20))
    star(12,11,5,gold)
    point(11,11,white)
    sparkle(3,5,gold[5])
    sparkle(20,17,blue[5])
    point(2,16,blue[4])
    point(20,2,blue[5])


def frostbite():
    # Six arms in alternating pairs preserve the silhouette at small sizes.
    for sx in [-1,1]:
        for sy in [-1,1]:
            def p(a,b):
                return (11-a if sx<0 else 12+a,11-b if sy<0 else 12+b)
            line(blue[2], p(0,0),p(0,10))
            line(blue[4], p(0,0),p(0,9))
            line(blue[3], p(0,1),p(9,6))
            line(blue[4], p(0,0),p(9,5))
            line(blue[5], p(0,1),p(9,5))
            line(blue[3], p(0,4),p(3,7))
            line(blue[5], p(0,5),p(3,8))
            line(blue[3], p(5,2),p(9,1))
            line(blue[5], p(6,3),p(9,2))
            line(blue[4], p(5,3),p(6,7))
            line(blue[5], p(6,4),p(7,7))
            point(*p(9,5),white)
            point(*p(0,9),white)
    poly(blue[2],(7,10),(11,6),(16,9),(16,13),(12,17),(7,13))
    diamond(11,11,4,5,blue[4])
    diamond(12,11,4,5,blue[4])
    diamond(11,11,3,4,blue[5])
    diamond(12,11,3,4,blue[5])
    diamond(11,11,2,3,blue[3])
    diamond(12,11,2,3,blue[3])
    rect(11,9,2,5,white)
    rect(10,11,4,1,white)
    point(5,3,white)
    point(18,20,white)
    point(21,11,blue[4])
    point(2,11,blue[4])


def echo():
    # Brass looking glass with two differently colored reflections.
    line(gold[1],(12,14),(5,21))
    line(gold[1],(11,14),(4,21))
    line(gold[2],(11,13),(3,21))
    line(gold[5],(10,13),(3,20))
    diamond(4,20,2,2,gold[3])
    point(4,20,pink[5])
    oval(14,10,7,8,gold[1])
    oval(14,9,7,8,gold[4])
    oval(14,9,6,7,gold[2])
    oval(14,9,5,6,violet[1])
    oval(14,9,4,5,violet[3])
    poly(blue[3],(10,7),(13,4),(16,4),(18,6),(10,12))
    poly(pink[3],(12,13),(18,7),(18,11),(15,14))
    line(blue[5],(10,8),(14,4))
    line(white,(10,10),(16,4))
    line(pink[5],(14,13),(18,9))
    line(white,(15,13),(18,10))
    line(gold[5],(7,8),(7,6),(10,3),(12,2))
    diamond(14,2,2,1,gold[5])
    point(14,2,pink[4])
    line(gold[5],(13,16),(17,16),(20,13))
    diamond(9,15,2,2,gold[3])
    diamond(9,15,1,1,pink[4])
    point(8,15,pink[5])
    sparkle(4,7,blue[5])
    sparkle(18,20,violet[4])
    point(3,12,violet[4])
    point(7,2,blue[4])


def draw_icon(paint):
    global d
    image=Image.new("RGBA",(24,24))
    d=ImageDraw.Draw(image)
    paint()
    alpha=image.getchannel("A")
    outline=Image.new("RGBA",image.size,ink)
    outline.putalpha(alpha.filter(ImageFilter.MaxFilter(3)))
    return Image.alpha_composite(outline,image)


if __name__=="__main__":
    ROOT.mkdir(parents=True,exist_ok=True)
    for fn in [power,haste,heart,dash,reach,twin,surge,ward,frostbite,echo]:
        draw_icon(fn).save(ROOT/(fn.__name__+".png"))
