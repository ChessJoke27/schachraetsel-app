"""Wandelt Rang-Bilder (512px PNG + GIF) in kleine WebP-Dateien für die App um.

Aufruf:  python3 scripts/convert-ranks.py <ordner-mit-png-und-gif> public/ranks
Erzeugt  <name>.webp (192px, Standbild) und <name>-anim.webp (256px, animiert).
"""
import os
import sys
from concurrent.futures import ProcessPoolExecutor

from PIL import Image, ImageSequence


def convert(args):
    p, out = args
    name, ext = os.path.splitext(os.path.basename(p))
    if ext == '.png':
        img = Image.open(p).convert('RGBA').resize((192, 192), Image.LANCZOS)
        img.save(os.path.join(out, name + '.webp'), 'WEBP', quality=82, method=6)
    elif ext == '.gif':
        im = Image.open(p)
        frames = [f.convert('RGBA').resize((256, 256), Image.LANCZOS) for f in ImageSequence.Iterator(im)]
        frames[0].save(os.path.join(out, name + '-anim.webp'), 'WEBP', save_all=True, append_images=frames[1:],
                       duration=im.info.get('duration', 50), loop=0, quality=55, method=4, minimize_size=True)


if __name__ == '__main__':
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    jobs = [(os.path.join(src, f), out) for f in sorted(os.listdir(src)) if f.endswith(('.png', '.gif'))]
    with ProcessPoolExecutor() as pool:
        list(pool.map(convert, jobs))
