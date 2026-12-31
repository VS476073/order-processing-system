"""Renders the pictures of one product on a transparent background, with a soft shadow.
Run: python studio.py <output folder> <width> <samples> [product ...]"""
import math
import sys

import bpy
import numpy as np

import kit
import products

# turn: how far the product is turned. aim: the point the camera looks at. size: the width that fills the picture.
VIEWS = {
    'keyboard': [dict(turn=-24, up=38, aim=.012, size=.40), dict(turn=0, up=78, aim=.01, size=.38), dict(turn=38, up=20, aim=.02, size=.17, side=(.10, .02), blur=5)],
    'mouse': [dict(turn=35, up=30, aim=.017, size=.155), dict(turn=0, up=80, aim=.015, size=.15), dict(turn=115, up=14, aim=.018, size=.15)],
    'monitor': [dict(turn=-22, up=8, aim=.235, size=.72), dict(turn=0, up=3, aim=.235, size=.72), dict(turn=152, up=14, aim=.235, size=.72)],
    'webcam': [dict(turn=-24, up=10, aim=.045, size=.150), dict(turn=0, up=4, aim=.045, size=.145), dict(turn=40, up=16, aim=.066, size=.085, blur=6)],
    'headphones': [dict(turn=-38, up=12, aim=.098, size=.265), dict(turn=0, up=5, aim=.098, size=.26), dict(turn=-78, up=14, aim=.095, size=.255)],
    'speakers': [dict(turn=-24, up=10, aim=.11, size=.50), dict(turn=0, up=4, aim=.112, size=.47), dict(turn=-32, up=12, aim=.10, size=.22, side=(-.1125, 0), blur=8)],
    'chair': [dict(turn=-32, up=10, aim=.53, size=1.28), dict(turn=148, up=12, aim=.53, size=1.28), dict(turn=-90, up=5, aim=.53, size=1.28)],
    'desk': [dict(turn=-24, up=13, aim=.36, size=1.72), dict(turn=0, up=5, aim=.36, size=1.62), dict(turn=-30, up=26, aim=.70, size=.50, side=(.44, -.28), blur=4)],
    'lamp': [dict(turn=-14, up=8, aim=.24, size=.60), dict(turn=30, up=12, aim=.24, size=.60), dict(turn=-24, up=-6, aim=.42, size=.28, side=(.10, 0))],
    'laptop-stand': [dict(turn=-32, up=20, aim=.075, size=.38), dict(turn=-32, up=16, aim=.15, size=.50, option=dict(with_laptop=True)), dict(turn=-88, up=5, aim=.085, size=.36)],
    'plant': [dict(turn=20, up=10, aim=.225, size=.52), dict(turn=110, up=6, aim=.225, size=.52), dict(turn=20, up=36, aim=.17, size=.25, blur=5)],
    'mug': [dict(turn=-28, up=20, aim=.046, size=.175), dict(turn=-28, up=52, aim=.046, size=.175), dict(turn=0, up=3, aim=.046, size=.165)],
}


def shoot(name, index, path, width, samples):
    view = VIEWS[name][index]
    kit.reset()
    item = products.ALL[name](**view.get('option', {}))
    item.rotation_euler[2] = math.radians(view['turn'])
    size, aim = view['size'], view['aim']
    kit.floor(size * 12)

    # Everything scales with the product, so a mug and a desk get the same light.
    kit.world('#dfe6ee', .55)
    power = size * size
    kit.area((-1.5 * size, -1.1 * size, aim + 1.9 * size), (0, 0, aim), 1.5 * size, 62 * power, '#fff6ea')
    kit.area((1.9 * size, -.7 * size, aim + 1.0 * size), (0, 0, aim), 1.2 * size, 20 * power, '#e6efff')
    kit.area((.5 * size, 1.9 * size, aim + 1.5 * size), (0, 0, aim), 1.1 * size, 38 * power)

    sx, sy = view.get('side', (0, 0))
    t = math.radians(view['turn'])
    target = (sx * math.cos(t) - sy * math.sin(t), sx * math.sin(t) + sy * math.cos(t), aim)
    distance, up = size * 85 / 36, math.radians(view['up'])
    at = (target[0], target[1] - distance * math.cos(up), aim + distance * math.sin(up))
    kit.camera(at, target, 85, view.get('blur'))
    kit.render(path, width, width, samples)
    if 'blur' not in view:
        fade_edges(path)


def fade_edges(path):
    """The shadow must end before the edge of the picture, or it would show as a hard line on the page."""
    image = bpy.data.images.load(path)
    width, height = image.size
    pixels = np.empty(width * height * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    pixels = pixels.reshape(height, width, 4)
    # Fades in a circle, from fully visible near the middle to nothing at the edge.
    distance = np.hypot(*np.meshgrid(np.linspace(-1, 1, height), np.linspace(-1, 1, width), indexing='ij'))
    mask = np.clip((1 - distance) / .5, 0, 1)
    mask = mask * mask * (3 - 2 * mask)
    # Only the shadow is dark and see-through. The product and its soft outline stay untouched.
    product = pixels[..., 3] >= .97
    for axis in (0, 1):
        product = product | np.roll(product, 2, axis) | np.roll(product, -2, axis)
    shadow = ~product & (pixels[..., :3].max(axis=2) < .25)
    pixels[..., 3] = np.where(shadow, pixels[..., 3] * mask, pixels[..., 3])
    image.pixels.foreach_set(pixels.ravel())
    image.save()


if __name__ == '__main__':
    folder, width, samples, *names = sys.argv[1:]
    for name in names or VIEWS:
        product, _, number = name.partition(':')
        for index in [int(number) - 1] if number else range(3):
            shoot(product, index, f'{folder}/{product}-{index + 1}.png', int(width), int(samples))
            print('done', product, index + 1, flush=True)
