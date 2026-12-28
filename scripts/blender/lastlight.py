"""Shared Blender rig for every Last Light sprite: one camera, one light, one toon look.

Run through a unit script:  blender -b -P scripts/blender/brute.py -- --out <dir>
"""
import bpy, math, sys, os, json
from mathutils import Vector, Matrix, Quaternion

ELEVATION = 50.0          # camera pitch above the ground, shared by units and terrain
OUTLINE = (0.0033, 0.0052, 0.0144, 1)  # art bible #0b1020, linear
SHADE_TINT = (0.10, 0.12, 0.30)        # shadows lean navy, never black


def args():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    out = {}
    i = 0
    while i < len(a):
        out[a[i].lstrip('-')] = a[i + 1]
        i += 2
    return out


def lin(hexcol):
    h = hexcol.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def mix(a, b, t):
    return tuple(x * (1 - t) + y * t for x, y in zip(a, b))


def reset(cell, px_per_unit, foot_px, supersample=2):
    """`cell` px frame at 2x; the ground origin lands foot_px below the frame centre."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = cell * supersample
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    sc.eevee.taa_render_samples = 16
    w = bpy.data.worlds.new('w'); sc.world = w
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = cell / px_per_unit
    e = math.radians(ELEVATION)
    up = foot_px / px_per_unit
    centre = Vector((0, math.sin(e), math.cos(e))) * up  # the camera's up vector
    cam.location = centre + Vector((0, -math.cos(e), math.sin(e))) * 20
    cam.rotation_euler = (math.radians(90) - e, 0, 0)
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 3.2; sun.data.angle = 0.02
    sc.collection.objects.link(sun)
    # Key light from the upper left of the SCREEN (art bible 1).
    sun.rotation_euler = Vector((0.55, -0.25, -0.95)).to_track_quat('-Z', 'Y').to_euler()
    return sc


_mats = {}


def toon(name, hexcol, light=1.0):
    """Three hard tones. Light is quantised, so shapes stay flat and readable when small."""
    if name in _mats:
        return _mats[name]
    base = lin(hexcol)
    m = bpy.data.materials.new(name); m.use_nodes = True
    n = m.node_tree.nodes; l = m.node_tree.links; n.clear()
    d = n.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (1, 1, 1, 1)
    s = n.new('ShaderNodeShaderToRGB'); r = n.new('ShaderNodeValToRGB')
    em = n.new('ShaderNodeEmission'); o = n.new('ShaderNodeOutputMaterial')
    cr = r.color_ramp; cr.interpolation = 'CONSTANT'
    dark = mix(tuple(c * 0.38 for c in base), SHADE_TINT, 0.18)
    hi = mix(tuple(min(1, c * 1.55) for c in base), (1, .95, .85), 0.12 * light)
    cr.elements[0].position = 0; cr.elements[0].color = (*dark, 1)
    cr.elements[1].position = 0.32; cr.elements[1].color = (*base, 1)
    h = cr.elements.new(0.82); h.color = (*hi, 1)
    l.new(d.outputs[0], s.inputs[0]); l.new(s.outputs[0], r.inputs[0])
    l.new(r.outputs[0], em.inputs[0]); l.new(em.outputs[0], o.inputs[0])
    _mats[name] = m
    return m


def glow(name, hexcol, strength=1.0):
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    n = m.node_tree.nodes; n.clear()
    em = n.new('ShaderNodeEmission'); o = n.new('ShaderNodeOutputMaterial')
    em.inputs[0].default_value = (*lin(hexcol), 1); em.inputs[1].default_value = strength
    m.node_tree.links.new(em.outputs[0], o.inputs[0])
    _mats[name] = m
    return m


def _ink():
    if 'ink' in _mats:
        return _mats['ink']
    m = glow('ink', '#0b1020')
    m.node_tree.nodes['Emission'].inputs[0].default_value = OUTLINE
    m.use_backface_culling = True
    m.use_backface_culling_shadow = True
    return m


def finish(ob, mat, ink=0.03, subsurf=0, bevel=0.0, smooth=True):
    ob.data.materials.clear(); ob.data.materials.append(mat); ob.data.materials.append(_ink())
    if bevel:
        b = ob.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'
    if subsurf:
        s = ob.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = subsurf
    if smooth:
        for p in ob.data.polygons: p.use_smooth = True
    if ink:
        s = ob.modifiers.new('ink', 'SOLIDIFY')
        s.thickness = ink; s.offset = 1; s.use_flip_normals = True; s.material_offset = 1
        s.use_rim = False
    return ob


def _last(name, parent):
    ob = bpy.context.object; ob.name = name
    if parent: ob.parent = parent
    return ob


def empty(name, parent=None, loc=(0, 0, 0)):
    ob = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(ob)
    ob.location = loc
    if parent: ob.parent = parent
    return ob


def ball(name, mat, loc, scale, parent=None, rot=(0, 0, 0), ink=0.03):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=18, radius=1)
    ob = _last(name, parent)
    ob.data.transform(Matrix.Diagonal((*scale, 1)))  # bake scale so the ink stays even
    ob.location = loc; ob.rotation_euler = [math.radians(a) for a in rot]
    return finish(ob, mat, ink)


def cone(name, mat, loc, r1, r2, depth, parent=None, rot=(0, 0, 0), ink=0.03, verts=24, bevel=0.0, smooth=True):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth)
    ob = _last(name, parent)
    ob.location = loc; ob.rotation_euler = [math.radians(a) for a in rot]
    finish(ob, mat, ink, bevel=bevel, smooth=False)
    if smooth:
        for p in ob.data.polygons: p.use_smooth = len(p.vertices) == 4
    return ob


def box(name, mat, loc, size, parent=None, rot=(0, 0, 0), ink=0.03, bevel=0.04):
    bpy.ops.mesh.primitive_cube_add(size=1)
    ob = _last(name, parent)
    ob.data.transform(Matrix.Diagonal((*size, 1)))
    ob.location = loc; ob.rotation_euler = [math.radians(a) for a in rot]
    return finish(ob, mat, ink, bevel=bevel, smooth=False)


def limb(name, mat, r1, r2, parent=None, ink=0.03):
    """Unit-length tapered capsule along +Z; aim it each frame with `span`."""
    import bmesh
    bm = bmesh.new()
    rings = []
    prof = []
    for k in range(7):
        a = -math.pi / 2 + k * math.pi / 12
        prof.append((math.cos(a) * r1, math.sin(a) * r1))
    prof.append((r1 * 1.0, 0.0))
    for k in range(7):
        a = k * math.pi / 12
        prof.append((math.cos(a) * r2, 1 + math.sin(a) * r2))
    for r, z in prof:
        rings.append([bm.verts.new((r * math.cos(t * math.tau / 20), r * math.sin(t * math.tau / 20), z)) for t in range(20)])
    for a, b in zip(rings, rings[1:]):
        for t in range(20):
            bm.faces.new((a[t], a[(t + 1) % 20], b[(t + 1) % 20], b[t]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    if parent: ob.parent = parent
    return finish(ob, mat, ink)


def span(ob, a, b):
    a, b = Vector(a), Vector(b); d = b - a
    ob.location = a
    ob.rotation_mode = 'QUATERNION'
    ob.rotation_quaternion = d.to_track_quat('Z', 'Y') if d.length > 1e-6 else Quaternion()
    ob.scale = (1, 1, d.length)


def knee(a, c, l1, l2, bend):
    """Two-bone IK: the middle joint between a and c, pushed toward `bend`."""
    a, c, bend = Vector(a), Vector(c), Vector(bend)
    d = c - a; L = min(d.length, (l1 + l2) * 0.999)
    u = d.normalized()
    x = (l1 * l1 - l2 * l2 + L * L) / (2 * L)
    h = math.sqrt(max(0, l1 * l1 - x * x))
    n = (bend - u * bend.dot(u)).normalized()
    return a + u * x + n * h


def shoot(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
