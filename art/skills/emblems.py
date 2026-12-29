"""Original 48px skill emblems for Spell Flood. Requires Python 3 and Pillow."""
from pathlib import Path
from math import tau, sin, cos
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2] / 'public' / 'skills'


def palette(colors):
    return ['#' + color for color in colors.split()]


INK = '#090921'
CREAM = '#fffcee'
WHITE = '#ffffff'
G = palette('491b35 8b3331 ce5327 f98f2d ffc644 ffee86 fffff0')
V = palette('220e4a 3f1e84 6a2bc7 9f4af0 c890ff edcbff fff4ff')
B = palette('131a46 222d80 254bc7 2e89f6 4cdcff 95faff eaffff')
E = palette('082537 084f52 068460 11c57e 46f99a 9affc4 e4ffb0')
F = palette('3e0d39 771854 c41f68 f63f87 ff79b3 ffaac9 ffe0e1')
R = palette('3f1237 721435 aa1b37 e83437 ff6242 ff965e ffdc95')


def pt(x,y,c):
    pen.point((x,y),fill=c)


def rect(x,y,w,h,c):
    pen.rectangle((x,y,x+w-1,y+h-1),fill=c)


def line(c,*path,w=1):
    pen.line(path,fill=c,width=w)


def poly(c,*path):
    pen.polygon(path,fill=c)


def disk(x,y,r,c):
    pen.ellipse((x-r,y-r,x+r,y+r),fill=c)


def gem(x,y,rx,ry,c):
    poly(c,(x-rx,y),(x,y-ry),(x+rx,y),(x,y+ry))


def glint(x,y,r,c):
    gem(x,y,1,r,c)
    gem(x,y,r,1,c)
    pt(x,y,WHITE)


def star(x,y,r,c):
    k=max(2,r//3)
    poly(c[2],(x-r,y),(x-k,y-k),(x,y-r),(x+k,y-k),(x+r,y),(x+k,y+k),(x,y+r),(x-k,y+k))
    poly(c[4],(x-r,y),(x-k,y-k),(x,y-r),(x,y),(x+r,y),(x+k,y+k),(x,y+r),(x,y))
    poly(c[5],(x-r,y),(x-k,y-k),(x,y-r),(x,y))
    gem(x,y,k,k,c[5])
    glint(x,y,r//2,CREAM)


def hero():
    # Six stars in the first ring of Orin's spell; the crossed inner orbit
    # shares the same violet as his cloak.
    def turn(angle,u,v):
        return (round(23.5+u*cos(angle)-v*sin(angle)),round(23.5+u*sin(angle)+v*cos(angle)))
    def arc(r,color,start=0,end=360,w=1):
        pen.arc((24-r,24-r,23+r,23+r),start,end,fill=color,width=w)
    arc(20,V[1],w=5)
    arc(19,V[3],w=3)
    arc(15,V[2],w=2)
    arc(10,V[1],w=2)
    for i in range(6):
        a=tau*(i/6-0.25)
        s=i*60-90
        arc(20,V[4],s+9,s+27,w=2)
        arc(19,V[5],s+10,s+16)
        arc(15,V[4],s+31,s+48)
        poly(V[2],turn(a,10,0),turn(a,16,0),turn(a,13,4))
        gem(*turn(a+tau/12,17,0),1,1,V[5])
        x,y=turn(a,17.5,0)
        star(x,y,5,G if i%2==0 else V)
        pt(x,y,WHITE)
    for x,y in [(8,6),(39,5),(7,41),(40,40)]:
        glint(x,y,2,V[5])
    # The central prism has countershaded facets and swept, asymmetrical tips.
    disk(24,24,9,V[0])
    for i in range(8):
        a=tau*i/8
        r=12 if i%2==0 else 11
        col=B if i%2!=0 else G
        poly(col[2],turn(a,0,0),turn(a,4,-3),turn(a,r,0),turn(a,4,3))
        poly(col[5],turn(a,0,0),turn(a,4,-2),turn(a,r,0))
        line(col[4],turn(a,0,0),turn(a,r-2,0))
    gem(24,24,4,6,G[3])
    gem(24,24,3,6,G[5])
    gem(24,24,1,7,WHITE)
    gem(24,24,7,1,WHITE)
    rect(23,23,3,3,WHITE)


def ranger():
    # Three emerald arrows with thorn-shaped heads, leaf fletching and
    # brass binding. The middle arrow is deliberately nearest the viewer.
    def arrow(x,y,k):
        def f(u,v):
            return (x+round((u*.515+v*.857)*k),y+round((v*.515-u*.857)*k))
        def shape(c,*points):
            poly(c,*(f(u,v) for u,v in points))
        def edge(c,*points,w=1):
            line(c,*(f(u,v) for u,v in points),w=w)
        edge(E[1],(6,0),(47,0),w=5 if k==1 else 4)
        edge(E[4],(5,0),(45,0),w=3)
        edge(E[6],(7,-1),(44,-1))
        edge(E[2],(10,1),(44,1))
        for s in [-1,1]:
            shape(E[2],(30,0),(36,5*s),(43,6*s),(40,1*s))
            shape(E[4],(33,0),(38,4*s),(43,6*s),(39,1*s))
            edge(E[5],(34,1*s),(39,3*s))
            shape(E[3],(25,0),(29,3*s),(33,4*s),(31,1*s))
            edge(E[6],(27,1*s),(32,3*s))
        shape(G[2],(13,-2),(21,-2),(21,2),(13,2))
        for u in [15,18,20]:
            edge(G[5],(u,-2),(u-1,2))
        edge(G[3],(13,2),(20,2))
        shape(E[0],(0,0),(19,-10),(14,0),(19,10))
        shape(E[2],(0,0),(18,-9),(13,0),(18,9))
        shape(E[4],(0,0),(18,-9),(12,0))
        shape(E[3],(0,0),(12,0),(17,8))
        edge(E[6],(1,0),(17,-8),w=2 if k==1 else 1)
        shape(E[5],(0,0),(12,-2),(14,0),(12,1))
        edge(WHITE,(1,0),(13,0))
        edge(E[4],(1,0),(17,8))
    for u,v,w in [(8,17,8),(17,23,15),(27,36,14),(37,33,8)]:
        line(E[2],(u,v),(u+w//2,v-w))
        line(E[4],(u,v),(u+w//4,v-w//2))
    arrow(2,26,.60)
    arrow(29,44,.60)
    arrow(12,44,1)
    glint(4,10,3,E[5])
    glint(40,33,3,E[5])
    pt(2,36,E[4])
    pt(25,8,G[4])
    glint(17,34,3,WHITE)
    pt(23,42,E[4])
    pt(44,26,G[4])


def knightess():
    # Valka's shield has a crimson lacquer field with a raised sun boss,
    # a ridged gilt rim and two short, upswept metal wings.
    for side in [-1,1]:
        def f(u,v):
            return (24+u if side==1 else 23-u, v)
        def shape(c,*points):
            poly(c,*(f(*q) for q in points))
        def edge(c,*points,w=1):
            line(c,*(f(*q) for q in points),w=w)
        for j in range(3):
            x=22-j
            y=6+j*7
            shape(G[1],(11,y+4),(x,y),(x-1,y+6),(11,y+12))
            shape(G[4],(11,y+5),(x,y),(x-2,y+5),(11,y+10))
            edge(G[6],(11,y+4),(x,y))
            edge(G[3],(12,y+9),(x-3,y+6),(x,y+2))
        shape(G[0],(0,2),(7,7),(16,8),(16,24),(13,34),(0,45))
        shape(G[3],(0,2),(7,7),(15,8),(15,24),(12,33),(0,43))
        shape(G[5 if side==-1 else 4],(0,2),(7,7),(15,8),(14,11),(5,9),(0,7))
        edge(G[5],(15,9),(15,21),(14,25),(11,32),(0,42))
        shape(G[1],(0,6),(5,9),(13,10),(13,24),(10,32),(0,40))
        shape(R[1],(0,8),(6,11),(12,11),(12,23),(9,31),(0,38))
        shape(R[2 if side<0 else 3],(0,8),(8,12),(10,18),(8,29),(0,36))
        edge(R[4],(11,13),(11,23),(8,30),(1,36))
        edge(G[6],(2,4),(7,7),(14,8))
        edge(G[4],(4,37),(5,35),(10,31))
        for x,y in [(14,14),(13,25),(8,34)]:
            pt(*f(x,y),G[6])
    for j in range(8):
        a=j*tau/8
        def turn(u,v):
            return (round(23.5+u*cos(a)-v*sin(a)),round(22+u*sin(a)+v*cos(a)))
        r=13 if j%2==0 else 14
        poly(G[3],turn(4,-3),turn(r,0),turn(5,3))
        poly(G[5],turn(5,-2),turn(r,0),turn(4,0))
    disk(24,22,7,G[1])
    disk(24,22,6,G[5])
    disk(24,22,5,G[2])
    disk(23,21,4,G[4])
    line(G[5],(21,23),(20,21),(22,18),(25,18))
    glint(22,20,3,G[6])
    gem(24,6,2,4,G[2])
    gem(24,5,1,3,G[6])
    glint(8,10,3,CREAM)
    glint(39,33,3,G[5])
    glint(6,34,2,G[5])


def kitsune():
    # The face of a fox in a curling pink flame. Open gaps by the ear tips
    # separate the spirit mask from the dancing fire behind it.
    poly(V[2],(23,45),(14,43),(7,37),(2,28),(4,18),(9,25),(11,18),
         (10,9),(17,13),(16,7),(22,1),(28,5),(24,9),(31,14),(35,7),
         (38,13),(36,21),(45,17),(43,26),(45,31),(39,39),(30,44))
    poly(F[2],(23,44),(13,41),(6,34),(3,26),(8,30),(12,17),(13,11),
         (17,14),(18,6),(22,1),(26,4),(22,8),(29,13),(33,12),(35,8),
         (34,19),(36,25),(44,20),(41,27),(44,30),(39,37),(31,42))
    poly(F[3],(23,43),(15,40),(7,33),(5,28),(10,33),(15,21),(22,14),
         (19,9),(22,3),(23,9),(29,13),(32,19),(36,28),(42,25),(40,30),
         (43,32),(38,37),(31,41))
    poly(F[5],(19,14),(17,8),(21,3),(20,9),(23,12),(24,18))
    poly(F[4],(22,43),(11,38),(7,34),(14,36),(17,33),(24,32),(30,37),
         (38,34),(34,38),(30,40))
    line(F[6],(14,38),(20,41),(28,41),(34,38))
    for side in [-1,1]:
        def f(u,v):
            return (24+u if side==1 else 23-u, v)
        def shape(c,*points):
            poly(c,*(f(*q) for q in points))
        def edge(c,*points,w=1):
            line(c,*(f(*q) for q in points),w=w)
        # Behind the pale cheek tufts sits the dark neck ruff.
        shape(F[0],(0,39),(7,35),(12,34),(17,27),(12,21),
              (16,15),(17,5),(11,8),(5,15),(0,14))
        shape(F[3],(8,20),(14,14),(16,6),(11,9),(5,16))
        shape(F[5],(3,16),(10,10),(15,7),(10,13),(12,17),(8,18))
        shape(CREAM,(3,17),(10,10),(15,7),(11,12),(11,15),(8,19))
        shape(F[2],(7,19),(11,12),(14,10),(13,15),(9,20))
        shape(F[4],(0,37),(7,34),(13,31),(16,27),(11,24),(10,20),
              (6,16),(0,14))
        shape(F[6],(0,36),(6,32),(12,30),(14,28),(9,25),(10,21),(5,17),(0,15))
        shape(CREAM,(0,35),(7,29),(4,25),(9,21),(5,17),(0,16))
        # Scarlet temple marks and narrow, gold irises.
        shape(F[3],(4,22),(9,17),(7,22))
        shape(F[1],(2,28),(4,24),(11,21),(8,26),(5,28))
        edge(F[0],(3,26),(5,24),(10,22))
        edge(G[4],(4,27),(6,25),(8,24))
        pt(*f(6,25),G[6])
        edge(F[3],(8,28),(13,26),w=2)
        edge(F[3],(6,31),(11,29))
        edge(F[5],(10,33),(15,30),(18,26))
        edge(F[6],(15,6),(17,4))
    gem(23,19,3,5,F[3])
    gem(24,19,3,5,F[3])
    rect(23,17,2,4,G[4])
    rect(23,17,2,2,G[6])
    rect(22,31,4,2,F[0])
    rect(23,33,2,1,F[1])
    # Windblown tongues of light reach out beyond both cheeks.
    poly(F[3],(11,35),(5,33),(1,28),(2,21),(6,18),(4,23),(7,26),(6,30))
    poly(F[5],(4,30),(2,26),(3,22),(5,26))
    poly(F[3],(36,36),(41,32),(42,28),(40,25),(44,19),(43,24),(46,28),(43,33))
    poly(F[5],(42,32),(44,28),(42,25),(45,27),(45,30))
    pt(4,25,WHITE)
    pt(44,28,WHITE)
    glint(4,14,3,F[5])
    glint(43,9,2,F[5])
    glint(38,41,2,F[4])
    pt(3,36,F[4])
    pt(33,4,F[4])


def tempest():
    # Palm-side view of a raised fist. The folded thumb overlaps the
    # proximal fingers. Cyan plates and a brass cuff echo Raik's gauntlets.
    poly(B[2],(2,33),(5,20),(1,14),(10,16),(10,4),(19,7),(27,1),(29,8),
         (42,5),(39,17),(46,15),(42,23),(44,33),(35,31),(39,42),(29,39),
         (21,45),(15,37),(5,39),(10,27))
    poly(B[3],(4,28),(7,19),(2,15),(12,17),(10,6),(20,9),(26,3),
         (28,10),(40,7),(36,20),(44,17),(41,23),(43,29),(35,28),
         (35,37),(30,35),(25,38),(14,32),(7,37),(11,24))
    poly(B[1],(10,18),(13,20),(13,10),(19,14),(34,12),(36,19),
         (41,20),(38,25),(31,32),(16,35),(11,27),(8,25))
    # Palm and wrist.
    poly(INK,(10,15),(15,12),(30,12),(38,15),(38,26),(32,35),
         (32,42),(16,44),(15,35),(9,28),(7,20))
    poly(B[1],(11,18),(14,13),(35,14),(36,25),(30,33),
         (30,39),(18,40),(17,34),(10,26))
    poly(B[3],(12,22),(19,24),(21,30),(25,29),(30,26),(34,24),
         (31,30),(26,34),(18,34),(14,30))
    poly(B[2],(22,25),(35,18),(35,23),(28,28),(27,24),(18,29))
    line(B[4],(32,29),(30,32),(24,34),(19,33))
    # Four curled fingers step down toward the little finger.
    for i,(x,y,w,h) in enumerate([(10,10,7,8),(17,7,7,10),(24,8,7,11),(31,11,6,10)]):
        poly(INK,(x-1,y+2),(x+1,y-1),(x+w-2,y-1),(x+w,y+1),
             (x+w,y+h),(x+w-3,y+h+3),(x+1,y+h+3),(x-1,y+h))
        poly(B[2],(x,y+1),(x+1,y),(x+w-2,y),(x+w-1,y+2),
             (x+w-1,y+h),(x+w-3,y+h+2),(x,y+h+1))
        rect(x,y+1,w-1,h-1,B[3])
        rect(x,y+2,w-2,h-4,B[4])
        rect(x+1,y,w-2,2,B[5])
        rect(x,y+2,2,h-3,B[5])
        rect(x+1,y+1,2,3,WHITE)
        line(B[1],(x,y+h-3),(x+w-2,y+h-3))
        line(INK,(x+w-1,y+1),(x+w-1,y+h))
        line(B[4],(x+1,y+h-2),(x+w-3,y+h-2))
        line(B[1],(x+1,y+h+1),(x+w-3,y+h+1))
    # Thumb plate, curving into the base of the palm.
    poly(INK,(8,19),(12,15),(22,15),(27,19),(27,22),(23,25),
         (19,25),(18,29),(14,32),(10,28),(8,24))
    poly(B[3],(9,20),(13,16),(21,16),(25,19),(25,22),(22,23),
         (17,23),(16,28),(14,30),(10,26),(9,24))
    poly(B[4],(9,20),(13,16),(20,16),(23,19),(15,20),(14,26),(11,24))
    poly(B[5],(9,20),(13,16),(19,16),(15,18),(11,23))
    line(WHITE,(10,20),(14,16),(19,16),w=2)
    line(B[1],(18,17),(19,22),(23,23))
    line(B[4],(20,18),(23,19),(24,21))
    line(B[2],(11,26),(14,28),(17,23))
    line(B[4],(18,30),(21,26),(24,26))
    line(B[5],(19,32),(24,30),(29,32))
    # Heavy metal cuff with inset gem.
    poly(INK,(14,33),(32,31),(35,40),(15,45))
    poly(G[2],(15,34),(31,32),(34,40),(16,44))
    poly(G[4],(15,34),(31,32),(32,37),(16,40))
    line(G[6],(15,34),(30,32))
    line(G[5],(17,42),(32,39))
    line(G[1],(16,38),(32,35))
    gem(24,37,5,5,G[0])
    gem(24,37,4,4,G[5])
    gem(24,37,3,3,B[2])
    gem(24,36,2,2,B[4])
    pt(24,35,WHITE)
    # Two broken arcs of lightning frame the silhouette.
    for points in [
        [(3,13),(6,24),(2,24),(11,37),(6,27),(10,27),(4,18),(8,19)],
        [(45,6),(36,22),(41,21),(34,33),(45,18),(41,18)],
    ]:
        line(B[1],*points,w=3)
        poly(B[4],*points)
        line(WHITE,*points[:4],w=2)
    glint(42,33,3,B[5])
    glint(5,8,3,B[5])
    pt(38,41,B[5])
    pt(11,42,B[4])


def render(draw):
    global pen
    canvas=Image.new('RGBA',(48,48))
    pen=ImageDraw.Draw(canvas)
    draw()
    stroke=Image.new('RGBA',canvas.size,INK)
    stroke.putalpha(canvas.getchannel('A').filter(ImageFilter.MaxFilter(3)))
    return Image.alpha_composite(stroke,canvas)


if __name__=='__main__':
    ROOT.mkdir(parents=True,exist_ok=True)
    for paint in (hero,ranger,knightess,kitsune,tempest):
        render(paint).save(ROOT/(paint.__name__+'.png'))
