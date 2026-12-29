"""Contact sheet lettering and layout shared with the Spell Flood effects collection."""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
OUT=Path(__file__).resolve().parents[2] / 'atlas' / 'icons'
def mix(c,d,t):return tuple(round(a+(b-a)*min(1,max(0,t))) for a,b in zip(c[:3],d[:3]))
navy=(10,13,31)
paper=(255,243,216)
gold=(255,207,105)
aqua=(113,244,222)
lilac=(199,170,255)
muted=(167,183,215)
border=(47,54,86)

FONTS={}
def glyph(size):
    if size not in FONTS:FONTS[size]=ImageFont.load_default(size=size)
    return FONTS[size]
def width(text,size):
    return round(glyph(size).getlength(text))

# Chunky capitals keep the board titles legible on a small thumbnail.
LETTERS={
'A':'0e1111111f1111','B':'1e11111e11111e','C':'0f10101010100f','D':'1e11111111111e',
'E':'1f10101e10101f','F':'1f10101e101010','G':'0f10101711110f','H':'1111111f111111',
'I':'1f04040404041f','J':'1f02020202120c','K':'11121418141211','L':'1010101010101f',
'M':'111b1515111111','N':'11191915131311','O':'0e11111111110e','P':'1e11111e101010',
'Q':'0e11111115120d','R':'1e11111e141211','S':'0f10100e01011e','T':'1f040404040404',
'U':'1111111111110e','V':'11111111110a04','W':'1111111515150a','X':'11110a040a1111',
'Y':'11110a04040404','Z':'1f01020408101f','/':'01010204081010','-':'0000001f000000',
'0':'0e11131519110e','1':'040c040404040e','2':'0e11010204081f','3':'1e01010e01011e',
'4':'02060a121f0202','5':'1f10101e01011e','6':'0e10101e11110e','7':'1f010204080808',
'8':'0e11110e11110e','9':'0e11110f01010e','+':'0004041f040400','.':'00000000000404',
}

class Board:
    top=202
    foot=81
    margin=52
    def __init__(self,w,h,title,index,blurb,metric,accent=aqua):
        h0=h+self.top+self.foot
        self.w=w;self.h=h0;self.accent=accent
        self.im=Image.new('RGB',(w,h0),navy)
        self.d=ImageDraw.Draw(self.im)
        for j in range(self.top):
            self.d.line((0,j,w-1,j),mix((23,27,55),navy,j/self.top))
        self.d.rectangle((0,0,w,6),accent)
        x=self.margin;z=w-x
        self.pixel(x,36,'SPELL FLOOD',3,accent)
        self.pixel(x+221,36,'/',3,muted)
        self.pixel(x+260,36,'ICON COLLECTION',3,muted)
        self.pixel(z-len(index)*18,36,index,3,gold)
        self.pixel(x,82,title,8,paper)
        self.txt(x,154,blurb,27,muted)
        self.txt(z,154,metric,24,accent,'rt',1)
        self.d.line((x,h0-59,z,h0-59),border,2)
        self.txt(x,h0-42,'SPELL FLOOD     /     2.4 ART STUDIES',21,muted,'lt',1)
        self.txt(z,h0-42,'ORIGINAL 2D ART      +      STRAIGHT-ALPHA PNG',21,accent,'rt')
    def pixel(self,x,y,label,n,col):
        x=round(x);y=round(y)
        for ch in label.upper():
            if ch in LETTERS:
                for row,mask in enumerate(bytes.fromhex(LETTERS[ch])):
                    for k in range(5):
                        if mask & (1<<(4-k)):
                            a=x+k*n;b=y+row*n
                            self.d.rectangle((a,b,a+n-1,b+n-1),fill=col)
            x+=6*n
    def txt(self,x,y,s,n=25,col=paper,anchor='lt',bold=0):
        # Aileron is bundled in Pillow. Font-independent pixel titles stay sharp.
        self.d.text((x,y),s,font=glyph(n),fill=col,anchor=anchor,stroke_width=bold,stroke_fill=col)
    def wrap(self,x,y,s,w,n=24,col=muted):
        line=''
        for word in s.split():
            trial=(line+' '+word).strip()
            if width(trial,n)<=w:line=trial
            else:
                self.txt(x,y,line,n,col)
                y+=n+8
                line=word
        self.txt(x,y,line,n,col)
        return y
    def card(self,x,y,w,h,accent,hot=False):
        fill=(20,24,48) if not hot else mix((18,22,45),accent,.078)
        edge=mix(border,accent,.45) if hot else border
        a=11
        self.d.polygon([(x,y+a),(x+a,y),(x+w,y),(x+w,y+h-a),(x+w-a,y+h),(x,y+h)],
                         fill=fill,outline=edge,width=2)
        self.d.line((x+5,y+25,x+5,y+13,x+13,y+5,x+25,y+5),accent,2)
    def image(self,img,cx,cy,zoom=2):
        if zoom!=1:img=img.resize((round(img.width*zoom),round(img.height*zoom)),Image.Resampling.NEAREST)
        self.im.paste(img,(round(cx-img.width/2),round(cy-img.height/2)),img)
    def save(self,slug_,title,note,tags):
        file=f'sheets/{slug_}.png'
        self.im.save(OUT/file)
        return dict(file=file,title=title,note=note,kind='sheet',tags=['Reference board']+tags,
                    width=self.w,height=self.h)
