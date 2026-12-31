"""Turns the rendered pictures into small WebP files for the website.
Run: python web.py <folder with the renders> <the website's folder>"""
import pathlib
import shutil
import sys

from PIL import Image

renders, site = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
for folder in ('products', 'scene'):
    (site / 'public' / folder).mkdir(parents=True, exist_ok=True)

for path in sorted(renders.glob('*-[123].png')):
    picture = Image.open(path).convert('RGBA')
    for width in (360, 900):
        picture.resize((width, width), Image.LANCZOS).save(
            site / 'public/products' / f'{path.stem}-{width}.webp', quality=84, method=4)

for path in sorted(renders.glob('desk-*-*.png')):
    _, shape, time = path.stem.split('-')
    picture = Image.open(path).convert('RGB')
    for width in {'wide': (1200, 2040), 'tall': (700, 1100)}[shape]:
        picture.resize((width, round(picture.height * width / picture.width)), Image.LANCZOS).save(
            site / 'public/scene' / f'{shape}-{time}-{width}.webp', quality=82, method=4)

shutil.copy(renders / 'spots.json', site / 'src/lib/spots.json')
