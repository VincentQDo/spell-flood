"""Regenerate projectile targets from the same joints as the game art.

Run with Python 3.10+ and Pillow after changing either live boss rig.
The checked-in data means ordinary builds and clients never need Python.
"""
import base64
import json
import sys
from itertools import groupby
from pathlib import Path

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'art' / 'motion'
sys.dont_write_bytecode = True
sys.path.insert(0, str(ART / 'sources'))
from guardians import COUNT, N, DEFEAT, render, projectile_body


def pack(mask):
    # Four bounds, then the number of endpoints and [left, right) runs per row.
    # Preserve transparent holes, including the gap between arm and body.
    bits = bytearray(mask.getbbox() or (N//2,) * 4)
    for y in range(bits[1], bits[3]):
        start = 0
        endpoints = bytearray()
        for alpha, group in groupby(mask.crop((0, y, N, y+1)).tobytes()):
            end = start + len(list(group))
            if alpha >= 128:
                endpoints.extend([start, end])
            start = end
        bits.append(len(endpoints))
        bits.extend(endpoints)
    return base64.b64encode(bits).decode('ascii')


def build():
    masks = {}
    for key, meta in json.loads((ART / 'bosses.json').read_text()).items():
        style = int(key.split('/')[-1][1:3]) - 1
        clip = int(key.removesuffix('-' + next(iter(meta['segments'])))[-2:])
        if style not in (0, 3) or clip == DEFEAT:
            continue
        assert meta['n'] == COUNT and meta['w'] == meta['h'] == N
        source = Image.open(ART / (key + '.png')).convert('RGBA')
        frames = masks[key] = []
        for i in range(COUNT):
            u = i / (COUNT if meta['loop'] else COUNT - 1)
            frame = source.crop((N*i, 0, N*(i+1), N))
            assert frame.tobytes() == render(style, clip, u).tobytes(), (key, i, 'outdated art')
            mask = projectile_body(style, clip, u).getchannel('A')
            assert not ImageChops.subtract(mask, frame.getchannel('A')).getbbox(), (key, i)
            frames.append(pack(mask))
    assert len(masks) == 14
    (ROOT / 'src' / 'bossMasks.json').write_text(json.dumps(masks, indent=2) + '\n')


if __name__ == '__main__':
    build()
