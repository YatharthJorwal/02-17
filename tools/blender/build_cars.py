"""Three cars that drive round the main street (CONTRACT 8.4): car_a a small rounded hatchback, car_b an old boxy
sedan with chrome bumpers and a roof carrier, car_c a three-wheeled goods tempo with sacks under a tarpaulin.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_cars.py -- [a] [b] [c] [line]
No argument builds all three and the line-up. Writes public/models/car_*.glb, tools/blender/out/car_*.blend and
tools/blender/out/previews/car_*.png. Front faces -Y, origin on the ground under the middle.
"""
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402

PREV = "tools/blender/out/previews/"
# extra colours (5): lamp lenses, chrome, jute sacks, marigold garland
lib.PALETTE.update({"lamp_warm": "#fff0c8", "lamp_red": "#ff3b30", "chrome": "#d3dae2", "jute": "#b39462",
                    "marigold": "#f08a1c"})
BODY = {"car_a": "#d0543f", "car_b": "#5f86b0", "car_c": "#e08a2e"}  # default paint_body; the engine repaints


def side(name, pts, width, mat, x=0.0, bevel=0.05):
    """Side profile (y, z) extruded across X, centred on x."""
    return lib.extrude(name, list(pts), width, (x, 0, 0), plane="xz", rot=(0, 0, 90), bevel=bevel, mat=mat)


def arch(cy, cz, r, rev=False, n=8):
    """Wheel-arch points (y, z) over a wheel at (cy, cz): from the back end of the arch round to the front."""
    pts = [(cy + r * math.cos(math.pi * i / n), cz + r * math.sin(math.pi * i / n)) for i in range(n + 1)]
    return pts[::-1] if rev else pts


def set_origin(obj, c):
    obj.data.transform(Matrix.Translation(-Vector(c)))
    obj.location = c
    return obj


def wheel(name, x, y, r, w, hub="steel"):
    """Tyre + hub cap with a bar and one bolt on the outer face, so the spin reads. Origin at the centre, axle X.
    Sunk by d^2/56 (d from the origin) so the tyre touches the ground of the R = 28 planet, not the flat plane."""
    out = 1 if x >= 0 else -1
    cz = r - (x * x + y * y) / 56
    parts = [
        lib.cyl("tyre", r, w, (x, y, cz), rot=(0, 90, 0), sides=16, bevel=0.05, mat="plastic_black", anchor="center"),
        lib.cyl("hub", r * 0.55, w + 0.03, (x, y, cz), rot=(0, 90, 0), sides=10, bevel=0.02, mat=hub,
                anchor="center"),
        lib.box("hub_bar", (0.03, r * 0.95, r * 0.2), (x + out * (w / 2 + 0.02), y, cz), bevel=0.01,
                mat="plastic_black", anchor="center"),
        lib.blob("hub_bolt", (0.05, r * 0.22, r * 0.22), (x + out * (w / 2 + 0.025), y, cz + r * 0.32),
                 mat="cloth_red", anchor="center", segments=8, rings=5),
    ]
    return set_origin(lib.join(parts, name), (x, y, cz))


def glow(name, parts):
    return lib.join(parts, name)


def col(name, y0, y1, top, w, z0=0.0, x=0.0):
    """Collider box spanning y0..y1 (Blender), from z0 up to top, w wide."""
    return lib.collider_box(name, (w, y1 - y0, top - z0), (x, (y0 + y1) / 2, z0))


def slope(name, a, b, w, thick=0.1):
    """Collider slab whose top face runs from (y, z) a to b. Keep it under 35 degrees (the walker stands on that) or
    over 50 (it slides off): in between the cat hangs on it, not grounded and unable to jump."""
    (y0, z0), (y1, z1) = a, b
    ang = math.atan2(z1 - z0, y1 - y0)
    c = ((y0 + y1) / 2 + math.sin(ang) * thick / 2, (z0 + z1) / 2 - math.cos(ang) * thick / 2)
    return lib.collider_box(name, (w, math.hypot(y1 - y0, z1 - z0), thick), (0, c[0], c[1]),
                            rot=(math.degrees(ang), 0, 0), anchor="center")


def col_preview(prefix, views=("iso",), **kw):
    """The col_ boxes drawn as magenta wireframe over the model: <prefix>_<view>.png. Temporary objects only."""
    wire = bpy.data.materials.new("_wire")
    wire.diffuse_color = (1.0, 0.05, 0.6, 1.0)
    tmp = []
    for o in [o for o in bpy.context.scene.objects if o.name.startswith("col_")]:
        c = bpy.data.objects.new("_wire", o.data.copy())
        c.data.materials.append(wire)
        bpy.context.scene.collection.objects.link(c)
        c.matrix_world = o.matrix_world.copy()
        c.modifiers.new("w", "WIREFRAME").thickness = 0.015
        tmp.append(c)
    sh = bpy.context.scene.display.shading
    sh.show_xray, sh.xray_alpha = True, 0.55  # see the boxes through the body
    lib.render_preview(prefix, views=views, **kw)
    sh.show_xray = False
    for c in tmp:
        me = c.data
        bpy.data.objects.remove(c)
        bpy.data.meshes.remove(me)
    bpy.data.materials.remove(wire)


def finish_car(name):
    """Join the static meshes into body, add the head light mark, previews, export. The builder made the col_ boxes:
    a few that follow the silhouette (bumpers, bonnet, windscreen, roof, boot) so the cat can walk the whole top."""
    root = bpy.data.objects[name]
    static = [o for o in root.children if o.type == "MESH" and not o.name.startswith(lib.PREFIXES)
              and not o.name.startswith("wheel_")]
    lib.join(static, "body")
    front = min(v.co.y for v in bpy.data.objects["body"].data.vertices)
    lib.light("head", (0, front - 2.2, 0.5), "#ffe9b0", radius=4.0, intensity=1.0)
    lib.render_preview(PREV + name, views=("iso", "side", "top", "front", "back"))
    col_preview(PREV + name + "_cols", views=("iso", "side"))
    lib.finish(name, previews=False)


def plate(y, z, mat, back=False):
    lib.plane("plate", (0.42, 0.13), (0, y, z), mat=mat, rot=(0, 0, 180) if back else (0, 0, 0))


# ---------------------------------------------------------------- car_a: rounded city hatchback, 3.3 x 1.5 x 1.45

def build_a():
    L, W, r = 3.3, 1.44, 0.32
    pts = [(-1.56, 0.24), (-1.61, 0.42), (-1.6, 0.66), (-1.5, 0.8), (-1.2, 0.86), (-0.78, 0.9), (1.5, 0.9),
           (1.6, 0.8), (1.62, 0.5), (1.56, 0.24), (1.46, 0.24)]
    pts += arch(1.05, 0.3, 0.41) + [(0.64, 0.24), (-0.64, 0.24)] + arch(-1.05, 0.3, 0.41) + [(-1.46, 0.24)]
    side("lower", pts, W, "paint_body", bevel=0.08)
    # dark glass greenhouse, body-colour roof and pillars over it
    side("glass", [(-0.8, 0.88), (-0.3, 1.36), (1.28, 1.36), (1.55, 0.88)], 1.3, "glass", bevel=0.04)
    lib.box("roof", (1.36, 1.68, 0.1), (0, 0.48, 1.35), bevel=0.045, mat="paint_body")
    for sx in (-1, 1):
        x = sx * 0.64
        lib.tube("pillar_a", [(x, -0.8, 0.88), (x, -0.32, 1.38)], 0.05, mat="paint_body")
        lib.tube("pillar_b", [(x, 0.42, 0.86), (x, 0.42, 1.38)], 0.05, mat="paint_body")
        lib.tube("pillar_c", [(x, 1.28, 1.38), (x, 1.57, 0.88)], 0.07, mat="paint_body")
        lib.blob("mirror", (0.14, 0.1, 0.1), (sx * 0.74, -0.62, 0.92), mat="paint_body", anchor="center",
                 segments=8, rings=5)
        lib.box("handle", (0.03, 0.14, 0.04), (sx * 0.725, 0.15, 0.76), bevel=0.01, mat="plastic_black")
    lib.tube("pillar_rear", [(-0.64, 1.57, 0.88), (0.64, 1.57, 0.88)], 0.05, mat="paint_body")
    # thick bumpers and a side rub strip in grey plastic
    lib.box("bumper", (1.5, 0.18, 0.22), (0, -1.56, 0.2), bevel=0.06, mat="slate")
    lib.box("bumper", (1.5, 0.3, 0.24), (0, 1.66, 0.2), bevel=0.06, mat="slate")
    lib.box("bumper_step", (0.9, 0.2, 0.025), (0, 1.72, 0.44), bevel=0.01, mat="plastic_black")
    lib.box("rub", (1.47, 1.1, 0.07), (0, 0, 0.5), bevel=0.03, mat="slate")
    lib.box("grille", (0.56, 0.06, 0.14), (0, -1.6, 0.47), bevel=0.03, mat="plastic_black")
    plate(-1.655, 0.21, "cream")
    plate(1.815, 0.3, "cream", back=True)
    glow("glow_head", [lib.blob("hl", (0.3, 0.12, 0.2), (sx * 0.47, -1.585, 0.66), mat="lamp_warm",
                                 anchor="center", segments=10, rings=6) for sx in (-1, 1)])
    glow("glow_tail", [lib.box("tl", (0.16, 0.08, 0.26), (sx * 0.6, 1.6, 0.55), bevel=0.03, mat="lamp_red")
                        for sx in (-1, 1)])
    # painted flourish on the hatch: a wave and three dots (a "horn please" mark, no words)
    lib.tube("flourish", [(-0.36, 1.625, 0.66), (-0.2, 1.625, 0.72), (-0.05, 1.625, 0.62), (0.1, 1.625, 0.72),
                          (0.25, 1.625, 0.62), (0.36, 1.625, 0.68)], 0.018, smooth=True, mat="auto_yellow")
    for i, x in enumerate((-0.2, 0.0, 0.2)):
        lib.blob("dot", (0.06, 0.03, 0.06), (x, 1.6, 0.8), mat=("auto_yellow", "lavender", "auto_yellow")[i],
                 anchor="center", segments=8, rings=5)
    for sx in (-1, 1):
        for sy in (-1, 1):
            wheel(f"wheel_{'f' if sy < 0 else 'b'}{'l' if sx < 0 else 'r'}", sx * 0.62, sy * 1.05, r, 0.24)
    col("bumper_f", -1.665, -1.6, 0.42, 1.5)
    col("nose", -1.6, -1.5, 0.74, 1.4)
    col("bonnet", -1.5, -0.78, 0.88, 1.44)
    col("body", -0.78, 1.55, 0.88, 1.44)
    col("tail", 1.55, 1.63, 0.8, 1.4)
    col("bumper_b", 1.63, 1.81, 0.465, 1.5)
    slope("windscreen", (-0.74, 0.86), (-0.32, 1.4), 1.3)  # 52 degrees: steeper than the glass, see slope()
    col("roof", -0.32, 1.3, 1.45, 1.36, z0=0.88)
    slope("hatch", (1.3, 1.36), (1.58, 0.86), 1.3)
    finish_car("car_a")


# ---------------------------------------------------------------- car_b: old boxy sedan, 3.9 x 1.55 x 1.4

def build_b():
    L, W, r = 3.9, 1.48, 0.33
    pts = [(-1.86, 0.26), (-1.88, 0.78), (-1.83, 0.82), (-0.72, 0.85), (0.98, 0.85), (1.83, 0.84), (1.88, 0.8),
           (1.86, 0.26), (1.67, 0.26)]
    pts += arch(1.25, 0.31, 0.42) + [(0.83, 0.26), (-0.83, 0.26)] + arch(-1.25, 0.31, 0.42) + [(-1.67, 0.26)]
    side("lower", pts, W, "paint_body", bevel=0.05)
    # tall boxy greenhouse
    side("glass", [(-0.76, 0.83), (-0.44, 1.24), (0.7, 1.24), (1.02, 0.83)], 1.36, "glass", bevel=0.03)
    lib.box("roof", (1.42, 1.22, 0.07), (0, 0.13, 1.22), bevel=0.03, mat="paint_body")
    for sx in (-1, 1):
        x = sx * 0.68
        lib.tube("pillar_a", [(x, -0.76, 0.85), (x, -0.46, 1.24)], 0.045, mat="paint_body")
        lib.tube("pillar_b", [(x, 0.14, 0.85), (x, 0.14, 1.23)], 0.05, mat="paint_body")
        lib.tube("pillar_c", [(x, 0.72, 1.24), (x, 1.02, 0.85)], 0.06, mat="paint_body")
        lib.tube("mirror_stalk", [(sx * 0.72, -0.6, 0.9), (sx * 0.82, -0.62, 1.0)], 0.015, mat="chrome")
        lib.blob("mirror", (0.08, 0.06, 0.1), (sx * 0.84, -0.62, 1.02), mat="chrome", anchor="center",
                 segments=8, rings=5)
        lib.box("trim", (0.03, 3.5, 0.05), (sx * 0.745, 0, 0.62), bevel=0.012, mat="chrome")
        lib.box("handle", (0.03, 0.12, 0.04), (sx * 0.75, -0.2, 0.74), bevel=0.01, mat="chrome")
        lib.box("handle", (0.03, 0.12, 0.04), (sx * 0.75, 0.5, 0.74), bevel=0.01, mat="chrome")
    lib.tube("pillar_rear", [(-0.68, 1.02, 0.85), (0.68, 1.02, 0.85)], 0.05, mat="paint_body")
    # roof carrier: four feet, two rails, three cross bars; a tied cloth bundle on it
    for sx in (-1, 1):
        for y in (-0.3, 0.6):
            lib.box("rack_foot", (0.06, 0.06, 0.06), (sx * 0.6, y, 1.28), bevel=0.01, mat="steel")
        lib.tube("rack_rail", [(sx * 0.6, -0.38, 1.34), (sx * 0.6, 0.68, 1.34)], 0.022, mat="steel")
    for y in (-0.3, 0.15, 0.6):
        lib.tube("rack_bar", [(-0.6, y, 1.34), (0.6, y, 1.34)], 0.018, mat="steel")
    lib.blob("bundle", (0.95, 0.7, 0.12), (0, 0.15, 1.27), mat="cream")
    for y in (-0.05, 0.35):
        lib.tube("rope", [(-0.56, y, 1.33), (-0.4, y, 1.37), (0.4, y, 1.37), (0.56, y, 1.33)], 0.018, smooth=True,
                 mat="wood_dark")
    # chrome bumpers, chrome grille surround, round lamps in chrome rims
    lib.box("bumper", (1.58, 0.14, 0.18), (0, -1.9, 0.24), bevel=0.05, mat="chrome")
    lib.box("bumper", (1.58, 0.14, 0.18), (0, 1.9, 0.24), bevel=0.05, mat="chrome")
    for sx in (-1, 1):
        lib.box("bumper_guard", (0.08, 0.08, 0.26), (sx * 0.38, -1.96, 0.2), bevel=0.03, mat="chrome")
    lib.box("grille_frame", (0.74, 0.05, 0.3), (0, -1.88, 0.42), bevel=0.03, mat="chrome")
    lib.box("grille", (0.64, 0.05, 0.22), (0, -1.9, 0.46), bevel=0.02, mat="plastic_black")
    for z in (0.52, 0.58):
        lib.box("grille_bar", (0.62, 0.04, 0.02), (0, -1.925, z), bevel=0.0, mat="chrome")
    heads = []
    for sx in (-1, 1):
        lib.cyl("lamp_rim", 0.14, 0.06, (sx * 0.55, -1.89, 0.62), rot=(90, 0, 0), sides=14, bevel=0.02,
                mat="chrome", anchor="center")
        heads.append(lib.cyl("hl", 0.11, 0.05, (sx * 0.55, -1.92, 0.62), rot=(90, 0, 0), sides=14, bevel=0.015,
                             mat="lamp_warm", anchor="center"))
    glow("glow_head", heads)
    glow("glow_tail", [lib.box("tl", (0.28, 0.06, 0.12), (sx * 0.56, 1.88, 0.64), bevel=0.02, mat="lamp_red")
                        for sx in (-1, 1)])
    plate(-1.975, 0.24, "cream")
    plate(1.975, 0.24, "cream", back=True)
    # marigold garland swung across the grille
    for i, p in enumerate(lib.sag((-0.5, -1.95, 0.68), (0.5, -1.95, 0.68), 0.14, n=10)):
        lib.blob("flower", (0.07, 0.07, 0.07), p, mat="cloth_red" if i % 3 == 1 else "marigold",
                 anchor="center", segments=8, rings=5)
    for sx in (-1, 1):
        for sy in (-1, 1):
            wheel(f"wheel_{'f' if sy < 0 else 'b'}{'l' if sx < 0 else 'r'}", sx * 0.64, sy * 1.25, r, 0.22,
                  hub="chrome")
    col("bumper_f", -1.97, -1.86, 0.42, 1.58)
    col("body", -1.86, 1.86, 0.85, 1.48)
    col("bumper_b", 1.86, 1.97, 0.42, 1.58)
    slope("windscreen", (-0.78, 0.84), (-0.46, 1.3), 1.36)
    col("roof", -0.46, 0.72, 1.37, 1.36, z0=0.85)
    slope("rear_window", (0.72, 1.3), (1.04, 0.84), 1.36)
    finish_car("car_b")


# ---------------------------------------------------------------- car_c: three-wheeled goods tempo, 3.2 x 1.4 x 1.7

def build_c():
    L, r = 3.2, 0.3
    # cab over the single front wheel
    pts = [(-1.6, 0.62), (-1.6, 1.0), (-1.56, 1.45), (-1.44, 1.63), (-1.18, 1.7), (-0.55, 1.7), (-0.55, 0.62)]
    side("cab", pts, 1.3, "paint_body", bevel=0.07)
    for sx in (-1, 1):
        lib.box("step", (0.22, 0.5, 0.06), (sx * 0.74, -0.95, 0.5), bevel=0.02, mat="plastic_black")
        lib.box("step_bracket", (0.05, 0.05, 0.28), (sx * 0.68, -0.95, 0.4), bevel=0.01, mat="steel")
    lib.box("windscreen", (1.08, 0.05, 0.42), (0, -1.6, 1.03), rot=(-6, 0, 0), bevel=0.02, mat="glass")
    side("cab_glass", [(-1.5, 1.06), (-1.47, 1.42), (-1.36, 1.56), (-0.68, 1.56), (-0.68, 1.06)], 1.33, "glass",
         bevel=0.02)
    lib.box("visor", (1.2, 0.12, 0.05), (0, -1.6, 1.5), bevel=0.02, mat="plastic_black")
    lib.box("cab_stripe", (1.33, 1.08, 0.06), (0, -1.07, 0.86), bevel=0.02, mat="cream")
    lib.box("bumper", (1.34, 0.26, 0.16), (0, -1.68, 0.5), bevel=0.05, mat="plastic_black")
    heads = []
    for sx in (-1, 1):
        lib.cyl("lamp_rim", 0.12, 0.06, (sx * 0.43, -1.605, 0.74), rot=(90, 0, 0), sides=14, bevel=0.02,
                mat="chrome", anchor="center")
        heads.append(lib.cyl("hl", 0.09, 0.05, (sx * 0.43, -1.635, 0.74), rot=(90, 0, 0), sides=14, bevel=0.015,
                             mat="lamp_warm", anchor="center"))
        lib.blob("mirror", (0.08, 0.06, 0.14), (sx * 0.74, -1.45, 1.2), mat="plastic_black", anchor="center",
                 segments=8, rings=5)
        lib.tube("mirror_stalk", [(sx * 0.63, -1.4, 1.2), (sx * 0.72, -1.45, 1.2)], 0.015, mat="steel")
        lib.box("handle", (0.03, 0.12, 0.04), (sx * 0.655, -0.8, 0.98), bevel=0.01, mat="plastic_black")
    glow("glow_head", heads)
    plate(-1.815, 0.58, "auto_yellow")
    # load bed: chassis, wooden floor, painted side boards, a taller head board behind the cab
    lib.box("chassis", (0.9, 2.15, 0.16), (0, 0.5, 0.42), bevel=0.03, mat="plastic_black")
    lib.box("bed_floor", (1.4, 2.12, 0.08), (0, 0.52, 0.62), bevel=0.02, mat="wood_light")
    for sx in (-1, 1):
        lib.box("board", (0.07, 2.12, 0.4), (sx * 0.665, 0.52, 0.7), bevel=0.02, mat="paint_body")
        lib.box("board_rail", (0.09, 2.14, 0.06), (sx * 0.665, 0.52, 1.08), bevel=0.02, mat="wood_dark")
        lib.box("mudguard", (0.28, 0.6, 0.06), (sx * 0.58, 1.0, 0.6), bevel=0.02, mat="plastic_black")
    lib.box("head_board", (1.4, 0.07, 0.75), (0, -0.5, 0.7), bevel=0.02, mat="paint_body")
    lib.box("tailgate", (1.4, 0.07, 0.4), (0, 1.55, 0.7), bevel=0.02, mat="paint_body")
    lib.box("tail_rail", (1.42, 0.09, 0.06), (0, 1.55, 1.08), bevel=0.02, mat="wood_dark")
    # footboard under the tailgate, on two brackets off the chassis
    lib.box("rear_step", (1.1, 0.24, 0.06), (0, 1.72, 0.5), bevel=0.02, mat="plastic_black")
    for sx in (-1, 1):
        lib.tube("step_bracket", [(sx * 0.4, 1.5, 0.46), (sx * 0.4, 1.76, 0.52)], 0.025, mat="steel")
    # sacks: two rows under a blue tarpaulin roped down, three loose at the back, one standing
    lib.blob("tarp", (1.36, 1.1, 0.62), (0, -0.0, 0.62), mat="tarp_blue", segments=14, rings=8)
    for y in (-0.25, 0.2):
        lib.tube("rope", [(-0.66, y, 1.08), (-0.45, y, 1.2), (0.45, y, 1.2), (0.66, y, 1.08)], 0.02, smooth=True,
                 mat="wood_dark")
    for x, y, rot in ((-0.33, 0.8, 8), (0.32, 0.85, -6), (0.0, 1.22, 85)):
        lib.blob("sack", (0.58, 0.38, 0.3), (x, y, 0.68), rot=(0, 0, rot), mat="jute")
    lib.blob("sack", (0.38, 0.32, 0.55), (0.35, 1.25, 0.68), mat="jute")
    lib.blob("sack_tie", (0.16, 0.14, 0.1), (0.35, 1.25, 1.2), mat="wood_dark", segments=8, rings=5)
    # tailgate: red lamps, yellow plate, painted flourish (a fan of petals over a stripe, no words)
    glow("glow_tail", [lib.box("tl", (0.16, 0.06, 0.1), (sx * 0.56, 1.6, 0.78), bevel=0.02, mat="lamp_red")
                        for sx in (-1, 1)])
    plate(1.595, 0.86, "auto_yellow", back=True)
    lib.box("tail_stripe", (1.2, 0.02, 0.05), (0, 1.59, 1.0), bevel=0.0, mat="cream")
    for i, a in enumerate((-50, -25, 0, 25, 50)):
        x, z = 0.2 * math.sin(math.radians(a)), 0.9 + 0.06 * math.cos(math.radians(a))
        lib.blob("petal", (0.06, 0.03, 0.1), (x, 1.6, z), rot=(0, a, 0),
                 mat="auto_green" if i % 2 else "cloth_red", anchor="center", segments=8, rings=5)
    # front fork and mudguard over the single wheel
    for sx in (-1, 1):
        lib.tube("fork", [(sx * 0.13, -1.12, 0.3), (sx * 0.13, -1.1, 0.62)], 0.03, mat="steel")
    wheel("wheel_f", 0, -1.12, r, 0.2)
    for sx in (-1, 1):
        wheel(f"wheel_b{'l' if sx < 0 else 'r'}", sx * 0.58, 1.0, r, 0.2)
    col("bumper_f", -1.81, -1.6, 0.66, 1.34)
    col("nose", -1.6, -1.44, 1.5, 1.3)
    col("cab", -1.44, -0.55, 1.7, 1.3)
    for sx, s in ((-1, "l"), (1, "r")):
        col("step_" + s, -1.2, -0.7, 0.56, 0.22, z0=0.4, x=sx * 0.74)
        col("board_" + s, -0.46, 1.59, 1.14, 0.09, x=sx * 0.665)
    col("head_board", -0.55, -0.46, 1.45, 1.4)
    col("bed", -0.46, 1.51, 1.0, 1.24)
    col("tailgate", 1.51, 1.59, 1.14, 1.42)
    col("tarp", -0.46, 0.5, 1.2, 1.2, z0=0.9)
    col("sack", 1.09, 1.41, 1.2, 0.38, z0=0.9, x=0.35)
    col("rear_step", 1.59, 1.84, 0.56, 1.1, z0=0.4)
    finish_car("car_c")


BUILDERS = {"a": build_a, "b": build_b, "c": build_c}


def build(key):
    name = "car_" + key
    lib.reset()
    lib.PALETTE["paint_body"] = BODY[name]
    lib.asset(name, kind="prop")
    lib.emit("lamp_warm", 3.0)
    lib.emit("lamp_red", 2.5)
    BUILDERS[key]()


def lineup():
    """The three cars in a row with the parked auto beside them, for scale."""
    lib.reset()
    x = 0.0
    for name, w in (("auto", 1.4), ("car_a", 1.5), ("car_b", 1.55), ("car_c", 1.4)):
        with bpy.data.libraries.load(lib._path(f"tools/blender/out/{name}.blend")) as (src, dst):
            dst.objects = list(src.objects)
        for o in dst.objects:
            bpy.context.scene.collection.objects.link(o)
            if o.parent is None:
                o.location.x += x + w / 2
        x += w + 0.8
    lib.render_preview(PREV + "cars_lineup", views=("iso", "front"), size=(1600, 720))


def main():
    args = lib.argv()
    keys = [a for a in args if a in BUILDERS] or ([] if args else list(BUILDERS))
    for k in keys:
        build(k)
    if not args or "line" in args:
        lineup()


if __name__ == "__main__":
    lib.run(main)
