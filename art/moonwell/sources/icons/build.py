"""Draw Spell Flood's 34 upgrade badges and 15 weapons at two sizes."""
import colorsys
from math import cos, sin, tau, hypot
import re
import json
from PIL import Image, ImageDraw
from pathlib import Path
from armory import weapon
from detail import accents
from layout import OUT, Board, mix, navy, paper, muted, aqua, gold, lilac, width

entries=json.loads(Path(__file__).with_name('symbols.json').read_text())
ink=(9,7,30)
white=(255,255,245)
def rgb(s):return tuple(bytes.fromhex(s.lstrip('#')))
def ramp(s):return [rgb(k) for k in s.split()]
metals={
    'normal':ramp('162840 22516a 387f93 63bdba 8bf7db c2ffec f4fffb'),
    'rare':ramp('291950 513088 7a42bc 9465ea c3a6ff e3ccff fff5ff'),
    'unique':ramp('501e39 9b3e28 dd6c26 fe9e32 ffd26c fff49e fffbde'),
    'weapon':ramp('232041 403877 5d63a0 8b95d0 b7cffa def7ff ffffff')
}
hero_color={k:rgb(c) for k,c in zip(('Orin','Briar','Valka','Yuzu','Raik'),
            ('c59aff','78e897','ffba42','ff95c5','75e6ff'))}
def hsv(h,s,v):
    return tuple(round(c*255) for c in colorsys.hsv_to_rgb(h%1,s,v))

def material(base):
    h,s,v=colorsys.rgb_to_hsv(*(x/255 for x in base))
    # Shift cool highlights toward blue-green and warm shadows toward red.
    delta=-.053 if h<.22 or h>.84 else .066
    return [mix(ink,hsv(h+delta,.80,.42),.68),hsv(h+delta,.89,.53),
            hsv(h+.48*delta,.8,.84),hsv(h,min(.86,s+.21),.98),base,
            mix(base,white,.62),white]

def point(x,y):return (round(x),round(y))

def pixels(path):
    """Exact even-odd rasterization for axis-aligned paths in the game's 16px grid."""
    x=y=0
    edges=[]
    for command,n,ytext in re.findall(r'([MmVvHhZz])(-?\d+)?(?:\s+(-?\d+))?',path):
        y0=y
        if command=='M':
            x=start_x=int(n)
            y=start_y=int(ytext)
        elif command in 'Hh':x=int(n)+(x if command=='h' else 0)
        elif command in 'Vv':
            y=int(n)+(y if command=='v' else 0)
            edges.append((x,min(y0,y),max(y0,y)))
        elif command in 'Zz':
            if x==start_x:edges.append((x,min(y,start_y),max(y,start_y)))
            x,y=start_x,start_y
        else:raise ValueError(command)
    return {(x,y) for y in range(32) for x in range(32)
            if sum(1 for j,a,b in edges if j*2>x and a*2<=y<b*2)%2}

def gem(d,x,y,n,p,h=None):
    h=h or n
    d.polygon([(x,y-h-1),(x+n+1,y),(x,y+h+1),(x-n-1,y)],ink)
    d.polygon([(x,y-h),(x+n,y),(x,y+h),(x-n,y)],p[1])
    d.polygon([(x,y-h),(x+n,y),(x-n,y)],p[3])
    d.polygon([(x,y-h),(x,y),(x-n,y)],p[5])
    d.line([(x-n,y),(x,y+h)],p[2])
    d.point((x,y-1),p[6])

def shine(d,x,y,n,p):
    if n<1:return
    n=round(n)
    d.line((x-n,y,x+n,y),p[3])
    d.line((x,y-n-1,x,y+n+1),p[3])
    if n>=4:
        d.rectangle((x-1,y-1,x+1,y+1),p[5])
        d.line((x-n+1,y,x+n-1,y),p[5])
        d.line((x,y-n,x,y+n),p[5])
    d.point((x,y),white)
    if n>=3:d.line((x,y-1,x,y+1),white)

def draw_token(row,i,p,mesh):
    """Faceted fill for glyphs, with a specular band sweeping across the design."""
    out=Image.new('RGBA',(40,40))
    d=ImageDraw.Draw(out)
    if row['tier']=='weapon':
        for y in range(32):
            for x in range(32):
                col=mesh.getpixel((x,y))
                if not col[3]:continue
                k=abs((x+.6*y)-(i-1)*9)
                if k<5 and max(col[:3])>66:
                    col=mix(col,white,.70*(1-k/5))
                d.point((x+4,y+4),col)
        return out

    for x,y in mesh:
        d.rectangle((x+3,y+3,x+5,y+7),ink)
    for x,y in mesh:
        if (x,y+2) not in mesh:d.point((x+4,y+6),p[1])
        if (x,y+1) not in mesh:d.point((x+4,y+5),p[2])
    for x,y in mesh:
        k=4 if x+y<29 else 3
        if (x//8+2*(y//8))%3==1 and x+y>22:k=3
        if 8<=x+y*.78<11:k=5
        if (x+1,y) not in mesh:k=2
        if (x,y+1) not in mesh:k=2
        if (x-1,y) not in mesh:k=5
        if (x,y-1) not in mesh:k=6 if x+y<35 else 5
        if (x-1,y-1) not in mesh and (x+1,y-1) not in mesh:k=6
        diag=abs((x+.6*y)-(i-1)*9)
        col=mix(p[k],white,.85*max(0,1-diag/6))
        d.point((x+4,y+4),col)
    accents(out,row,p,i)
    return out

def octagon(r,t):
    a=32-r;b=32+r
    return [(a+t,a),(b-t,a),(b,a+t),(b,b-t),(b-t,b),(a+t,b),(a,b-t),(a,a+t)]

def draw_rim(d,row,p,i):
    tier=row['tier']
    m=metals[tier]
    cuts={'normal':5,'rare':10,'unique':7,'weapon':12}[tier]
    intensity=[0,.08,.20,.48,.60,.30,.12,.035][i]
    for r,j in [(26,-1),(25,1),(24,3),(23,2),(22,0),(21,-1)]:
        corners=octagon(r,cuts)
        d.polygon(corners,ink if j<0 else m[j])
        if j<0:continue
        for k,(a,b) in enumerate(zip(corners,corners[1:]+corners[:1])):
            h=min(6,max(0,j+[2,1,0,0,-1,0,1,2][k]))
            d.line([a,b],mix(m[h],white,intensity))
    # Deep enamel with a radiating center tinted by the item's gem.
    center=mix(m[1],p[2],.42)
    for radius in range(20,0,-1):
        fill=mix(ink,center,.14+(.70+intensity*.3)*(1-radius/21)**1.2)
        d.ellipse((32-radius,32-radius,32+radius,32+radius),fill)
    for k in range(16):
        angle=tau*(k/16+.02)
        fill=mix(m[2],ink,.73)
        d.line([point(32+18*cos(angle),32+18*sin(angle)),
                point(32+20*cos(angle),32+20*sin(angle))],fill)
    if tier=='normal':
        for sx in (-1,1):
            for sy in (-1,1):
                gem(d,32+sx*22,32+sy*22,2,m)
        for k in (-1,1):
            d.line((26,32+k*24,38,32+k*24),m[5])
            d.line((29,32+k*23,35,32+k*23),m[4])
    if tier=='rare':
        for sx in (-1,1):
            for sy in (-1,1):
                def q(x,y):return (32+sx*x,32+sy*y)
                d.polygon([q(13,24),q(22,22),q(24,13),q(17,17)],m[1],outline=ink)
                d.line([q(14,23),q(21,21),q(23,14)],m[4])
                gem(d,*q(19,19),3,m)
        for sy in (-1,1):
            gem(d,32,32+sy*24,5,m)
            gem(d,32+sy*24,32,3,m,5)
    if tier=='unique':
        for side in (-1,1):
            for sign in (-1,1):
                def q(x,y):return (32+side*x,32+sign*y)
                # Swept feathers and angular guards around a black enamel socket.
                for j in (2,1,0):
                    x=25-j*2;y=24-j*5
                    d.polygon([q(x-7,y-3),q(x+1,y+2),q(x,y-3),q(x-5,y-7)],m[1],ink)
                    d.line([q(x-6,y-3),q(x,y+1),q(x-1,y-3)],m[4])
                    d.line([q(x-5,y-3),q(x-1,y)],m[6])
                gem(d,*q(20,20),3,m)
                d.line([q(1,22),q(10,22),q(15,25)],m[3])
            gem(d,32+side*25,32,3,m,6)
        # Three-pointed crown at the top, a single inset stone at the foot.
        d.polygon([(21,3),(27,7),(32,1),(37,7),(43,3),(40,11),(24,11)],m[2],ink)
        d.line([(22,4),(27,8),(32,2),(37,8),(42,4)],m[5])
        d.line((24,10,40,10),m[4])
        gem(d,32,7,3,p,4)
        gem(d,32,56,6,m,4)
        gem(d,32,56,3,p,3)
    if tier=='weapon':
        accent=material(hero_color[row['hero']])
        for x,y in ((7,32),(57,32),(32,7),(32,57)):
            gem(d,x,y,4,accent)
        for sx in [-1,1]:
            for sy in [-1,1]:
                def q(x,y):return (32+sx*x,32+sy*y)
                d.line([q(18,21),q(23,16)],accent[5],2)
                d.line([q(15,21),q(21,15)],accent[3])

def draw(row,i,badge,mesh):
    p=material(rgb(row['color']))
    frame=Image.new('RGBA',(64,64))
    d=ImageDraw.Draw(frame)
    if badge:draw_rim(d,row,p,i)
    # Separate movement of the inset and the sparkles keeps the menu hit area stable.
    height=[0,0,1,2,2,1,0,0][i]
    frame.alpha_composite(draw_token(row,i,p,mesh),(12,12-height))
    radius=25 if badge else 18
    for j in range(7):
        k=(i+j*3)%8
        if k==0 or i==0:continue
        a=j*tau/7-.5
        r=radius-2+3*k/7
        x,y=point(32+r*cos(a),32+r*sin(a)-k*.42)
        if r<20 and not (15<x<49 and 15<y<49):d.point((x,y),p[3 if k<4 else 5])
        if badge:d.point((x,y),p[3 if k<4 else 5])
    for j,(x,y) in enumerate(((18,20),(47,15),(45,46))):
        k=[0,1,2,4,5,3,1,0][(i+2-j*2)%8]
        if i==0:continue
        if badge:
            x+=-5 if x<32 else 5
            y+=-3 if y<32 else 3
        else:k=min(k,4)
        shine(d,x,y,k,p)
    if not badge:
        # The compact glyph export occupies the inner 48 pixels of the design.
        return frame.crop((8,8,56,56))
    return frame

def color(row):
    return hero_color[row['hero']] if row['tier']=='weapon' else metals[row['tier']][4]

def max_rank(row):
    return f"Rank cap   {row['rank']}" if row['rank']>1 else 'Once per run'

def mod_board(tokens):
    w=298;h=292
    b=Board(w*6+96,h*6,'Modifier seals','01 / 08','All 34 upgrades, grouped by tier and labeled with their rank limits.',
            'MENU    /    64 PX',aqua)
    for j,row in enumerate(entries[:34]):
        q=j if j<10 else j+2
        x=52+(q%6)*w;y=b.top+(q//6)*h
        p=color(row)
        b.card(x,y,w-9,h-10,p)
        b.pixel(x+14,y+16,f'{j+1:02}',2,p)
        cx=x+w/2-5
        b.image(tokens[row['id']][0],cx,y+102,3)
        b.txt(cx,y+202,row['name'],26,paper,'mt',1)
        b.txt(cx,y+246,row['tier'].upper()+'    /    '+max_rank(row),20,p,'mt')
    x=52+w*4;y=b.top+h
    b.card(x,y,w*2-9,h-10,aqua)
    b.pixel(x+38,y+39,'SEAL KEY',4,paper)
    for k,(tier,text) in enumerate((('normal','Cut corners in sea glass'),('rare','Four amethyst points'),('unique','A golden crown with wings'))):
        p=metals[tier][4]
        b.pixel(x+39,y+104+53*k,tier,3,p)
        b.txt(x+190,y+102+53*k,text,24,muted)
    return b.save('00-modifier-seals','Modifier seals / All 34','Tier and rank limits for every campaign upgrade.',['Modifiers','Menu'])

def weapon_board(tokens):
    w,h=640,268
    b=Board(w*3+96,h*5,'Weapon selection','02 / 08',
            'Three choices for each hero. The four inset stones identify the owner.',
            '15 WEAPONS    /    64 PX',lilac)
    for j,row in enumerate(entries[34:]):
        x=52+(j%3)*w;y=b.top+j//3*h
        p=color(row)
        b.card(x,y,w-10,h-11,p)
        b.image(tokens[row['id']][0],x+119,y+128,3)
        b.pixel(x+235,y+35,row['hero'],3,p)
        b.txt(x+235,y+87,row['name'],34,paper,'lt',1)
        h2=b.wrap(x+235,y+143,row['description'],368,23)
        assert h2+24 <y+h-12,(row['id'],h2-y)
    return b.save('01-armory','Weapon selection / All 15','Each hero owns three weapons with different attack patterns.',['Weapons','Menu'])

def hud_board(compact):
    w=264;h=222
    b=Board(w*7+96,h*7,'Compact glyphs','03 / 08','The same silhouettes fit the build panel, hotbar and rank notifications.',
            '49 SYMBOLS    /    48 PX',gold)
    for j,row in enumerate(entries):
        x=52+j%7*w;y=b.top+j//7*h
        p=color(row)
        b.card(x,y,w-10,h-10,p)
        b.pixel(x+17,y+17,'W' if row['tier']=='weapon' else row['tier'][0],2,p)
        b.image(compact[row['id']][0],x+w/2-5,y+87,3)
        b.txt(x+w/2-5,y+164,row['name'],23,paper,'mt',1)
    return b.save('02-compact-glyphs','Compact glyphs / All 49','Transparent symbols for narrow panels and the combat HUD.',['Modifiers','Weapons','HUD'])

def animation_board(group,index,tokens):
    rows=[r for r in entries if r['tier']==group]
    title=group.title()+' selections'
    accent=color(rows[0]) if group!='weapon' else lilac
    w=214;h=201
    b=Board(8*w+595,len(rows)*h+73,title,f'{index:02} / 08',
            'Hold the first frame for idle. Play the full strip once when the player chooses the item.',
            '16 FPS    /    500 MS',accent)
    b.pixel(72,b.top+17,'ITEM',3,accent)
    for col,label in enumerate(('Idle','Tap','Lift','Shine','Peak','Sweep','Settle','Rest')):
        b.txt(541+w/2+col*w,b.top+15,f'{col+1:02}   {label}',25,paper,'mt')
    for j,row in enumerate(rows):
        y=b.top+73+j*h
        p=color(row)
        b.card(52,y,486,h-10,p)
        label=row['hero'] if group=='weapon' else max_rank(row)
        b.txt(80,y+21,label,23,p,'lt',1)
        b.txt(80,y+60,row['name'],31,paper,'lt',1)
        bottom=b.wrap(80,y+110,row['description'],435,21)
        assert bottom+23<=y+h-10,(row['name'],bottom-y)
        for col,frame in enumerate(tokens[row['id']]):
            x=548+col*w
            b.card(x,y,w-10,h-10,p,col==4)
            b.image(frame,x+w/2-5,y+h/2-5,3)
    return b.save(f'{index-1:02}-{group}-selections',title,
                  'Eight frames of lift, reflection and settling for each menu item.',['Sequence',group.title(),'Menu'])

def motion_board(tokens,compact):
    w=214;h=213
    b=Board(8*w+514,8*h+69,'Selection motion','08 / 08',
            'Menu frames and compact glyphs share the same timing.',
            '8 FRAMES    /    16 FPS',aqua)
    for col in range(8):
        b.txt(466+w/2+col*w,b.top+15,f'{col*62.5:g} ms',24,paper,'mt')
    for j,key in enumerate(('vitality','ember','horizon','lantern')):
        row=next(item for item in entries if item['id']==key)
        p=color(row)
        for k,batch in enumerate((tokens,compact)):
            y=b.top+69+(j*2+k)*h
            b.card(52,y,400,h-10,p,k==0)
            b.pixel(78,y+32,'HUD' if k else 'MENU',4,p)
            b.txt(78,y+90,row['name'],33,paper,'lt',1)
            b.txt(78,y+146,'48 px' if k else '64 px',27,muted)
            for col,frame in enumerate(batch[key]):
                x=465+col*w
                b.card(x,y,w-10,h-10,p,col==4)
                b.image(frame,x+w/2-5,y+h/2-5,3)
    return b.save('07-selection-motion','Selection motion',
                  'Paired menu and HUD animations show the half-second selection cue.',
                  ['Sequence','Menu','HUD'])

def save_strip(row,badge,tiles):
    key=row['id']
    arm=row['tier']=='weapon'
    group='weapons' if arm else 'modifiers'
    layer='menu' if badge else 'hud'
    file=f'{layer}/{group}/{key}.png'
    n=tiles[0].width
    strip=Image.new('RGBA',(8*n,n))
    for i,tile in enumerate(tiles):
        strip.paste(tile,(i*n,0))
    (OUT/file).parent.mkdir(parents=True,exist_ok=True)
    strip.save(OUT/file)
    layer_title='Menu' if badge else 'HUD'
    extra=dict(weaponId=key,actor=row['hero']) if arm else dict(modifierId=key,rarity=row['tier'],maxRank=row['rank'])
    return dict(file=file,id='icon-'+layer+'-'+key,title=row['name']+' / '+layer_title,
                kind='sprite',note=row['description'],tags=['Icon',layer_title,group.title(),row['hero'] if arm else row['tier'].title()],
                frames=8,columns=8,rows=1,fps=16,frameWidth=n,frameHeight=n,loop=False,durationMs=500,
                previewFrame=0,peakFrame=4,anchor=[.5,.5],blend='normal',**extra)

def check(catalog):
    paths=[r['file'] for r in catalog]
    assert len(paths)==len(set(paths))==106
    for r in catalog:
        with Image.open(OUT/r['file']) as im:
            im.load()
            if r['kind']=='sheet':
                assert im.size==(r['width'],r['height'])
                continue
            n=r['frameWidth']
            assert im.mode=='RGBA' and im.size==(n*r['frames'],n)
            unique=set()
            for i in range(8):
                cell=im.crop((i*n,0,(i+1)*n,n))
                unique.add(cell.tobytes())
                x,y,u,v=cell.getchannel('A').getbbox()
                assert x>0 and y>0 and u<n and v<n,(r['file'],i,(x,y,u,v))
            assert len(unique)==8,(r['file'],len(unique))
    print('Verified 8 boards and 784 nonempty frames with transparent margins.')

def publish():
    (OUT/'sheets').mkdir(parents=True,exist_ok=True)
    tokens={};compact={};strips=[]
    for badge,batch in ((True,tokens),(False,compact)):
        for row in entries:
            mesh=weapon(row['id']) if row['tier']=='weapon' else pixels(row['path'])
            batch[row['id']]=[draw(row,i,badge,mesh) for i in range(8)]
            strips.append(save_strip(row,badge,batch[row['id']]))
    boards=[mod_board(tokens),weapon_board(tokens),hud_board(compact)]
    boards.extend(animation_board(group,index,tokens) for index,group in enumerate(metals,4))
    boards.append(motion_board(tokens,compact))
    catalog=boards+strips
    check(catalog)
    (OUT/'catalog.json').write_text(json.dumps(catalog,indent=2,ensure_ascii=False)+'\n')

if __name__=='__main__':publish()
