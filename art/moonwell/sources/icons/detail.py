"""Hand-positioned gems, flames and engraved details in 32px glyph coordinates."""
from PIL import ImageDraw

def accents(sprite,row,p,t):
    key=row['id']
    d=ImageDraw.Draw(sprite)
    def line(c,*pts,w=1):
        d.line([(x+4,y+4) for x,y in pts],fill=c,width=w)
    def patch(c,*pts):
        d.polygon([(x+4,y+4) for x,y in pts],fill=c)
    def dot(c,x,y):
        d.point((x+4,y+4),c)
    def disc(c,x,y,r):
        d.ellipse((x+4-r,y+4-r,x+4+r,y+4+r),c)
    def lozenge(x,y,r,c):
        patch(c,(x-r,y),(x,y-r),(x+r,y),(x,y+r))
    def jewel(x,y,r):
        lozenge(x,y,r+1,p[1])
        lozenge(x,y,r,p[5])
        patch(p[3],(x-r,y),(x+r,y),(x,y+r))
        line(p[6],(x,y-r),(x+r,y))
        dot(p[6],x,y)
    def plus(x,y,r,c):
        line(c,(x-r,y),(x+r,y))
        line(c,(x,y-r),(x,y+r))
    def wink(x,y):
        dot(p[6],x,y)
        line(p[6],(x+2,y-2),(x+5,y-2),w=2)
        dot(p[6],x+1,y-1)
    if key=='fork':
        line(p[6],(15,4),(15,20))
        jewel(16,24,2)
    if key=='power':
        line('#e7f7ff',(12,16),(25,3))
        line('#ffc16a',(5,14),(17,26),w=2)
        line('#fff9ac',(5,14),(9,18))
        jewel(11,20,2)
    if key=='haste':
        for a in (4,18):
            line(p[5],(a,7),(a+8,15))
            line(p[2],(a+1,24),(a+9,16))
    if key=='velocity':
        disc(p[1],23,16,4)
        disc(p[5],23,16,3)
        dot(p[6],22,15)
        line(p[6],(8,15),(16,15))
    if key=='magnify':
        line('#ffd47c',(20,22),(28,30),w=2)
        line(p[6],(11,7),(11,15))
        line(p[6],(7,11),(15,11))
    if key=='crit':
        lozenge(16,16,7,p[2])
        lozenge(16,16,5,'#ffcc77')
        lozenge(16,16,3,p[6])
    if key=='precision':
        disc(p[1],16,16,4)
        plus(16,16,4,p[5])
        disc(p[6],16,16,1)
    if key=='vitality':
        wink(3,10)
        patch(p[2],(23,18),(29,13),(28,16),(16,28),(16,24))
        for dx in (-1,0,1):
            plus(16+dx,15,6,p[6])
            plus(16,15+dx,6,p[6])
    if key=='agility':
        line(p[2],(7,25),(19,13),(11,19))
        line(p[6],(6,24),(21,10),(28,6))
        line(p[2],(16,15),(17,9))
        line(p[3],(12,21),(22,17))
    if key=='quickstep':
        jewel(15,16,2)
        for x,y in [(15,5),(25,16),(6,16),(15,25)]:plus(x,y,1,p[5])
    if key=='recall':
        line(p[6],(4,14),(13,6),(21,6))
        line(p[3],(20,25),(25,22),(26,19))
    if key=='pierce':
        line(p[6],(7,23),(25,5))
        for k in (6,10):
            line(p[1],(k,21),(k+2,23))
    if key in ('blast','inferno'):
        # White-hot tongues break free of the orange shell.
        tip=(0,1,2,1,0,-1,-2,-1)[t]
        for flip in (-1,1):
            q=lambda a,b:(16+flip*a,b)
            patch('#ffac29',q(8,25),q(11,15),q(9,18),q(6,10+tip),q(6,18),q(4,21))
            patch('#ffef80',q(8,23),q(9,18),q(7,19),q(6,16+tip),q(6,21))
        if key=='inferno':
            patch('#ffad2b',(8,26),(14,21),(16,13+tip),(19,21),(23,22),(22,26),(16,29))
            patch('#fff7a6',(12,26),(16,19+tip),(19,25),(17,28))
    if key=='chain':
        line(p[5],(20,4),(11,14),(20,14),(13,24))
        line(p[6],(17,8),(11,14),(17,14))
    if key=='ricochet':jewel(15,16,4)
    if key=='homing':jewel(4,6,2)
    if key=='frost':
        jewel(15,15,4)
        plus(15,15,6,p[6])
    if key=='ember':
        disc('#ffce52',10,20,5)
        disc('#fff3ae',10,20,3)
        line('#ffefa7',(11,17),(17,11))
        line('#ffcf50',(15,19),(20,14))
    if key=='toxin':
        line('#f6d569',(11,7),(20,7),w=2)
        line('#edffbb',(10,16),(12,13),(12,10))
        for x,y,r in ((8,24,2),(14,20,1),(18,26,2),(23,22,2)):
            disc(p[2],x,y,r)
            dot(p[6],x-1,y-1)
    if key=='orbit':jewel(15,15,5)
    if key=='knockback':
        line('#eb8b43',(10,24),(26,24),w=2)
        line('#ffe090',(11,25),(24,25))
        jewel(17,25,2)
    if key=='mirror':jewel(15,15,3)
    if key=='echo':
        disc(p[3],7,15,2)
        disc(p[3],11,21,1)
        dot(p[5],7,16)
        plus(24,6,3,p[6])
    if key=='singularity':
        line(p[5],(7,9),(10,7),(19,7))
        dot(p[6],18,17)
    if key=='corpse':
        for x in (11,21):
            disc('#321532',x,15,4)
            disc('#f66439',x,16,2)
            dot('#fffe7e',x,15)
        patch(p[1],(15,19),(17,19),(16,17))
        line(p[3],(13,5),(17,8),(15,10))
    if key=='absolute':
        line(p[6],(14,8),(14,16))
        line(p[5],(16,3),(16,14),(17,10))
    if key=='overcharge':
        line('#fffde2',(9,18),(18,18),(12,24))
        plus(25,24,2,p[6])
    if key=='vampirism':
        patch('#a92246',(21,25),(25,18),(24,24),(19,28),(14,28))
        line('#ffa8a2',(9,15),(14,7),w=2)
        line('#ffe4bb',(13,8),(14,6))
        dot('#fffbd0',8,16)
        patch('#fff3d0',(14,26),(15,19),(18,24))
    if key=='phantom':
        for x in (9,21):
            disc('#1b1644',x,13,3)
            line('#1b1644',(x,10),(x,16),w=4)
            dot(p[6],x-1,11)
        line(p[2],(13,18),(17,18))
        line(p[3],(6,22),(12,25),(15,23),(19,26),(24,22))
    if key=='celestial':
        lozenge(15,15,5,'#ffc84a')
        lozenge(15,15,3,p[6])
        plus(15,15,9,p[6])
    if key=='reaction':
        for x,y in ((9,4),(24,20),(5,23)):
            lozenge(x,y,3,'#ffbf49')
            plus(x,y,2,p[6])
    if key=='horizon':
        line(p[6],(3,16),(12,16),(16,18),(24,18),(29,16))
        disc('#582187',16,14,6)
        disc('#0f0b28',16,14,5)
        line(p[5],(9,15),(13,17),(20,17),(25,16))
