"""The twelve products of the store. Each function builds one, standing on z = 0 and facing -Y."""
import math
import random

import numpy as np

from kit import (_object, bevel, box, cushion, disc, group, lathe, material, picture, place, slab, soften, text, tube, wood)

INK, RED = '#17191d', '#e0452b'


def black(): return material('black plastic', '#17181b', rough=.45, grain=.25)
def soft_black(): return material('soft black', '#1c1d21', rough=.62, grain=.3)
def white(): return material('white plastic', '#eceae5', rough=.42, grain=.15)
def silver(): return material('aluminium', '#c9ccd0', rough=.32, metal=1, grain=.18, grain_size=2200)
def dark_metal(): return material('dark metal', '#3a3d42', rough=.36, metal=1, grain=.15, grain_size=2200)
def steel(): return material('steel', '#d8dadd', rough=.16, metal=1)
def rubber(): return material('rubber', '#0c0d0e', rough=.8)
def lens(): return material('lens', '#05060a', rough=.03, coat=1)
def red(): return material('red', RED, rough=.4, grain=.15)
def oak(axis='X'): return wood('oak ' + axis, '#d9b184', '#a87646', axis=axis)
def walnut(axis='Z'): return wood('walnut ' + axis, '#8a5a38', '#4a2b18', scale=2.4, axis=axis)


def wallpaper(width=960, height=540):
    """Soft layered hills in the evening, for the screens."""
    x, y = np.meshgrid(np.linspace(0, 1, width), np.linspace(0, 1, height))
    mix = lambda a, b, t: np.array(a) * (1 - t[..., None]) + np.array(b) * t[..., None]
    out = mix((.16, .28, .55), (.99, .72, .52), np.clip(y * 1.5, 0, 1) ** 1.2)
    sun = np.hypot((x - .68) * 1.78, y - .40)
    out += np.clip(1 - sun / .5, 0, 1)[..., None] ** 2.4 * np.array((.5, .32, .12))
    out = np.where((sun < .085)[..., None], np.array((1, .93, .78)), out)
    layers = [((.86, .48, .42), (.93, .62, .50), .50, 3.1, .3), ((.62, .29, .38), (.80, .42, .42), .60, 4.0, 1.9),
              ((.34, .18, .36), (.56, .26, .38), .71, 5.0, .8), ((.11, .09, .23), (.28, .15, .32), .83, 3.4, 2.6)]
    for low, high, base, freq, phase in layers:
        ridge = base + .055 * np.sin(freq * x * 2.2 + phase) + .026 * np.sin(freq * x * 5.3 + phase * 2) + .008 * np.sin(freq * x * 13 + phase)
        t = np.clip((y - ridge) / .25, 0, 1)
        out = np.where((y > ridge)[..., None], mix(high, low, t), out)
    return np.clip(out, 0, 1)


# ------------------------------------------------------------------ computer

def keyboard():
    g = group()
    board = group((0, 0, .008), (4, 0, 0), g)
    slab(.326, .142, .017, .009, dark_metal(), round=.003, parent=board)
    box((.312, .117, .002), rubber(), (0, -.0065, .0162), parent=board, round=0)
    unit = .0190
    rows = [
        [('esc', 1)] + [(f'F{n}', 1) for n in range(1, 13)] + [('del', 1)],
        [(c, 1) for c in '` 1 2 3 4 5 6 7 8 9 0 - ='.split()] + [('back', 2)],
        [('tab', 1.5)] + [(c, 1) for c in 'QWERTYUIOP[]'] + [('\\', 1.5)],
        [('caps', 1.75)] + [(c, 1) for c in "ASDFGHJKL;'"] + [('enter', 2.25)],
        [('shift', 2.25)] + [(c, 1) for c in 'ZXCVBNM,./'] + [('shift', 1.75), ('up', 1)],
        [('ctrl', 1.25), ('opt', 1.25), ('cmd', 1.25), ('', 6.25), ('fn', 1), ('ctrl', 1), ('<', 1), ('v', 1), ('>', 1)],
    ]
    light = material('keycap light', '#e9e6df', rough=.55, grain=.3)
    blue = material('keycap blue', '#5d7ea6', rough=.55, grain=.3)
    ink, paper = material('legend dark', '#33363c', rough=.7), material('legend light', '#f4f2ee', rough=.7)
    for r, row in enumerate(rows):
        x = -7.5 * unit - .0095
        if r == 0:
            row = row[:1] + row[1:]
        for label, width in row:
            special = width != 1 and label != '' or label in ('fn', 'ctrl', 'up', '<', 'v', '>', 'del') or (r == 0 and label[1:] in '5678')
            cap = red() if label in ('esc', 'enter') else blue if special else light
            y = .0455 - r * unit
            tilt = (7, 5, 2, -1, -4, -6)[r]
            height = .0088 + (.0015, .001, .0003, 0, .0002, .0004)[r]
            key = box((width * unit - .0012, unit - .0012, height), cap, (x + width * unit / 2, y, .0172), (tilt, 0, 0), round=.0021, parent=board, taper=.80 if width < 2 else .9, segments=5)
            if width >= 2:
                key.scale = (1.03, 1, 1)
            if label:
                size = .0052 if len(label) == 1 else .0032
                text({'up': '^'}.get(label, label), size, ink if cap is light else paper, (-(width - 1) * unit * .25, .0008, height + .00006), parent=key)
            x += width * unit
    knob = disc(.0092, .013, steel(), (.1475, .0465, .017), round=.0012, parent=board)
    box((.0012, .006, .0004), rubber(), (0, .005, .0129), round=0, parent=knob)
    for side in (-1, 1):
        box((.02, .008, .006), rubber(), (side * .13, .05, 0), parent=g)
    return g


def mouse():
    g = group()
    n, m = 96, 40
    shell = material('mouse shell', '#e9e7e2', rough=.38, grain=.12)

    def surface(angle, t):
        """t goes from 0 at the rim to 1 at the top."""
        waist = 1 - .07 * math.exp(-((math.sin(angle) - .1) / .45) ** 2)
        c, s = math.cos(angle), math.sin(angle)
        px = math.copysign(abs(c) ** .82, c) * .0315 * waist
        py = math.copysign(abs(s) ** .86, s) * .0585
        r = math.cos(t * math.pi / 2) ** .62
        x, y = px * r, py * r + .006 * t * 0
        lift = .0365 * (1 - .32 * (max(0, -y - -.004) / .06) ** 1.4 - .55 * (max(0, -y) / .0585) ** 1.7 - .30 * (max(0, y - .012) / .0585) ** 2)
        return x, y, .003 + lift * math.sin(t * math.pi / 2) ** .8

    vertices, faces = [], []
    for j in range(m):
        for i in range(n):
            vertices.append(surface(2 * math.pi * i / n, j / m * .998))
    vertices.append(surface(0, 1))
    for j in range(m - 1):
        for i in range(n):
            k = (i + 1) % n
            faces.append((j * n + i, j * n + k, (j + 1) * n + k, (j + 1) * n + i))
    faces += [((m - 1) * n + i, (m - 1) * n + (i + 1) % n, m * n) for i in range(n)]
    _object('shell', vertices, faces, shell).parent = g
    base = [surface(2 * math.pi * i / 48, 0) for i in range(48)]
    base_obj = _object('base', [(x * .99, y * .99, .0008) for x, y, _ in base] + [(x * .995, y * .995, .0036) for x, y, _ in base],
                       [tuple(reversed(range(48)))] + [(i, (i + 1) % 48, 48 + (i + 1) % 48, 48 + i) for i in range(48)], soft_black())
    base_obj.parent = g

    def height_at(x, y):
        best = min(vertices, key=lambda v: (v[0] - x) ** 2 + (v[1] - y) ** 2)
        return best[2]

    dark = material('groove', '#26282c', rough=.6)
    ridge = [(0, y, height_at(0, y) - .00005) for y in np.linspace(-.0545, -.002, 22)]
    tube(ridge, .00055, dark, parent=g)
    across = [(x, -.002 + 6 * x * x, height_at(x, -.002 + 6 * x * x) - .00005) for x in np.linspace(-.0285, .0285, 24)]
    tube(across, .00045, dark, parent=g)
    slot_z = height_at(0, -.034)
    slab(.0082, .021, .003, .004, dark, (0, -.034, slot_z - .0020), (14, 0, 0), round=.001, parent=g)
    wheel = disc(.0095, .0052, red(), (-.0026, -.034, slot_z - .0062), (0, 90, 0), round=.0014, parent=g)
    lathe([(.0094, -.0003), (.0099, .0008), (.0099, .0018), (.0094, .0026), (.0099, .0034), (.0099, .0044), (.0094, .0055)], rubber(), parent=wheel)
    # Two thumb buttons that follow the side of the shell.
    for start, end in ((2.86, 3.08), (3.14, 3.36)):
        tube([surface(angle, .33) for angle in np.linspace(start, end, 10)], .0017, soft_black(), parent=g)
    return g


def monitor(raised=.115):
    g = group()
    slab(.23, .19, .007, .012, silver(), (0, .03, 0), round=.0016, parent=g)
    box((.052, .016, raised + .19), silver(), (0, .062, .006), (0, 0, 0), round=.005, parent=g)
    box((.09, .03, .09), silver(), (0, .045, raised + .12), round=.006, parent=g)
    head = group((0, .018, raised), (-3, 0, 0), g)
    # The panel is modelled lying down and then stood up.
    panel = group((0, 0, 0), (90, 0, 0), head)
    slab(.614, .366, .014, .008, soft_black(), (0, .183, -.012), round=.002, parent=panel)
    slab(.44, .24, .022, .03, soft_black(), (0, .19, -.032), round=.01, parent=panel)
    glass = _object('screen', [(-.3, .012, .0023), (.3, .012, .0023), (.3, .3575, .0023), (-.3, .3575, .0023)], [(0, 1, 2, 3)],
                    picture('wallpaper', wallpaper(), 1.0), smooth=False)
    layer = glass.data.uv_layers.new()
    for loop, uv in zip(layer.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop.uv = uv
    glass.parent = panel
    return g


def webcam():
    g = group()
    lathe([(1e-5, .004), (.030, .004), (.0325, .003), (.033, .0015), (.032, 0), (1e-5, 0)], dark_metal(), parent=g)
    tube([(0, .004, .003), (0, .006, .025), (0, .004, .04)], .0045, dark_metal(), parent=g)
    disc(.008, .008, soft_black(), (0, .004, .037), parent=g)
    head = group((0, 0, .066), (4, 0, 0), g)
    body = [(1e-5, -.052)] + [(.0215 * math.sin(a), -.0305 - .0215 * math.cos(a)) for a in np.linspace(.1, math.pi / 2, 14)]
    body += [(r, -z) for r, z in reversed(body)]
    lathe(body, black(), (0, .006, 0), (0, 90, 0), parent=head)
    ring = lathe([(1e-5, .0005), (.0135, .0005), (.0142, .004), (.0168, .005), (.0178, .0035), (.0178, -.012), (1e-5, -.012)], steel(), (0, -.0195, 0), (90, 0, 0), parent=head)
    disc(.0132, .001, rubber(), (0, 0, .001), parent=ring)
    lathe([(1e-5, .0046), (.004, .0043), (.0072, .0028), (.0086, .0012), (.0092, .001)], lens(), (0, 0, .0012), parent=ring)
    lathe([(.0086, .0012), (.0092, .0024), (.0098, .0012)], dark_metal(), (0, 0, .001), parent=ring)
    disc(.0013, .001, material('led', '#5df0a0', emit=4), (.034, -.0152, .0006), (90, 0, 0), parent=head)
    for i in range(5):
        disc(.0007, .001, rubber(), (-.037 + i * .0026, -.0151, 0), (90, 0, 0), parent=head, steps=16)
    return g


# --------------------------------------------------------------------- audio

def headphones():
    g = group((0, 0, .001))
    fabric = material('ear fabric', '#23252a', rough=.95, grain=1, grain_size=1600, sheen=.4)
    shell = material('headphone shell', '#d94a30', rough=.42, grain=.12)
    arc = [(.078 * math.cos(a), 0, .112 + .083 * math.sin(a)) for a in np.linspace(math.radians(-6), math.radians(186), 24)]
    tube(arc, .0095, shell, parent=g, flat=.34)
    pad = [(.0725 * math.cos(a), 0, .112 + .0765 * math.sin(a)) for a in np.linspace(math.radians(32), math.radians(148), 18)]
    tube(pad, .0125, fabric, parent=g, flat=.55)
    for side in (-1, 1):
        box((.0035, .012, .055), steel(), (side * .0795, 0, .062), (0, side * 3, 0), round=.0012, parent=g)
        cup = group((side * .0725, 0, .0445), (0, side * 90, 0), g)
        cup.rotation_euler[1] = math.radians(side * 84)
        body = lathe([(1e-5, .0225), (.020, .0222), (.0285, .0205), (.0335, .0165), (.0350, .011), (.0350, .001), (1e-5, .001)], shell, parent=cup)
        body.scale = (1.22, 1, 1)
        ring = lathe([(.0215, .02215), (.0225, .0228), (.0235, .0218)], steel(), parent=cup)
        ring.scale = (1.22, 1, 1)
        cushion_ring = lathe([(.0175 + .0088 + .0088 * math.cos(a), -.008 + .0095 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 25)], fabric, parent=cup)
        cushion_ring.scale = (1.24, 1.04, 1)
        inner = disc(.026, .002, rubber(), (0, 0, -.003), parent=cup)
        inner.scale = (1.2, 1, 1)
    return g


def _speaker(parent, x, knob):
    cabinet = group((x, 0, .004), parent=parent)
    box((.142, .17, .226), walnut(), round=.006, parent=cabinet)
    box((.126, .004, .210), soft_black(), (0, -.0855, .008), round=.0016, parent=cabinet)
    for radius, z in ((.049, .078), (.0215, .172)):
        cone = material('cone', '#25272b', rough=.7, grain=.4, grain_size=500)
        surround = material('surround', '#0e0f11', rough=.55)
        driver = group((0, -.0875, z), (90, 0, 0), cabinet)
        lathe([(radius * 1.06, 0), (radius * 1.06, .0035), (radius * 1.0, .0045), (radius * .96, .002)], dark_metal(), parent=driver)
        lathe([(radius * .97, .002)] + [(radius * (.90 + .07 * math.cos(a)), .002 + radius * .075 * math.sin(a)) for a in np.linspace(0, math.pi, 10)], surround, parent=driver)
        if radius > .03:
            lathe([(radius * .83, .002), (radius * .32, -.013)], cone, parent=driver)
            lathe([(1e-5, -.0055), (radius * .16, -.007), (radius * .28, -.0105), (radius * .33, -.014)], surround, parent=driver)
        else:
            lathe([(1e-5, .0065), (radius * .3, .006), (radius * .6, .004), (radius * .83, 0)], material('dome', '#c9ccd0', rough=.3, metal=1), parent=driver)
    if knob:
        disc(.0085, .010, steel(), (.044, -.0875, .024), (90, 0, 0), round=.001, parent=cabinet)
    for fx in (-.05, .05):
        for fy in (-.06, .06):
            disc(.008, .005, rubber(), (fx, fy, -.004), parent=cabinet, steps=24)


def speakers(gap=.225):
    g = group()
    _speaker(g, -gap / 2, True)
    _speaker(g, gap / 2, False)
    return g


# ----------------------------------------------------------------- furniture

def chair():
    g = group()
    frame, fabric = soft_black(), material('seat fabric', '#6f8fb5', rough=.95, grain=1, grain_size=700, sheen=.5)
    for i in range(5):
        angle = math.radians(90 + i * 72 + 18)
        c, s = math.cos(angle), math.sin(angle)
        tube([(.02 * c, .02 * s, .125), (.12 * c, .12 * s, .118), (.22 * c, .22 * s, .095), (.315 * c, .315 * s, .078)], .023, silver(), parent=g, flat=.7, radii=[1.25, 1.1, .9, .7])
        tube([(.31 * c, .31 * s, .08), (.31 * c, .31 * s, .052)], .007, frame, parent=g, smooth=False)
        turn = random.Random(i).uniform(0, 180)
        t = math.radians(turn)
        for off in (-.014, .014):
            disc(.029, .018, rubber(), (.31 * c + off * math.sin(t) - .009 * math.sin(t) * 0, .31 * s - off * math.cos(t), .029), (90, 0, turn), round=.005, parent=g).location.z = .029
    disc(.045, .05, frame, (0, 0, .095), round=.008, parent=g)
    disc(.026, .20, frame, (0, 0, .13), parent=g)
    disc(.015, .13, steel(), (0, 0, .30), parent=g)
    box((.20, .26, .045), frame, (0, .01, .405), round=.014, parent=g)
    tube([(.09, -.02, .425), (.20, -.03, .42), (.235, -.03, .415)], .006, frame, parent=g)
    cushion((.50, .49, .072), fabric, (0, -.02, .448), parent=g, crown=.18, curve=.05)
    cushion((.485, .475, .02), frame, (0, -.02, .441), parent=g, crown=0, curve=.05)
    # The spine and the mesh back.
    tube([(0, .12, .42), (0, .25, .43), (0, .325, .52), (0, .318, .68), (0, .30, .84)], .026, frame, parent=g, flat=.6)
    back = group((0, .285, .55), (-7, 0, 0), g)

    def back_point(u, v):
        width = .235 * (1 - .10 * v ** 2 - .09 * v) * (1 if abs(v) < .82 else math.sqrt(max(0, 1 - ((abs(v) - .82) / .18) ** 2 * .42)))
        x = u * width
        return x, -.050 * u * u - .035 * math.cos((v + .35) * 1.7) + .03, .27 + v * .27

    rim = []
    for v in np.linspace(-1, 1, 20): rim.append(back_point(1, v))
    for u in np.linspace(.9, -.9, 12): rim.append(back_point(u, 1))
    for v in np.linspace(1, -1, 20): rim.append(back_point(-1, v))
    for u in np.linspace(-.9, .9, 12): rim.append(back_point(u, -1))
    rim.append(rim[0])
    tube(rim, .0115, frame, parent=back)
    n = 40
    vertices = [back_point(2 * i / n - 1, 2 * j / n - 1) for j in range(n + 1) for i in range(n + 1)]
    faces = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)]
    mesh = _object('mesh', vertices, faces, mesh_fabric())
    mesh.parent = back
    bar = [back_point(u, -.35) for u in np.linspace(-.98, .98, 9)]
    tube([(x, y + .022, z) for x, y, z in bar], .017, frame, parent=back, flat=.4)
    for side in (-1, 1):
        tube([(side * .10, .02, .425), (side * .27, .02, .43), (side * .288, .02, .48), (side * .288, .02, .645)], .0155, frame, parent=g, flat=.75)
        cushion((.082, .25, .032), soft_black(), (side * .285, -.02, .64), parent=g, crown=.1)
    return g


def mesh_fabric():
    mat = material('mesh fabric', '#50688a', rough=.8, sheen=.3)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    if 'holes' in nodes:
        return mat
    coords, mapping = nodes.new('ShaderNodeTexCoord'), nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = (260, 0, 260)
    voronoi = nodes.new('ShaderNodeTexVoronoi')
    voronoi.name = 'holes'
    voronoi.inputs['Randomness'].default_value = 0
    voronoi.inputs['Scale'].default_value = 1
    more = nodes.new('ShaderNodeMath')
    more.operation = 'GREATER_THAN'
    more.inputs[1].default_value = .36
    links.new(coords.outputs['Object'], mapping.inputs['Vector'])
    links.new(mapping.outputs['Vector'], voronoi.inputs['Vector'])
    links.new(voronoi.outputs['Distance'], more.inputs[0])
    links.new(more.outputs[0], nodes['Principled BSDF'].inputs['Alpha'])
    return mat


def desk(height=.72, width=1.4):
    g = group()
    slab(width, .70, .026, .03, oak(), (0, 0, height), round=.005, parent=g)
    frame = material('desk frame', '#e6e5e1', rough=.45, grain=.15)
    box((width - .32, .05, .04), frame, (0, 0, height - .042), parent=g)
    for side in (-1, 1):
        x = side * (width / 2 - .17)
        box((.08, .62, .022), frame, (x, 0, height - .023), round=.004, parent=g)
        box((.085, .062, height - .33), frame, (x, 0, .33 - .02), round=.006, parent=g)
        box((.072, .050, .40), frame, (x, 0, .03), round=.005, parent=g)
        box((.078, .64, .030), frame, (x, 0, .008), round=.010, parent=g)
        for y in (-.27, .27):
            disc(.018, .009, rubber(), (x, y, 0), parent=g, steps=32)
    panel = box((.12, .05, .014), black(), (width / 2 - .30, -.33, height - .0145), (0, 0, 0), round=.004, parent=g)
    screen = material('panel screen', '#0a0b0d', rough=.1, coat=1)
    box((.030, .001, .009), screen, (-.03, -.0253, .0025), round=0, parent=panel)
    text('72', .008, material('panel digits', '#ffffff', emit=3), (-.03, -.0262, .007), (90, 0, 0), panel)
    for i in range(3):
        disc(.0035, .001, steel(), (.008 + i * .014, -.0248, .007), (90, 0, 0), parent=panel, steps=24)
    return g


# --------------------------------------------------------------- desk extras

def lamp(on=True):
    g = group()
    paint = material('lamp paint', '#e4e1da', rough=.35, grain=.1)
    lathe([(1e-5, .020), (.075, .020), (.0835, .0185), (.086, .015), (.086, .003), (.084, 0), (1e-5, 0)], paint, parent=g)
    disc(.012, .004, red(), (.045, -.035, .0195), parent=g)
    foot, elbow, tip = (-.03, .02, .02), (-.135, .02, .29), (.085, .02, .445)
    disc(.017, .022, dark_metal(), foot, parent=g)
    for y in (.012, .028):
        tube([(foot[0], y, .035), (elbow[0], y, elbow[2])], .0042, steel(), parent=g, smooth=False)
        tube([(elbow[0], y, elbow[2]), (tip[0], y, tip[2])], .0042, steel(), parent=g, smooth=False)
    for x, z in ((foot[0], .038), (elbow[0], elbow[2]), (tip[0], tip[2])):
        disc(.0125, .03, dark_metal(), (x, .035, z), (90, 0, 0), round=.002, parent=g)
    tube([(foot[0] - .01, .02, .03), (foot[0] - .03, .035, .12), (elbow[0] - .012, .036, elbow[2] - .02), (elbow[0] + .02, .038, elbow[2] + .03), (tip[0] - .02, .036, tip[2] + .012), (tip[0] + .015, .02, tip[2] + .03)], .0022, rubber(), parent=g)
    head = group((tip[0] + .022, .02, tip[2] - .008), (0, 22, 0), g)
    outer = [(1e-5, .055), (.016, .055), (.021, .051), (.024, .035), (.030, .018), (.052, -.012), (.071, -.048), (.0785, -.078)]
    lathe(outer, paint, parent=head)
    lathe([(r - .0018, z - .002) for r, z in reversed(outer[2:])], material('lamp inside', '#fffdf6', rough=.5), parent=head)
    lathe([(.0785, -.078), (.0790, -.0795), (.0767, -.080)], paint, parent=head)
    bulb = material('bulb on', '#ffd9a0', emit=26) if on else material('bulb off', '#f6f3ea', rough=.3)
    lathe([(1e-5, -.058), (.014, -.055), (.024, -.043), (.027, -.028), (.022, -.012), (.013, .004)], bulb, parent=head)
    return g


def laptop_stand(with_laptop=False):
    g = group()
    slab(.235, .20, .006, .018, silver(), (0, .02, 0), round=.0018, parent=g)
    for side in (-1, 1):
        x = side * .088
        box((.024, .006, .165), silver(), (x, .098, .002), (38, 0, 0), round=.002, parent=g)
        disc(.0075, .034, dark_metal(), (x - .017, .097, .010), (0, 90, 0), parent=g)
        disc(.0075, .034, dark_metal(), (x - .017, -.003, .131), (0, 90, 0), parent=g)
    top = group((0, .0, .137), (16, 0, 0), g)
    slab(.25, .225, .005, .018, silver(), (0, .008, 0), round=.0016, parent=top)
    for side in (-1, 1):
        box((.035, .004, .020), silver(), (side * .085, -.1035, .001), round=.0016, parent=top)
        slab(.05, .012, .0012, .005, rubber(), (side * .085, -.088, .005), round=.0004, parent=top)
        slab(.05, .012, .0012, .005, rubber(), (side * .085, .095, .005), round=.0004, parent=top)
    slab(.09, .05, .0012, .02, rubber(), (0, .02, .0046), round=.0004, parent=top)
    if with_laptop:
        laptop(top, (0, .012, .0062))
    return g


def laptop(parent=None, at=(0, 0, 0), turn=(0, 0, 0)):
    g = group(at, turn, parent)
    slab(.312, .22, .010, .012, silver(), round=.002, parent=g)
    slab(.268, .092, .0006, .004, rubber(), (0, .038, .0097), round=0, parent=g)
    key = material('laptop key', '#1d1f22', rough=.6)
    for r in range(5):
        for c in range(14):
            box((.0166, .0156, .0012), key, (-.1235 + c * .019, .0745 - r * .0182, .0101), round=.0005, parent=g)
    slab(.115, .072, .0004, .005, material('trackpad', '#b9bcc0', rough=.3, metal=1), (0, -.062, .0099), round=0, parent=g)
    lid = group((0, .108, .009), (18, 0, 0), g)
    stand = group((0, 0, 0), (90, 0, 0), lid)
    slab(.312, .208, .0055, .012, silver(), (0, .104, -.0055), round=.0018, parent=stand)
    slab(.306, .202, .0005, .010, rubber(), (0, .104, 0), round=0, parent=stand)
    glass = _object('screen', [(-.146, .010, .0008), (.146, .010, .0008), (.146, .197, .0008), (-.146, .197, .0008)], [(0, 1, 2, 3)], picture('wallpaper', wallpaper(), 1.0), smooth=False)
    layer = glass.data.uv_layers.new()
    for loop, uv in zip(layer.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop.uv = uv
    glass.parent = stand
    return g


def plant():
    g = group()
    clay = material('clay', '#c26a48', rough=.85, grain=.9, grain_size=260)
    lathe([(1e-5, .004), (.044, .004), (.046, 0), (.049, .002), (.0655, .098), (.0715, .099), (.0735, .102), (.0745, .122), (.0725, .125), (.0665, .124), (.063, .105), (1e-5, .105)], clay, parent=g)
    lathe([(1e-5, .113), (.03, .1125), (.066, .110)], material('soil', '#2c1d14', rough=1, grain=6, grain_size=140), parent=g)
    rng = random.Random(5)
    leaf_mat = _leaf()
    for i in range(15):
        angle = i * 2.399 + rng.uniform(-.3, .3)
        ring = .008 + .036 * math.sqrt(i / 15)
        length = rng.uniform(.27, .36) * (1.08 - .42 * i / 15)
        width, lean, twist = rng.uniform(.021, .027), .05 + .30 * i / 15, rng.uniform(-.9, .9)
        vertices, faces, uvs = [], [], []
        for s in range(33):
            t = s / 32
            w = width * (.62 + .9 * t - .55 * t ** 2) * (1 - max(0, (t - .62) / .38) ** 2.2) + .0004
            bend = lean * length * t ** 1.7
            for k in range(7):
                u = k / 3 - 1
                fold = .30 * w * u * u
                roll = twist * t
                x, y = u * w * math.cos(roll) - fold * math.sin(roll), u * w * math.sin(roll) + fold * math.cos(roll)
                vertices.append((bend - y, x + .006 * math.sin(t * 7 + i) * t, length * t * (1 - .12 * lean * t)))
                uvs.append((k / 6, t))
        for s in range(32):
            for k in range(6):
                faces.append((s * 7 + k, s * 7 + k + 1, s * 7 + k + 8, s * 7 + k + 7))
        leaf = _object('leaf', vertices, faces, leaf_mat)
        layer = leaf.data.uv_layers.new()
        for loop in leaf.data.loops:
            layer.data[loop.index].uv = uvs[loop.vertex_index]
        thick = leaf.modifiers.new('thick', 'SOLIDIFY')
        thick.thickness = .0016
        place(leaf, (ring * math.cos(angle), ring * math.sin(angle), .107), (0, 0, math.degrees(angle)), g)
        soften(leaf, 1)
    return g


def _leaf():
    mat = material('leaf', '#2f5c3a', rough=.38, coat=.15)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    if 'edge' in nodes:
        return mat
    uv = nodes.new('ShaderNodeUVMap')
    split = nodes.new('ShaderNodeSeparateXYZ')
    links.new(uv.outputs['UV'], split.inputs['Vector'])
    noise = nodes.new('ShaderNodeTexNoise')
    noise.inputs['Detail'].default_value = 5
    noise.inputs['Distortion'].default_value = .8
    noise.inputs['Scale'].default_value = 1
    mapping = nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = (2.2, 26, 1)
    info = nodes.new('ShaderNodeObjectInfo')
    links.new(info.outputs['Location'], mapping.inputs['Location'])
    links.new(uv.outputs['UV'], mapping.inputs['Vector'])
    links.new(mapping.outputs['Vector'], noise.inputs['Vector'])
    bands = nodes.new('ShaderNodeValToRGB')
    bands.color_ramp.elements[0].position, bands.color_ramp.elements[1].position = .42, .60
    bands.color_ramp.elements[0].color, bands.color_ramp.elements[1].color = rgb_('#1f4a30'), rgb_('#7f9f6c')
    links.new(noise.outputs['Fac'], bands.inputs['Fac'])
    edge = nodes.new('ShaderNodeValToRGB')
    edge.name = 'edge'
    ramp = edge.color_ramp
    ramp.elements[0].position, ramp.elements[0].color = 0, (1, 1, 1, 1)
    ramp.elements[1].position, ramp.elements[1].color = 1, (1, 1, 1, 1)
    for position, value in ((.10, 1), (.15, 0), (.85, 0), (.90, 1)):
        element = ramp.elements.new(position)
        element.color = (value, value, value, 1)
    links.new(split.outputs['X'], edge.inputs['Fac'])
    mix = nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    links.new(edge.outputs['Color'], mix.inputs[0])
    links.new(bands.outputs['Color'], mix.inputs[6])
    mix.inputs[7].default_value = rgb_('#cfc46a')
    links.new(mix.outputs[2], nodes['Principled BSDF'].inputs['Base Color'])
    return mat


def rgb_(value):
    from kit import rgb
    return rgb(value)


def mug():
    g = group()
    glaze = material('glaze', '#4a6d98', rough=.28, coat=.6, grain=.5, grain_size=90)
    raw = material('raw clay', '#cbb69b', rough=.9, grain=.8, grain_size=500)
    lathe([(1e-5, .0015), (.031, .0015), (.0335, 0), (.0372, .002), (.0395, .008), (.0400, .0135)], raw, parent=g)
    lathe([(.0400, .0135), (.0407, .0145), (.0412, .02), (.0415, .085), (.0412, .0905), (.0400, .0922), (.0385, .0915), (.0378, .088), (.0375, .02), (.034, .010), (1e-5, .009)], glaze, parent=g)
    tube([(.0395, 0, .076), (.056, 0, .080), (.070, 0, .070), (.0725, 0, .048), (.064, 0, .029), (.0395, 0, .025)], .0068, glaze, parent=g, flat=.62)
    lathe([(1e-5, .0785), (.0372, .0785), (.0378, .0792)], material('coffee', '#24110a', rough=.06, coat=.4), parent=g)
    return g


ALL = {
    'keyboard': keyboard, 'mouse': mouse, 'monitor': monitor, 'webcam': webcam, 'headphones': headphones, 'speakers': speakers,
    'chair': chair, 'desk': desk, 'lamp': lamp, 'laptop-stand': laptop_stand, 'plant': plant, 'mug': mug,
}
