# Component source adapted from Spell Flood 2.3.0 · art/sprites/paint.py
"""Small pixel painting helpers used by the character sheets."""
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ink = '#110d24'
gilt = ['#692944','#a5493c','#dd762e','#ffb539','#ffe676','#fffacf']
amethyst = ['#211036','#351a64','#572a98','#8342cc','#af6bec','#df9cff','#ffdeff']
aqua = ['#1a3276','#1165a0','#159ebe','#26ebe2','#9ffffe','#f3ffff']
cherry = ['#621031','#a51c3d','#e52f36','#ff642a','#ffaf4a','#ffe689']
leather = ['#371632','#66283b','#954136','#c86536','#efa348']
base = {
    '#':ink, '@':'#09091b', '.':None, ' ':None,
    **dict(zip('0123456', amethyst)), **dict(zip('abcdef', gilt)),
    **dict(zip('ABCDEF', aqua)), **dict(zip('uvwxyz', cherry)),
    **dict(zip('ghijk', leather)),
}

def stamp(target, x, y, pattern, pal=base):
    """Draw a layer at the given integral offset in local coordinates."""
    for j, row in enumerate(pattern.strip('\n').split('\n')):
        for i, symbol in enumerate(row):
            color = pal[symbol]
            if color:
                target.point((x+i,y+j), color)

def surface(w, h=None):
    im = Image.new('RGBA', (w,h or w))
    return im,ImageDraw.Draw(im)

def outline(im, color=ink):
    mask = im.getchannel('A').filter(ImageFilter.MaxFilter(3))
    im.paste(color,(0,0,*im.size), mask=ImageChops.subtract(mask,im.getchannel('A')))
    return im
