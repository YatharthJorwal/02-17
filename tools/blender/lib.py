"""02:17 asset helpers for Blender 5.2 (headless).

Every asset script does:

    import os, sys
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import lib

    def main():
        lib.reset()
        lib.asset("my_asset", kind="prop")
        ...
        lib.finish("my_asset")

    lib.run(main)

and is run as:

    "<blender>" --background --factory-startup --python tools/blender/build_x.py -- [args]

Contract (see docs/research/blender-pipeline.md): metres, Z up, origin at the centre of
the footprint on the ground, FRONT faces Blender -Y (= three.js +Z after export).
Rotations are Euler XYZ in DEGREES. Sizes are full dimensions (x, y, z), never half extents.
Object scale is always 1: geometry is built at real size.

Self-check: "<blender>" --background --factory-startup --python tools/blender/lib.py
builds a small asymmetric scene with every helper and writes tools/blender/out/selftest.glb.
"""
import math
import os
import re
import sys
import time
import traceback

import bmesh
import bpy
from mathutils import Matrix, Quaternion, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")).replace("\\", "/")

# Colours as seen in neutral light (sRGB hex). The web engine does the night grading.
# Material names in the GLB are exactly these keys.
PALETTE = {
    # walls
    "indigo": "#3b3a6e", "navy": "#232a4d", "slate": "#4f5d7a", "lavender": "#9a8fc0", "plum": "#6b4a70",
    "cream": "#e8dcc0", "wall_pink": "#e3a6a8", "wall_mint": "#a9d4bd", "wall_ochre": "#d9a441", "wall_sky": "#8fc3e0",
    # ground and structure
    "terracotta": "#b5553a", "concrete": "#9a9a94", "asphalt": "#3a3b42", "pavement": "#7d7f86",
    "steel": "#8a93a0", "tin": "#a9b3ba", "wood_dark": "#5a3d2b", "wood_light": "#b98d5c",
    # street life
    "auto_green": "#2f7d4f", "auto_yellow": "#f2c230", "leaf_dark": "#2f5d3a", "leaf_light": "#5f9a4a",
    "cloth_red": "#c23a3a", "tarp_blue": "#2f6fc0", "plastic_black": "#1e1e22", "glass": "#6f8fa8",
    # people and cats
    "skin": "#b9825e", "hair_black": "#17141a",
    "fur_ginger": "#d98a3a", "fur_cream": "#ead9b8", "fur_charcoal": "#3d3b42", "fur_white": "#f1ede4",
    # emissive (see EMISSIVE)
    "amber_window": "#ffb35c", "tube_white": "#eef4ff", "coral_neon": "#ff6f61", "screen_blue": "#5aa9ff",
    "rgb_magenta": "#ff3df0",
}
# Default emission strength of the glowing palette keys. mat(key) applies it.
EMISSIVE = {"amber_window": 2.0, "tube_white": 3.0, "coral_neon": 4.0, "screen_blue": 2.5, "rgb_magenta": 4.0}

BEVELS = {"building": 0.03, "prop": 0.01}  # default bevel radius per asset kind (metres)
BEVEL_SEGMENTS = 2
HARD_ANGLE = 50.0  # degrees. Edges sharper than this get bevelled (or marked sharp); the rest shade smooth.
CUTS = ("n", "s", "e", "w", "roof", "ceil", "none")
SHAPES = ("box", "hull", "trimesh")
PREFIXES = ("col_", "pt_", "light_", "spawn_", "cam_", "dyn_", "zone_", "sign_", "glow_")  # docs/CONTRACT.md 3
# Camera position as a direction from the asset, per preview view.
VIEWS = {"iso": (1.0, -1.0, 0.75), "front": (0, -1, 0), "back": (0, 1, 0), "side": (1, 0, 0), "top": (0, 0, 1)}

_NAME_RE = re.compile(r"^[A-Za-z0-9_-]+$")  # three's GLTFLoader strips spaces . : / [ ] from node names
_state = {"root": None, "bevel": BEVELS["building"], "emit": {}}


# ---------------------------------------------------------------- scene

def reset():
    """Empty file, metric units, no .blend1 backups. Call first."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    bpy.context.preferences.filepaths.save_version = 0
    _state.update(root=None, bevel=BEVELS["building"], emit={})


def asset(name, kind="building"):
    """Create the root empty of the asset. Later objects with parent=None become its children.
    kind picks the default bevel radius: "building" 0.03 m, "prop" 0.01 m."""
    _state.update(root=None, bevel=BEVELS[kind])
    root = empty(name)
    _state["root"] = root
    return root


def argv():
    """Script arguments: everything after the "--" on the Blender command line."""
    return sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def run(main):
    """Run main() and make Blender exit 1 if it raises (Blender itself would exit 0)."""
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.stdout.flush()
        sys.exit(1)


def _path(path):
    """Absolute path with forward slashes. Relative paths are relative to the project root."""
    path = str(path)
    if not os.path.isabs(path):
        path = os.path.join(ROOT, path)
    path = os.path.abspath(path).replace("\\", "/")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    return path


# ---------------------------------------------------------------- materials

def _linear(hex_):
    h = hex_.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb] + [1.0]


def mat(key):
    """The one flat-colour Principled material named after a PALETTE key (created on first use).
    Keys listed in EMISSIVE glow with their default strength."""
    m = bpy.data.materials.get(key)
    if m is not None:
        return m
    if key not in PALETTE:
        raise KeyError(f"'{key}' is not in lib.PALETTE")
    m = bpy.data.materials.new(key)
    rgba = _linear(PALETTE[key])
    m.diffuse_color = rgba  # what Workbench previews show
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = 0.9
    bsdf.inputs["Metallic"].default_value = 0.0
    if key in EMISSIVE:
        bsdf.inputs["Emission Color"].default_value = rgba
        bsdf.inputs["Emission Strength"].default_value = EMISSIVE[key]
    return m


def _material(m):
    return mat(m) if isinstance(m, str) else m


def emit(key, strength=None):
    """mat(key) made to glow: emission colour = its palette colour, at this strength
    (default: EMISSIVE[key], else 1). One strength per key per file, because the material is shared."""
    m = mat(key)
    if strength is None:
        strength = EMISSIVE.get(key, 1.0)
    asked = _state["emit"].setdefault(key, strength)
    if abs(asked - strength) > 1e-6:
        raise ValueError(f"material '{key}' already glows at {asked:g}; one strength per key (asked {strength:g})")
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Emission Color"].default_value = bsdf.inputs["Base Color"].default_value[:]
    bsdf.inputs["Emission Strength"].default_value = strength
    return m


# ---------------------------------------------------------------- objects

def _name(name):
    if not _NAME_RE.match(name):
        raise ValueError(f"bad object name '{name}': use only A-Z a-z 0-9 _ -")
    if name not in bpy.data.objects:
        return name
    if name.startswith(PREFIXES):
        raise ValueError(f"duplicate tagged object name '{name}'")
    i = 2
    while f"{name}_{i}" in bpy.data.objects:
        i += 1
    return f"{name}_{i}"


def _obj(name, data, loc, rot, parent, props):
    obj = bpy.data.objects.new(_name(name), data)
    if data is not None:
        data.name = obj.name  # glTF mesh name = node name
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = [math.radians(a) for a in rot]
    obj.parent = parent or _state["root"]
    tag(obj, **props)
    return obj


def _as_list(objs):
    return [objs] if isinstance(objs, bpy.types.Object) else list(objs)


def tag(obj, **props):
    """Set custom properties (they become glTF node "extras"). Returns obj."""
    for o in _as_list(obj):
        for k, v in props.items():
            o[k] = int(v) if isinstance(v, bool) else v
    return obj


def cut_tag(obj, floor, cut):
    """Dollhouse cut-away tag for wall, roof and ceiling pieces (one object or a list).
    floor: 0 = ground; None leaves it to be inherited from a parent that has it.
    cut: "n" (+Y) | "s" (-Y, the front) | "e" (+X) | "w" (-X) | "roof" | "ceil" | "none"."""
    if cut not in CUTS:
        raise ValueError(f"cut must be one of {CUTS}, got '{cut}'")
    return tag(obj, cut=cut) if floor is None else tag(obj, floor=int(floor), cut=cut)


def empty(name, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, **props):
    """Plain empty. Use for groups, spawn_<id> and cam_<id> (position and rotation matter)."""
    obj = _obj(name, None, loc, rot, parent, props)
    obj.empty_display_size = 0.25
    return obj


def point(id, loc, kind, label, radius=1.5, rot=(0, 0, 0), parent=None, **props):
    """pt_<id>: interaction point."""
    return empty("pt_" + id, loc, rot, parent, kind=str(kind), label=str(label), radius=float(radius), **props)


def light(id, loc, color="amber_window", radius=6.0, intensity=1.0, flicker=0, parent=None, **props):
    """light_<id>: light pool marker. color is a PALETTE key or "#rrggbb"; it is stored as a hex string."""
    hex_ = PALETTE.get(color, color).lower()
    if not re.match(r"^#[0-9a-f]{6}$", hex_):
        raise ValueError(f"light color must be a PALETTE key or #rrggbb, got '{color}'")
    return empty("light_" + id, loc, (0, 0, 0), parent, color=hex_, radius=float(radius),
                 intensity=float(intensity), flicker=int(bool(flicker)), **props)


def cam(id, loc, target, parent=None, **props):
    """cam_<id>: camera mark at loc aimed at target (both in parent space). In three.js the node then looks down
    its local -Z with +Y up, like a camera. (For a Blender empty that is local +Y forward, +Z up.)"""
    quat = (Vector(target) - Vector(loc)).to_track_quat("Y", "Z")
    return empty("cam_" + id, loc, [math.degrees(a) for a in quat.to_euler()], parent, **props)


def set_parent(children, parent):
    """Re-parent one object or a list, keeping world transforms."""
    bpy.context.view_layer.update()
    inv = parent.matrix_world.inverted() if parent else Matrix()
    for c in _as_list(children):
        world = c.matrix_world.copy()
        c.parent = parent
        c.matrix_parent_inverse = Matrix()
        c.matrix_basis = inv @ world
    return parent


# ---------------------------------------------------------------- meshes

def _clay_normals(obj, hard_angle=HARD_ANGLE):
    """Smooth shading limited by angle, with face-area weighted normals so flat faces stay flat."""
    me = obj.data
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(hard_angle))
    mod = obj.modifiers.new("wn", "WEIGHTED_NORMAL")
    mod.keep_sharp = True
    dg = bpy.context.evaluated_depsgraph_get()
    baked = bpy.data.meshes.new_from_object(obj.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    obj.modifiers.clear()
    obj.data = baked
    bpy.data.meshes.remove(me)
    baked.name = obj.name


def _mesh(name, bm, loc, rot, anchor, bevel, material, parent, props, hard_angle=HARD_ANGLE):
    """Finish a bmesh into an object: anchor, bevel, material, clay normals."""
    lo = Vector([min(v.co[i] for v in bm.verts) for i in range(3)])
    hi = Vector([max(v.co[i] for v in bm.verts) for i in range(3)])
    if anchor == "base":
        bmesh.ops.translate(bm, vec=(-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z), verts=bm.verts)
    elif anchor == "center":
        bmesh.ops.translate(bm, vec=-(lo + hi) / 2, verts=bm.verts)
    elif anchor is not None:
        raise ValueError(f"anchor must be 'base' or 'center', got '{anchor}'")
    radius = _state["bevel"] if bevel is None else bevel
    dims = [d for d in (hi - lo) if d > 1e-6]
    radius = min(radius, 0.45 * min(dims))  # never eat more than the thinnest side
    if radius > 1e-5:
        hard = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle() > math.radians(hard_angle)]
        if hard:
            bmesh.ops.bevel(bm, geom=hard, offset=radius, offset_type="OFFSET", segments=BEVEL_SEGMENTS,
                            profile=0.5, affect="EDGES", clamp_overlap=True)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = _obj(name, me, loc, rot, parent, props)
    if material is not None:
        obj.data.materials.append(_material(material))
    _clay_normals(obj, hard_angle)
    return obj


def box(name, size, loc=(0, 0, 0), bevel=None, mat="concrete", rot=(0, 0, 0), anchor="base", parent=None, **props):
    """Bevelled box. size = (x, y, z) full dimensions. anchor "base": loc is the centre of the bottom face."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    return _mesh(name, bm, loc, rot, anchor, bevel, mat, parent, props)


def cyl(name, radius, height, loc=(0, 0, 0), sides=12, radius_top=None, bevel=None, mat="concrete",
        rot=(0, 0, 0), anchor="base", parent=None, **props):
    """Cylinder along Z (10 to 14 sides is the house style). radius_top makes it tapered."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=sides, radius1=radius,
                          radius2=radius if radius_top is None else radius_top, depth=height)
    return _mesh(name, bm, loc, rot, anchor, bevel, mat, parent, props)


def cone(name, radius, height, loc=(0, 0, 0), sides=12, bevel=None, mat="concrete",
         rot=(0, 0, 0), anchor="base", parent=None, **props):
    """Cone along Z, point up."""
    return cyl(name, radius, height, loc, sides, 0.0, bevel, mat, rot, anchor, parent, **props)


def blob(name, size, loc=(0, 0, 0), mat="concrete", rot=(0, 0, 0), anchor="base", segments=12, rings=8,
         parent=None, **props):
    """Scaled sphere, fully smooth: the clay shape. size = (x, y, z) full dimensions."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=0.5)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    return _mesh(name, bm, loc, rot, anchor, 0, mat, parent, props, hard_angle=180)


def extrude(name, points, depth, loc=(0, 0, 0), plane="xy", bevel=None, mat="concrete", rot=(0, 0, 0),
            parent=None, **props):
    """Extrude a closed 2D outline (no anchor: points are literal, relative to loc).
    plane "xy": points are (x, y) on the ground, extruded up from z=0 to z=depth.
    plane "xz": points are (x, z) as seen from the front, extruded along Y, centred (y = -depth/2..+depth/2)."""
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, y, 0.0)) for x, y in points])
    top = bmesh.ops.extrude_face_region(bm, geom=[face])["geom"]
    bmesh.ops.translate(bm, vec=(0, 0, depth), verts=[g for g in top if isinstance(g, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if plane == "xz":
        bmesh.ops.transform(bm, matrix=Matrix.Translation((0, depth / 2, 0)) @ Matrix.Rotation(math.pi / 2, 4, "X"),
                            verts=bm.verts)
    elif plane != "xy":
        raise ValueError("plane must be 'xy' or 'xz'")
    return _mesh(name, bm, loc, rot, None, bevel, mat, parent, props)


def tube(name, points, radius, loc=(0, 0, 0), sides=6, smooth=False, mat="plastic_black", rot=(0, 0, 0),
         parent=None, **props):
    """Round tube through 3D points (relative to loc): wires, pipes, rails.
    smooth=True rounds the corners (Bezier through the points). sides is rounded down to an even number >= 4."""
    cu = bpy.data.curves.new("_tube", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = max(0, (sides - 4) // 2)
    cu.use_fill_caps = True
    cu.resolution_u = 3  # segments per span when smooth
    if smooth:
        sp = cu.splines.new("BEZIER")
        sp.bezier_points.add(len(points) - 1)
        for bp, p in zip(sp.bezier_points, points):
            bp.co = p
            bp.handle_left_type = bp.handle_right_type = "AUTO"
    else:
        sp = cu.splines.new("POLY")
        sp.points.add(len(points) - 1)
        for sp_pt, p in zip(sp.points, points):
            sp_pt.co = (*p, 1.0)
    tmp = bpy.data.objects.new("_tube", cu)
    bpy.context.scene.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg), depsgraph=dg)
    bpy.data.objects.remove(tmp)
    bpy.data.curves.remove(cu)
    me.materials.clear()
    while me.uv_layers:  # curves come with UVs; the contract is no UVs except signs
        me.uv_layers.remove(me.uv_layers[0])
    obj = _obj(name, me, loc, rot, parent, props)
    if mat is not None:
        me.materials.append(_material(mat))
    _clay_normals(obj)
    return obj


def sag(a, b, drop, n=6):
    """n+1 points from a to b hanging down by `drop` metres in the middle: feed to tube() for cables."""
    a, b = Vector(a), Vector(b)
    return [tuple(a.lerp(b, i / n) - Vector((0, 0, drop * 4 * (i / n) * (1 - i / n)))) for i in range(n + 1)]


def plane(name, size, loc=(0, 0, 0), mat="cream", rot=(0, 0, 0), facing="front", parent=None, **props):
    """Flat quad with 0..1 UVs, origin at its centre. size = (width, height).
    facing "front": vertical, normal -Y, UV (0,0) bottom-left as seen from the front.
    facing "up": horizontal, normal +Z, UV (0,0) at (-X, -Y)."""
    w, h = size[0] / 2, size[1] / 2
    quad = [(-w, -h), (w, -h), (w, h), (-w, h)]
    if facing == "front":
        verts = [(x, 0.0, y) for x, y in quad]
    elif facing == "up":
        verts = [(x, y, 0.0) for x, y in quad]
    else:
        raise ValueError("facing must be 'front' or 'up'")
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UVMap")
    for loop, co in zip(uv.data, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop.uv = co
    if mat is not None:
        me.materials.append(_material(mat))
    return _obj(name, me, loc, rot, parent, props)


def sign(id, size, loc=(0, 0, 0), rot=(0, 0, 0), mat="cream", facing="front", parent=None, **props):
    """sign_<id>: flat plane with default UVs that the engine paints a texture onto."""
    return plane("sign_" + id, size, loc, mat, rot, facing, parent, **props)


def _marker(obj):
    obj.data.materials.clear()
    obj.hide_render = True  # not in previews, still exported
    obj.display_type = "WIRE"
    return obj


def collider(obj, shape="hull"):
    """Turn a mesh into collision-only geometry: col_<name>, shape = "box" | "hull" | "trimesh", no material."""
    if shape not in SHAPES:
        raise ValueError(f"shape must be one of {SHAPES}, got '{shape}'")
    if not obj.name.startswith("col_"):
        obj.name = _name("col_" + obj.name)
        obj.data.name = obj.name
    return _marker(tag(obj, shape=shape))


def collider_box(name, size, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, anchor="base", **props):
    """col_<name>: box collider. The engine reads the box from the mesh bounds and the node transform."""
    return collider(box("col_" + name, size, loc, 0, None, rot, anchor, parent, **props), "box")


def zone(name, size, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, anchor="base", floor=0, **props):
    """zone_<name>: box marking a volume. Not rendered. Pass the contract's extras as props,
    e.g. kind="room", room="hall0" or kind="gravity"."""
    return _marker(box("zone_" + name, size, loc, 0, None, rot, anchor, parent, floor=int(floor), **props))


def origin_to_center(obj):
    """Move the origin of a mesh object to its centre of mass (volume centroid) without moving the mesh."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    vol, c = 0.0, Vector()
    for f in bm.faces:
        a, b, d = (v.co for v in f.verts)
        v6 = a.dot(b.cross(d))
        vol += v6
        c += v6 * (a + b + d) / 4
    bm.free()
    if abs(vol) > 1e-9:
        c /= vol
    else:  # open or flat mesh: centre of the bounding box
        c = sum((Vector(p) for p in obj.bound_box), Vector()) / 8
    obj.data.transform(Matrix.Translation(-c))
    obj.location = obj.location + obj.matrix_basis.to_3x3() @ c
    return obj


def dyn(obj, mass, **props):
    """Make a mesh a knockable physics prop: dyn_<name>, mass in kg, origin moved to the centre of mass.
    Optional shape="box" | "ball" | "hull" for its collider."""
    if not obj.name.startswith("dyn_"):
        obj.name = _name("dyn_" + obj.name)
        obj.data.name = obj.name
    origin_to_center(obj)
    return tag(obj, mass=float(mass), **props)


def join(objs, name, parent=None, **props):
    """Merge static meshes into one object (origin at the parent origin), keeping material slots.
    One glTF primitive per material. The source objects are gone afterwards."""
    objs = _as_list(objs)
    target = _obj(name, bpy.data.meshes.new(name), (0, 0, 0), (0, 0, 0), parent, props)
    bpy.context.view_layer.update()
    with bpy.context.temp_override(active_object=target, selected_objects=[target] + objs,
                                   selected_editable_objects=[target] + objs):
        bpy.ops.object.join()
    if target.data.materials and target.data.materials[0] is None:
        target.data.materials.pop(index=0)  # joining into an empty mesh leaves an empty first slot
    target.data.name = target.name
    return target


# ---------------------------------------------------------------- output

def check():
    """Raise ValueError if the scene breaks the naming and tagging contract."""
    bad = []
    num = (int, float)
    for o in bpy.context.scene.objects:
        n, p = o.name, o  # p[...] reads custom properties
        if not _NAME_RE.match(n):
            bad.append(f"{n}: name may only use A-Z a-z 0-9 _ -")
        if max(abs(s - 1.0) for s in o.scale) > 1e-5 and not n.startswith(("col_", "zone_")):
            bad.append(f"{n}: scale {tuple(round(s, 3) for s in o.scale)} is not 1 (build at real size)")
        if "cut" in p and p["cut"] not in CUTS:
            bad.append(f"{n}: cut '{p['cut']}' not in {CUTS}")
        if "floor" in p and not isinstance(p["floor"], int):
            bad.append(f"{n}: floor must be an int")
        if n.startswith("col_") and (o.type != "MESH" or p.get("shape") not in SHAPES):
            bad.append(f"{n}: needs a mesh and shape in {SHAPES}")
        if n.startswith("pt_") and not (isinstance(p.get("kind"), str) and isinstance(p.get("label"), str)
                                        and isinstance(p.get("radius"), num)):
            bad.append(f"{n}: needs kind (str), label (str), radius (float)")
        if n.startswith("light_") and not (re.match(r"^#[0-9a-f]{6}$", str(p.get("color", "")))
                                           and isinstance(p.get("radius"), num)
                                           and isinstance(p.get("intensity"), num) and p.get("flicker") in (0, 1)):
            bad.append(f"{n}: needs color (#rrggbb), radius, intensity, flicker (0 or 1)")
        if n.startswith("dyn_") and not (o.type == "MESH" and isinstance(p.get("mass"), num) and p["mass"] > 0):
            bad.append(f"{n}: needs a mesh and mass > 0 (use lib.dyn)")
        if n.startswith("sign_") and not (o.type == "MESH" and o.data.uv_layers):
            bad.append(f"{n}: needs a mesh with UVs (use lib.sign)")
        if o.type == "MESH":
            for m in o.data.materials:
                if m is None or m.name not in PALETTE:
                    bad.append(f"{n}: material '{m.name if m else None}' is not a PALETTE key")
    if bad:
        raise ValueError("contract check failed:\n  " + "\n  ".join(bad))


def export_glb(path, objects=None, draco=False):
    """Write a .glb (+Y up, custom properties as extras, no cameras, lights or animation).
    objects=None exports the whole scene; a list exports those objects and their descendants."""
    check()
    path = _path(path)
    if objects is not None:
        chosen = set()
        for o in _as_list(objects):
            chosen.add(o)
            chosen.update(o.children_recursive)
        for o in bpy.context.scene.objects:
            o.select_set(o in chosen)
    bpy.ops.export_scene.gltf(
        filepath=path, check_existing=False, export_format="GLB", use_selection=objects is not None,
        export_yup=True, export_extras=True, export_apply=True,
        export_materials="EXPORT", export_texcoords=True, export_normals=True, export_tangents=False,
        export_vertex_color="NONE", export_cameras=False, export_lights=False,
        export_animations=False, export_skins=False, export_morph=False,
        export_draco_mesh_compression_enable=draco)
    print(f"[lib] exported {path} ({os.path.getsize(path)} bytes)")
    return path


def save_blend(path):
    """Save the scene as a .blend (for opening in the Blender UI)."""
    path = _path(path)
    bpy.ops.wm.save_as_mainfile(filepath=path, check_existing=False)
    print(f"[lib] saved {path}")
    return path


def render_preview(path_prefix, views=("iso", "front", "side", "top"), size=(960, 720), focus=None, ink=0.0025):
    """Render <path_prefix>_<view>.png with Workbench: flat material colours, ink outline, indigo background.
    Orthographic, framed on everything renderable (col_/zone_ are skipped); the frame turns to portrait for
    tall assets. focus=((x, y, z), radius) frames that region instead (close-ups).
    ink = outline thickness as a fraction of the frame's longer side (0 = no outline). Returns the paths."""
    t0 = time.time()
    scene = bpy.context.scene
    bpy.context.view_layer.update()
    shown = [o for o in scene.objects if o.type == "MESH" and not o.hide_render]
    pts = [o.matrix_world @ v.co for o in shown for v in o.data.vertices]
    if not pts:
        raise ValueError("render_preview: nothing to render")
    if focus:
        mid, rad = Vector(focus[0]), focus[1]
        pts = [mid + Vector((x, y, z)) * rad for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    else:
        mid = Vector([(min(p[i] for p in pts) + max(p[i] for p in pts)) / 2 for i in range(3)])

    # ink outline = inverted hull: all meshes in one temp object, faces reversed, pushed out along the normals,
    # drawn black with back-face culling
    bm = bmesh.new()
    for o in shown:
        n = len(bm.verts)
        bm.from_mesh(o.data)
        bm.verts.ensure_lookup_table()
        bmesh.ops.transform(bm, matrix=o.matrix_world, verts=bm.verts[n:])
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    hull_me = bpy.data.meshes.new("_ink")
    bm.to_mesh(hull_me)
    bm.free()
    hull_me.materials.clear()
    black = bpy.data.materials.new("_ink")
    black.diffuse_color = (0.004, 0.004, 0.012, 1.0)
    hull_me.materials.append(black)
    hull = bpy.data.objects.new("_ink", hull_me)
    scene.collection.objects.link(hull)
    push = hull.modifiers.new("push", "DISPLACE")
    push.mid_level = 0.0

    cam_data = bpy.data.cameras.new("_preview")
    cam_data.type = "ORTHO"
    cam = bpy.data.objects.new("_preview", cam_data)
    scene.collection.objects.link(cam)
    old_cam, scene.camera = scene.camera, cam

    r = scene.render
    r.engine = "BLENDER_WORKBENCH"
    r.resolution_percentage = 100
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGB"
    r.dither_intensity = 0.0  # dither noise makes the PNGs 4x bigger
    r.film_transparent = False
    scene.view_settings.view_transform = "Standard"
    if scene.world is None:
        scene.world = bpy.data.worlds.new("preview_world")
    scene.world.color = _linear("#1b1a3a")[:3]
    sh = scene.display.shading
    sh.light = "STUDIO"
    sh.studio_light = "paint.sl"  # bright and even: colours stay close to the palette
    sh.color_type = "MATERIAL"
    sh.show_backface_culling = True
    sh.show_object_outline = False
    sh.show_cavity = True
    sh.cavity_type = "BOTH"
    sh.show_shadows = False
    sh.show_specular_highlight = False
    scene.display.render_aa = "8"

    paths = []
    for view in views:
        d = Vector(VIEWS[view]).normalized()
        # camera looks down its -Z; straight down needs no rotation (front of the asset at the bottom of the image)
        quat = Quaternion() if abs(d.x) + abs(d.y) < 1e-6 else d.to_track_quat("Z", "Y")
        inv = quat.to_matrix().inverted()
        local = [inv @ (p - mid) for p in pts]
        w = 2 * max(abs(p.x) for p in local)
        h = 2 * max(abs(p.y) for p in local)
        depth = max(abs(p.z) for p in local)
        long_, short = max(size), min(size)
        r.resolution_x, r.resolution_y = (long_, short) if w >= h else (short, long_)
        aspect = r.resolution_x / r.resolution_y
        # ortho_scale spans the longer side of the frame
        cam_data.ortho_scale = 1.1 * (max(w, h * aspect) if aspect >= 1 else max(h, w / aspect))
        push.strength = -ink * cam_data.ortho_scale  # normals point inwards after the flip
        hull.hide_render = ink <= 0
        cam.rotation_euler = quat.to_euler()
        cam.location = mid + d * (depth + 10.0)
        cam_data.clip_start, cam_data.clip_end = 0.1, 2 * depth + 20.0
        r.filepath = _path(f"{path_prefix}_{view}.png")
        bpy.ops.render.render(write_still=True)
        paths.append(r.filepath)

    scene.camera = old_cam
    for block, store in ((cam, bpy.data.objects), (hull, bpy.data.objects), (cam_data, bpy.data.cameras),
                         (hull_me, bpy.data.meshes), (black, bpy.data.materials)):
        store.remove(block)
    print(f"[lib] {len(paths)} previews in {time.time() - t0:.2f}s -> {path_prefix}_*.png")
    return paths


def finish(name, previews=True):
    """Standard ending: previews -> tools/blender/out/previews/<name>_*.png, GLB -> public/models/<name>.glb,
    .blend -> tools/blender/out/<name>.blend."""
    if previews:
        render_preview(f"tools/blender/out/previews/{name}")
    export_glb(f"public/models/{name}.glb")
    save_blend(f"tools/blender/out/{name}.blend")


# ---------------------------------------------------------------- self-check

def _selftest():
    """Every helper once, on an asymmetric scene, so inspect_glb can show the axis mapping and the extras."""
    reset()
    root = asset("selftest", kind="building")
    # asymmetric axis markers: 1 m to the front (-Y), 2 m east (+X), 3 m up (+Z)
    empty("axis_front", (0, -1, 0))
    empty("axis_east", (2, 0, 0))
    empty("axis_up", (0, 0, 3))
    wall_s = cut_tag(box("wall_s", (4, 0.2, 3), (0, -2, 0), mat="wall_pink"), 0, "s")
    cut_tag(box("wall_e", (0.2, 4, 3), (2, 0, 0), mat="wall_mint"), 0, "e")
    cut_tag(box("roof", (4.4, 4.4, 0.2), (0, 0, 3), mat="terracotta"), 0, "roof")
    drum = cyl("drum", 0.3, 0.8, (-1, -3, 0), sides=12, mat="tarp_blue")
    cone("cone", 0.3, 0.6, (1, -3, 0), mat="cloth_red", bevel=0)
    blob("bush", (1.0, 0.8, 0.7), (-3, 0, 0), mat="leaf_dark")
    extrude("arch", [(-0.5, 0), (0.5, 0), (0.5, 1.2), (0, 1.6), (-0.5, 1.2)], 0.2, (0, -2.2, 0), plane="xz",
            mat="cream")
    extrude("step", [(0, 0), (1, 0), (1, 0.5), (0, 0.5)], 0.15, (-0.5, -2.8, 0), mat="pavement")
    tube("pipe", [(2.2, -2, 0), (2.2, -2, 2.5), (2.2, 0, 3.0)], 0.05, sides=8, smooth=True, mat="steel")
    tube("wire", sag((-2, -2, 2.8), (2, -2, 2.8), 0.4), 0.015)
    box("glow_bulb", (0.3, 0.1, 0.3), (0, -2.15, 2.2), mat="amber_window", bevel=0.01)
    box("neon", (0.6, 0.05, 0.2), (-1.2, -2.15, 2.2), mat=emit("coral_neon", 6.0), bevel=0.01)
    sign("shop", (1.5, 0.5), (1.0, -2.11, 2.5))
    plane("decal", (1, 1), (0, -4, 0.01), mat="asphalt", facing="up")
    point("door", (0, -2.6, 0.5), "door", "Knock", 1.2, target="inside")
    light("bulb", (0, -2.4, 2.2), "amber_window", 5.0, 1.2, flicker=True)
    empty("spawn_cat", (0, -5, 0), rot=(0, 0, 180))
    cam("intro", (6, -8, 5), (0, 0, 1.5), fov=35)
    collider_box("wall_s", (4, 0.2, 3), (0, -2, 0))
    collider_box("ramp", (1, 2, 0.1), (3, -3, 0.5), rot=(20, 0, 0))
    collider(cyl("drum_hull", 0.3, 0.8, (-1, -3, 0), sides=8, bevel=0, mat=None), "hull")
    zone("room", (3.6, 3.6, 2.8), (0, 0, 0.1), floor=0, kind="room", room="kitchen")
    pot = dyn(join([cyl("pot_body", 0.15, 0.25, (-2, -3, 0), mat="terracotta"),
                    blob("pot_plant", (0.3, 0.3, 0.3), (-2, -3, 0.2), mat="leaf_light")], "pot"), mass=2.5,
              shape="hull")
    grp = empty("props")
    set_parent([drum, pot], grp)
    merged = join([wall_s, box("sill", (1, 0.3, 0.1), (0, -2.1, 1), mat="cream")], "wall_s_joined")
    cut_tag(merged, 0, "s")
    bad = box("scaled", (1, 1, 1), (5, 5, 0))  # object scale must be rejected by check()
    bad.scale = (2, 1, 1)
    try:
        check()
        raise AssertionError("check() accepted a scaled object")
    except ValueError:
        bpy.data.objects.remove(bad)
    assert mat("indigo") is mat("indigo") and mat("indigo").name == "indigo"
    assert all(abs(s - 1) < 1e-6 for o in bpy.context.scene.objects for s in o.scale)
    assert root.children and pot.name == "dyn_pot" and abs(pot["mass"] - 2.5) < 1e-9
    assert len(merged.data.materials) == 2, [m.name for m in merged.data.materials]
    render_preview("tools/blender/out/previews/selftest", views=("iso", "front"))
    export_glb("tools/blender/out/selftest.glb")
    export_glb("tools/blender/out/selftest_draco.glb", draco=True)
    export_glb("tools/blender/out/selftest_props.glb", objects=[grp])
    print("[lib] selftest OK")


if __name__ == "__main__":
    run(_selftest)
