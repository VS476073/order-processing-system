"""Small building blocks for modelling products in Blender. Sizes are in metres, Z is up, fronts face -Y."""
import math
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector

_materials = {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _materials.clear()


# ---------------------------------------------------------------- materials

def rgb(hex_color):
    """Hex colour to the linear colour that Blender calculates with."""
    values = [int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in values], 1)


def material(name, color='#808080', rough=.5, metal=0, coat=0, grain=0, grain_size=900, emit=0, sheen=0, glass=0, alpha=1):
    if name in _materials:
        return _materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = rgb(color)
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Coat Weight'].default_value = coat
    shader.inputs['Coat Roughness'].default_value = .08
    shader.inputs['Sheen Weight'].default_value = sheen
    shader.inputs['Transmission Weight'].default_value = glass
    shader.inputs['Alpha'].default_value = alpha
    if emit:
        shader.inputs['Emission Color'].default_value = rgb(color)
        shader.inputs['Emission Strength'].default_value = emit
    if grain:
        coords, noise, bump = nodes.new('ShaderNodeTexCoord'), nodes.new('ShaderNodeTexNoise'), nodes.new('ShaderNodeBump')
        noise.inputs['Scale'].default_value = grain_size
        bump.inputs['Strength'].default_value = grain
        bump.inputs['Distance'].default_value = .0004
        links.new(coords.outputs['Object'], noise.inputs['Vector'])
        links.new(noise.outputs['Fac'], bump.inputs['Height'])
        links.new(bump.outputs['Normal'], shader.inputs['Normal'])
    _materials[name] = mat
    return mat


def wood(name, light, dark, scale=1.0, axis='X', rough=.42):
    if name in _materials:
        return _materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes['Principled BSDF']
    shader.inputs['Roughness'].default_value = rough
    coords, mapping = nodes.new('ShaderNodeTexCoord'), nodes.new('ShaderNodeMapping')
    stretch = {'X': (1.6, 14, 14), 'Y': (14, 1.6, 14), 'Z': (14, 14, 1.6)}[axis]
    mapping.inputs['Scale'].default_value = [s * scale for s in stretch]
    links.new(coords.outputs['Object'], mapping.inputs['Vector'])
    warp = nodes.new('ShaderNodeTexNoise')
    warp.inputs['Scale'].default_value = 1.1
    warp.inputs['Detail'].default_value = 8
    warp.inputs['Distortion'].default_value = 1.4
    links.new(mapping.outputs['Vector'], warp.inputs['Vector'])
    fine_map = nodes.new('ShaderNodeMapping')
    fine_map.inputs['Scale'].default_value = [s * scale * (1.2 if s < 2 else 22) for s in stretch]
    links.new(coords.outputs['Object'], fine_map.inputs['Vector'])
    fine = nodes.new('ShaderNodeTexNoise')
    fine.inputs['Scale'].default_value = 1
    fine.inputs['Detail'].default_value = 6
    links.new(fine_map.outputs['Vector'], fine.inputs['Vector'])
    ramp = nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .3, .72
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = rgb(dark), rgb(light)
    add = nodes.new('ShaderNodeMath')
    add.operation = 'MULTIPLY_ADD'
    add.inputs[1].default_value = .32
    links.new(fine.outputs['Fac'], add.inputs[0])
    half = nodes.new('ShaderNodeMath')
    half.operation = 'MULTIPLY'
    half.inputs[1].default_value = .68
    links.new(warp.outputs['Fac'], half.inputs[0])
    links.new(half.outputs[0], add.inputs[2])
    links.new(add.outputs[0], ramp.inputs['Fac'])
    links.new(ramp.outputs['Color'], shader.inputs['Base Color'])
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = .12
    bump.inputs['Distance'].default_value = .0006
    links.new(fine.outputs['Fac'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], shader.inputs['Normal'])
    _materials[name] = mat
    return mat


def picture(name, pixels, strength=1.0):
    """A glowing screen. pixels is a (height, width, 3) array of display colours, top row first."""
    if name in _materials:
        return _materials[name]
    height, width, _ = pixels.shape
    image = bpy.data.images.new(name, width, height)
    data = np.ones((height, width, 4), dtype=np.float32)
    data[..., :3] = pixels[::-1]
    image.pixels.foreach_set(data.ravel())
    image.pack()
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (0, 0, 0, 1)
    shader.inputs['Roughness'].default_value = .25
    texture = nodes.new('ShaderNodeTexImage')
    texture.image = image
    links.new(texture.outputs['Color'], shader.inputs['Emission Color'])
    shader.inputs['Emission Strength'].default_value = strength
    _materials[name] = mat
    return mat


# ------------------------------------------------------------------- shapes

def _object(name, vertices, faces, mat, smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v) for v in vertices], [], faces)
    mesh.validate()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if mat:
        mesh.materials.append(mat)
    if smooth:
        mesh.shade_smooth()
    return obj


def place(obj, at=(0, 0, 0), turn=(0, 0, 0), parent=None):
    obj.location = at
    obj.rotation_euler = [math.radians(a) for a in turn]
    if parent:
        obj.parent = parent
    return obj


def group(at=(0, 0, 0), turn=(0, 0, 0), parent=None):
    empty = bpy.data.objects.new('group', None)
    bpy.context.collection.objects.link(empty)
    return place(empty, at, turn, parent)


def bevel(obj, width, segments=4):
    modifier = obj.modifiers.new('bevel', 'BEVEL')
    modifier.width, modifier.segments = width, segments
    modifier.limit_method = 'ANGLE'
    modifier.harden_normals = True
    return obj


def soften(obj, levels=2):
    modifier = obj.modifiers.new('soft', 'SUBSURF')
    modifier.levels = modifier.render_levels = levels
    return obj


def box(size, mat, at=(0, 0, 0), turn=(0, 0, 0), round=.002, parent=None, taper=1, segments=4):
    """A box standing on its own base: at is the middle of the bottom face."""
    x, y, z = size[0] / 2, size[1] / 2, size[2]
    vertices = [(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0)]
    vertices += [(a * taper, b * taper, z) for a, b, _ in vertices]
    faces = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    obj = place(_object('box', vertices, faces, mat), at, turn, parent)
    if round:
        bevel(obj, min(round, min(size) * .49), segments)
    return obj


def slab(width, depth, height, radius, mat, at=(0, 0, 0), turn=(0, 0, 0), round=.002, parent=None):
    """A plate with rounded corners seen from above, like a phone lying down."""
    outline = []
    for cx, cy, start in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for step in range(13):
            angle = math.radians(start + step * 7.5)
            outline.append((cx * (width / 2 - radius) + radius * math.cos(angle),
                            cy * (depth / 2 - radius) + radius * math.sin(angle)))
    n = len(outline)
    vertices = [(x, y, 0) for x, y in outline] + [(x, y, height) for x, y in outline]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    obj = place(_object('slab', vertices, faces, mat), at, turn, parent)
    if round:
        bevel(obj, min(round, height * .49), 4)
    return obj


def lathe(profile, mat, at=(0, 0, 0), turn=(0, 0, 0), steps=96, parent=None, smooth=True):
    """Turns a list of (radius, height) points around the Z axis."""
    vertices, faces = [], []
    for radius, z in profile:
        for i in range(steps):
            angle = 2 * math.pi * i / steps
            vertices.append((radius * math.cos(angle), radius * math.sin(angle), z))
    for ring in range(len(profile) - 1):
        for i in range(steps):
            j = (i + 1) % steps
            faces.append((ring * steps + i, ring * steps + j, (ring + 1) * steps + j, (ring + 1) * steps + i))
    obj = place(_object('lathe', vertices, faces, mat, smooth), at, turn, parent)
    if smooth:
        modifier = obj.modifiers.new('edges', 'EDGE_SPLIT')
        modifier.split_angle = math.radians(50)
    return obj


def disc(radius, height, mat, at=(0, 0, 0), turn=(0, 0, 0), round=.001, parent=None, steps=96):
    r = min(round, height * .49, radius * .49)
    arc = [(radius - r + r * math.sin(a), height - r + r * math.cos(a)) for a in np.linspace(0, math.pi / 2, 7)]
    low = [(radius - r + r * math.cos(a), r - r * math.sin(a)) for a in np.linspace(0, math.pi / 2, 7)]
    return lathe([(1e-5, height), *arc, *low, (1e-5, 0)], mat, at, turn, steps, parent)


def tube(points, radius, mat, at=(0, 0, 0), turn=(0, 0, 0), parent=None, smooth=True, flat=1, radii=None):
    """A round bar along the points. flat below 1 makes the section an oval."""
    curve = bpy.data.curves.new('tube', 'CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 24
    curve.use_fill_caps = True
    if flat == 1:
        curve.bevel_depth, curve.bevel_resolution = radius, 8
    else:
        shape = bpy.data.curves.new('section', 'CURVE')
        shape.dimensions = '2D'
        line = shape.splines.new('POLY')
        line.points.add(31)
        for i, point in enumerate(line.points):
            angle = 2 * math.pi * i / 32
            point.co = (radius * math.cos(angle), radius * flat * math.sin(angle), 0, 1)
        line.use_cyclic_u = True
        section = bpy.data.objects.new('section', shape)
        bpy.context.collection.objects.link(section)
        section.hide_render = True
        curve.bevel_mode, curve.bevel_object = 'OBJECT', section
    spline = curve.splines.new('NURBS' if smooth else 'POLY')
    spline.points.add(len(points) - 1)
    for i, (point, co) in enumerate(zip(spline.points, points)):
        point.co = (*co, 1)
        point.radius = radii[i] if radii else 1
    if smooth:
        spline.order_u = min(4, len(points))
        spline.use_endpoint_u = True
    curve.materials.append(mat)
    obj = bpy.data.objects.new('tube', curve)
    bpy.context.collection.objects.link(obj)
    return place(obj, at, turn, parent)


def text(words, size, mat, at=(0, 0, 0), turn=(0, 0, 0), parent=None):
    curve = bpy.data.curves.new('text', 'FONT')
    curve.body, curve.size = words, size
    curve.align_x, curve.align_y = 'CENTER', 'CENTER'
    curve.materials.append(mat)
    obj = bpy.data.objects.new('text', curve)
    bpy.context.collection.objects.link(obj)
    return place(obj, at, turn, parent)


def cushion(size, mat, at=(0, 0, 0), turn=(0, 0, 0), parent=None, crown=.25, curve=0):
    """A soft pad: a rounded slab that is thicker in the middle. curve bends its front edge down."""
    width, depth, height = size
    n = 28
    vertices, faces = [], []
    for side in (1, -1):
        for i in range(n + 1):
            for j in range(n + 1):
                u, v = 2 * i / n - 1, 2 * j / n - 1
                # Pull the square grid into a rounded rectangle.
                x = u * math.sqrt(1 - .22 * v ** 4)
                y = v * math.sqrt(1 - .22 * u ** 4)
                edge = max(0, 1 - abs(u) ** 5) * max(0, 1 - abs(v) ** 5)
                z = side * height / 2 * (edge ** .45) * (1 + crown * (1 - u * u) * (1 - v * v))
                z -= curve * max(0, -v - .3) ** 2
                vertices.append((x * width / 2, y * depth / 2, z + height / 2))
    m = (n + 1) ** 2
    for i in range(n):
        for j in range(n):
            a, b, c, d = i * (n + 1) + j, (i + 1) * (n + 1) + j, (i + 1) * (n + 1) + j + 1, i * (n + 1) + j + 1
            faces += [(a, b, c, d), (m + d, m + c, m + b, m + a)]
    obj = place(_object('cushion', vertices, faces, mat), at, turn, parent)
    weld = obj.modifiers.new('weld', 'WELD')
    weld.merge_threshold = .0004
    return soften(obj, 1)


# -------------------------------------------------------- lights and camera

def area(at, target, size, power, color='#ffffff', size_y=None):
    light = bpy.data.lights.new('area', 'AREA')
    light.energy, light.size, light.color = power, size, rgb(color)[:3]
    if size_y:
        light.shape, light.size_y = 'RECTANGLE', size_y
    obj = bpy.data.objects.new('area', light)
    bpy.context.collection.objects.link(obj)
    obj.location = at
    obj.rotation_euler = (Vector(target) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    return obj


def world(color, strength):
    scene_world = bpy.data.worlds.new('world')
    bpy.context.scene.world = scene_world
    scene_world.use_nodes = True
    background = scene_world.node_tree.nodes['Background']
    background.inputs['Color'].default_value = rgb(color)
    background.inputs['Strength'].default_value = strength


def camera(at, target, lens=85, blur=None, focus=None):
    data = bpy.data.cameras.new('camera')
    data.lens = lens
    data.clip_start = .01
    if blur:
        data.dof.use_dof = True
        data.dof.aperture_fstop = blur
        data.dof.focus_distance = (Vector(focus or target) - Vector(at)).length
    obj = bpy.data.objects.new('camera', data)
    bpy.context.collection.objects.link(obj)
    obj.location = at
    obj.rotation_euler = (Vector(target) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = obj
    return obj


def floor(size=8, catch_shadow=True, mat=None):
    obj = _object('floor', [(-size, -size, 0), (size, -size, 0), (size, size, 0), (-size, size, 0)], [(0, 1, 2, 3)], mat)
    obj.is_shadow_catcher = catch_shadow
    return obj


def render(path, width, height, samples=96, transparent=True, exposure=0):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.cycles.max_bounces = 8
    scene.render.film_transparent = transparent
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = exposure
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
