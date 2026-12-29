"""Export the atlas animations as individual PNGs. Requires Python 3.10+ and Pillow.

    python3 sources/export_frames.py [--output /path/to/frames.zip]

The output defaults to Spell-Flood-Loose-Frames.zip beside this art pack.
After writing the archive, decode each PNG and compare it to its source cell.
"""
from argparse import ArgumentParser
from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED, ZIP_STORED

from PIL import Image

PACK = Path(__file__).resolve().parents[1]
ROOT = 'Spell-Flood-Loose-Frames'
DEFAULT = PACK.parent / (ROOT + '.zip')
EXCLUDED = {'sheet', 'plate', 'reference', 'concept', 'scene', 'board', 'mockup'}


def clips():
    """Discover grids from the strip metadata and derive any missing cell dimensions."""
    for catalog in sorted((PACK / 'atlas').glob('*/catalog.json')):
        group = catalog.parent.name
        for row in json.loads(catalog.read_text(encoding='utf-8')):
            count = row.get('frames', 0)
            if count <= 1 or row['kind'] in EXCLUDED:
                continue
            path = Path(row['file'])
            if path.is_absolute() or '..' in path.parts or path.suffix.lower() != '.png':
                raise ValueError(f"Unexpected file in {catalog}: {path}")
            if set(path.parts[:-1]) & {'sheets', 'plates', 'concepts', 'boards'}:
                continue
            source = catalog.parent / path
            columns = row.get('columns', count)
            rows = row.get('rows', (count + columns - 1) // columns)
            with Image.open(source) as image:
                w = row.get('frameWidth', image.width // columns)
                h = row.get('frameHeight', image.height // rows)
                if (image.mode != 'RGBA' or count > columns * rows
                        or image.size != (w * columns, h * rows)):
                    raise ValueError(f"Check grid or RGBA data in {source}")
            directory = Path(group) / path.with_suffix('')
            name = '-'.join([path.parent.name, path.stem]) if group == 'heroes' else path.stem
            files = [(directory / f'{name}-{index:03}.png').as_posix() for index in range(count)]
            clip = {**row, 'group': group, 'source': source.relative_to(PACK).as_posix(),
                    'columns': columns, 'rows': rows, 'frameWidth': w, 'frameHeight': h,
                    'files': files}
            del clip['file']
            yield clip


def cells(clip):
    w, h = clip['frameWidth'], clip['frameHeight']
    with Image.open(PACK / clip['source']) as strip:
        for index, filename in enumerate(clip['files']):
            row, col = divmod(index, clip['columns'])
            yield filename, strip.crop((col*w, row*h, (col+1)*w, (row+1)*h))


def index_clips():
    tracks = list(clips())
    if not tracks:
        raise ValueError('No animated strips found in atlas/*/catalog.json')
    totals = {}
    paths = set()
    for clip in tracks:
        stats = totals.setdefault(clip['group'], {'clips': 0, 'frames': 0})
        stats['clips'] += 1
        stats['frames'] += clip['frames']
        for name in clip['files']:
            if name.casefold() in paths:
                raise ValueError('Conflicting filenames in ZIP: ' + name)
            paths.add(name.casefold())
    return {'format': 'Spell Flood individual frames v1', 'firstFrame': 0,
            'order': 'row-major', 'pixelFormat': 'RGBA8', 'clipCount': len(tracks),
            'frameCount': len(paths), 'groups': totals, 'clips': tracks}


def write_zip(path, manifest):
    readme = f"""Spell Flood | Individual animation frames

{manifest['frameCount']:,} PNGs in {manifest['clipCount']:,} clips
"""
    for group, stats in manifest['groups'].items():
        readme += f"  {group:<15} {stats['clips']:>4} clips  {stats['frames']:>6} frames\n"
    readme += """
Open manifest.json for the animation list. Each clip has an ordered files array
relative to this folder. Numbering starts at 000. Each PNG preserves the entire
cell, including transparent pixels and whitespace, at its original resolution.
Use the same origin on every frame of the clip. Nearest-neighbor sampling keeps
pixel edges crisp.

The source path points to the corresponding strip in the separate art pack.
Columns and rows describe that strip. Frame sizes are in pixels. Timing, pivot
and anchor fields follow each source catalog where provided. Effects use
normalized anchors. Hero pivots and world anchors are pixel coordinates.
Missing fps or loop fields leave playback speed or repetition to the game.
"""
    with ZipFile(path, 'w') as archive:
        def add(name, data, method=ZIP_DEFLATED):
            # ZipInfo gives files a fixed timestamp for reproducible exports.
            archive.writestr(ZipInfo(f'{ROOT}/{name}'), data, compress_type=method)
        add('README.txt', readme)
        add('manifest.json', json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
        for clip in manifest['clips']:
            for filename, frame in cells(clip):
                buffer = BytesIO()
                frame.save(buffer, 'PNG')
                add(filename, buffer.getvalue(), ZIP_STORED)


def verify(path, manifest):
    with ZipFile(path) as archive:
        if (len(archive.namelist()) != manifest['frameCount'] + 2
                or json.loads(archive.read(ROOT + '/manifest.json')) != manifest
                or not archive.read(ROOT + '/README.txt')):
            raise ValueError('Archive index mismatch')
        for clip in manifest['clips']:
            for filename, original in cells(clip):
                data = archive.read(f'{ROOT}/{filename}')
                with Image.open(BytesIO(data)) as image:
                    if (image.mode != 'RGBA' or image.size != original.size
                            or image.tobytes() != original.tobytes()):
                        raise ValueError('Changed pixels in ' + filename)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=DEFAULT)
    target = parser.parse_args().output.resolve()
    manifest = index_clips()
    print(json.dumps(manifest['groups'], indent=2), flush=True)
    target.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=target.parent) as staging:
        path = Path(staging) / 'pending.zip'
        write_zip(path, manifest)
        verify(path, manifest)
        path.replace(target)
    print(f"Verified all {manifest['frameCount']:,} frames in {manifest['clipCount']:,} clips.")
    print(target)


if __name__ == '__main__':
    main()
