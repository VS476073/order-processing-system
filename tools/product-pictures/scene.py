"""Renders the front page picture: one desk, by day and at night, wide for desktops and tall for phones.
Run: python scene.py <output folder> <scale> <samples>. It also writes where each product is, for the buttons."""
import json
import math
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

import kit
import products

TOP = .746
# product: x, y, turn, and the height of the button above the desk
PLACES = {
    'monitor': (.40, .16, 0, .30), 'speakers': (.40, .16, 0, .15), 'keyboard': (.36, -.20, 0, .02), 'mouse': (.64, -.20, 180, .03),
    'plant': (1.10, .16, 20, .25), 'mug': (.86, -.19, -35, .06), 'lamp': (-.40, .10, 0, .40), 'laptop-stand': (-.80, .04, 24, .16),
    'headphones': (-.23, -.17, -34, .10), 'webcam': (.02, -.02, 14, .06),
}
SHOTS = {
    'wide': dict(size=(2400, 1200), at=(.13, -2.75, 1.36), target=(.13, 0, 1.09), lens=43.5),
    'tall': dict(size=(1100, 1300), at=(.14, -2.75, 1.36), target=(.14, 0, 1.40), lens=57),
}


def build(night):
    kit.reset()
    products.desk(width=3.4)
    for name, (x, y, turn, _) in PLACES.items():
        options = {'lamp': dict(on=night), 'laptop-stand': dict(with_laptop=True), 'speakers': dict(gap=.96)}.get(name, {})
        products.ALL[name](**options)
        root = [o for o in bpy.data.objects if o.name.startswith('group') and o.parent is None][-1]
        root.location, root.rotation_euler = (x, y, TOP), (0, 0, math.radians(turn))

    wall = kit.material('wall', '#7ea3c9', rough=.92, grain=1.2, grain_size=130)
    kit.box((9, .1, 5), wall, (0, .52, -.5), round=0)
    kit.floor(6, False, kit.material('floor', '#8d9aa8', rough=.8))
    kit.box((9, .02, .12), kit.material('skirting', '#e9ebee', rough=.5), (0, .46, 0))

    if night:
        kit.world('#2b4380', .5)
        kit.area((-3, -2.2, 3), (.2, .2, .8), 2.4, 26, '#8fb0ff')
        kit.area((2.6, -2.2, 2.6), (.8, .2, .8), 2, 16, '#8fb0ff')
        kit.area((-.293, .12, TOP + .36), (-.20, .10, TOP), .10, 9, '#ffbf7a')
        kit.area((-.293, .20, TOP + .40), (-.36, .6, TOP + .30), .22, 1.6, '#ffbf7a')
        for name in ('wallpaper',):
            kit._materials[name].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = .8
    else:
        kit.world('#dfeafc', .75)
        kit.area((1.2, -3.2, 3.2), (.1, .2, .8), 3, 60, '#f2f6ff')
        sun = bpy.data.lights.new('sun', 'SUN')
        sun.energy, sun.angle, sun.color = 5.2, math.radians(.7), kit.rgb('#ffe6c4')[:3]
        lamp = bpy.data.objects.new('sun', sun)
        bpy.context.collection.objects.link(lamp)
        direction = Vector((1.15, 1.35, -.92))
        lamp.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
        _window(direction)


def _window(direction):
    """A wall with a window behind the camera. The sun shines through it and draws the panes on the wall."""
    dark = kit.material('outside', '#000000')
    centre = Vector((-.30, .47, 1.42)) - direction * 1.6
    frame = kit.group(centre)
    frame.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    parts = [(0, 2.6, 6, 3.6), (0, -2.6, 6, 3.6), (-2.75, 0, 4.0, 6), (2.75, 0, 4.0, 6), (0, 0, .055, 6), (-.0, .25, 6, .05), (0, -.32, 6, .05)]
    for x, y, width, height in parts:
        blocker = kit.box((width, height, .02), dark, (x, y, 0), round=0, parent=frame)
        blocker.visible_camera = blocker.visible_diffuse = blocker.visible_glossy = False


if __name__ == '__main__':
    folder, scale, samples = sys.argv[1], float(sys.argv[2]), int(sys.argv[3])
    spots = {}
    for night in (False, True):
        build(night)
        for shot, view in SHOTS.items():
            camera = kit.camera(view['at'], view['target'], view['lens'])
            width, height = (int(v * scale) for v in view['size'])
            kit.render(f'{folder}/desk-{shot}-{"night" if night else "day"}.png', width, height, samples, transparent=False, exposure=.0)
            spots[shot] = {}
            for name, (x, y, _, z) in PLACES.items():
                if name == 'speakers':
                    x += -.48 if shot == 'tall' else .48
                point = world_to_camera_view(bpy.context.scene, camera, Vector((x, y - .03, TOP + z)))
                spots[shot][name] = [round(point.x * 100, 1), round((1 - point.y) * 100, 1)]
            print('done', shot, night, flush=True)
    with open(f'{folder}/spots.json', 'w') as file:
        json.dump(spots, file, indent=2)
