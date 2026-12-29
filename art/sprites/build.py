"""Generate Phaser sheets and a 2x contact sheet with Python 3 and Pillow.

Each right-facing sprite uses a square native frame. Columns 0–3 are idle
poses, and columns 4–7 repeat while moving. Wingbeats are continuous.
"""
from pathlib import Path

from PIL import Image

from brute import brute
from casters import archer, mage
from hero import hero
from king import king
from knight import knight
from swarm import bat, wisp

OUT = Path(__file__).resolve().parents[2] / 'public/sprites'
CHARACTERS = [hero, wisp, bat, brute, archer, mage, knight, king]


def sheet(painter):
    frames = [painter(i) for i in range(8)]
    w = frames[0].width
    image = Image.new('RGBA', (w * 8, w))
    for i, frame in enumerate(frames):
        if frame.size != (w, w) or not frame.getbbox():
            raise ValueError(f'Invalid {painter.__name__} frame {i}')
        image.paste(frame, (i * w, 0))
    image.save(OUT / (painter.__name__ + '.png'))
    return image


def proof(images, scale=2):
    w = max(p.width for p in images)
    h = sum(p.height for p in images)
    page = Image.new('RGBA', (w, h), '#384563')
    y = 0
    for im in images:
        page.alpha_composite(im, (0, y))
        y += im.height
    page.resize((w * scale, h * scale), Image.Resampling.NEAREST).save(
        Path(__file__).parent / 'proof.png'
    )


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    proof([sheet(fn) for fn in CHARACTERS])
