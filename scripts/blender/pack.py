"""Pack rendered frames into game sheets: one row per direction, one column per frame.

Usage: /usr/bin/python3 scripts/blender/pack.py <brute-frames>
Writes 1x and @2x PNGs under public/assets/sprites/enemies/.
"""
import sys, pathlib
from PIL import Image

OUT = pathlib.Path('public/assets/sprites/enemies')
FADE = {7: .66, 8: .33}  # the corpse dissolves over its last held frames


def sheet(name, rows, fade=None):
    for px, cell in ((1, 96), (2, 192)):
        im = Image.new('RGBA', (len(rows[0]) * cell, len(rows) * cell))
        for r, row in enumerate(rows):
            for c, f in enumerate(row):
                fr = Image.open(f).convert('RGBA')
                box = fr.getchannel('A').point(lambda a: 255 * (a > 16)).getbbox()
                if min(box[0], box[1]) < 1 or max(box[2], box[3]) > fr.width - 1: sys.exit(f'{f}: art touches the cell edge {box}')
                fr = fr.resize((cell, cell), Image.LANCZOS)
                if fade and c in fade: fr.putalpha(fr.getchannel('A').point(lambda a, k=fade[c]: round(a * k)))
                im.paste(fr, (c * cell, r * cell))
        p = OUT / f"{name}{'@2x' if px == 2 else ''}.png"; im.save(p, optimize=True)
        print(p, im.size, f'{p.stat().st_size / 1024:.0f} KB')


brute = pathlib.Path(sys.argv[1])
for st, n in (('move', 10), ('attack', 9), ('death', 9)):
    sheet(f'brute3d_{st}', [[brute / f'{st}_{v}_{i:02d}.png' for i in range(n)] for v in ('side', 'down', 'up')], FADE if st == 'death' else None)
