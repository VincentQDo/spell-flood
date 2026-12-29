"""Paint the launcher badge from the same pixel patterns as Orin."""
from pathlib import Path
from paint import stamp, surface, outline
from hero import HAT, FACE, SCARF, COAT
from PIL import Image

def badge(maskable):
    size = 42 if maskable else 34
    mid = size // 2
    bg, draw = surface(size)
    draw.rectangle((0, 0, size, size), fill='#11103c')
    for radius, color in [(19, '#211550'), (16, '#3b2076'), (14, '#6736b0'), (12, '#9352db'), (10, '#fb8b52'), (9, '#ffd16a')]:
        draw.ellipse((mid-radius, mid-radius, mid+radius-1, mid+radius-1), fill=color)
    for x,y in [(mid-13,mid-8),(mid+10,mid-9),(mid+13,mid+4),(mid-11,mid+7)]:
        draw.line((x-1,y,x+1,y),fill='#7cffff')
        draw.line((x,y-2,x,y+2),fill='#7cffff')
        draw.point((x,y),fill='#ffffff')
    mage, brush = surface(size)
    stamp(brush,mid-10,mid+6,COAT)
    stamp(brush,mid-9,mid+8,SCARF)
    stamp(brush,mid-9,mid+2,FACE)
    stamp(brush,mid-13,mid-12,HAT)
    bg.alpha_composite(outline(mage))
    return bg.convert('RGB')

folder = Path(__file__).resolve().parents[2] / 'public' / 'icons'
folder.mkdir(exist_ok=True)
for s in (180,192,512):
    badge(False).resize((s,s), Image.Resampling.NEAREST).save(folder / f'spell-{s}.png')
badge(True).resize((512,512), Image.Resampling.NEAREST).save(folder / 'maskable-512.png')
