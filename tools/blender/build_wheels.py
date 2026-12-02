"""Parked two-wheelers and the moving auto (CONTRACT 8.4): scooter (step-through on its centre stand, spare wheel on
the back), bike (commuter motorbike leaning on its side stand, a helmet on the mirror), cycle (black roadster with a
carrier and a milk can), auto_run (auto.glb's design with a seated driver and the wheels as nodes).

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_wheels.py -- [scooter] [bike] [cycle] [auto_run] [line]
No argument builds all four and the line-up. Writes public/models/<name>.glb, tools/blender/out/<name>.blend and
tools/blender/out/previews/<name>_*.png. Front faces -Y, origin on the ground under the middle.
"""
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402
import build_auto  # noqa: E402
from build_cars import col_preview  # noqa: E402

PREV = "tools/blender/out/previews/"
# same extra keys as build_cars.py, plus khaki for the auto driver's shirt
lib.PALETTE.update({"lamp_warm": "#fff0c8", "lamp_red": "#ff3b30", "chrome": "#d3dae2", "marigold": "#f08a1c",
                    "khaki": "#b8a46a"})
BODY = {"scooter": "#5fa8a0", "bike": "#b8322f", "cycle": "#2a2b36", "auto_run": "#2f7d4f"}  # default paint_body


def side(name, pts, width, mat, x=0.0, bevel=0.05):
    """Side profile (y, z) extruded across X, centred on x."""
    return lib.extrude(name, list(pts), width, (x, 0, 0), plane="xz", rot=(0, 0, 90), bevel=bevel, mat=mat)


def set_origin(obj, c):
    obj.data.transform(Matrix.Translation(-Vector(c)))
    obj.location = c
    return obj


def disc_wheel(x, y, r, w, hub="steel", z=None, axle="x"):
    """Chunky tyre + hub with a bar and a bolt on the outer face (the cars' wheel). axle "y" stands it facing back."""
    z = r - y * y / 56 if z is None else z  # sunk onto the R = 28 ground
    rot = (0, 90, 0) if axle == "x" else (90, 0, 0)
    o = Vector((1, 0, 0)) if axle == "x" else Vector((0, 1, 0))
    if axle == "x" and x < 0:
        o = -o
    c = Vector((x, y, z))
    face = c + o * (w / 2 + 0.02)
    bar = (0.03, r * 0.95, r * 0.2) if axle == "x" else (r * 0.95, 0.03, r * 0.2)
    bolt = (0.05, r * 0.22, r * 0.22) if axle == "x" else (r * 0.22, 0.05, r * 0.22)
    return [
        lib.cyl("tyre", r, w, c, rot=rot, sides=16, bevel=0.04, mat="plastic_black", anchor="center"),
        lib.cyl("hub", r * 0.55, w + 0.03, c, rot=rot, sides=10, bevel=0.02, mat=hub, anchor="center"),
        lib.box("hub_bar", bar, face, bevel=0.01, mat="plastic_black", anchor="center"),
        lib.blob("hub_bolt", bolt, face + o * 0.005 + Vector((0, 0, r * 0.32)), mat="cloth_red", anchor="center",
                 segments=8, rings=5),
    ]


def ring(name, y, z, r, rad, mat, a0=0, a1=360, n=20, x=0.0):
    """Circle (or arc a0..a1 degrees, 0 = toward +Y, 90 = up) of tube in the YZ plane."""
    pts = [(x, y + r * math.cos(math.radians(a)), z + r * math.sin(math.radians(a)))
           for a in (a0 + (a1 - a0) * i / n for i in range(n + 1))]
    return lib.tube(name, pts, rad, sides=6, mat=mat)


def statics(root):
    return [o for o in root.children if o.type == "MESH" and not o.name.startswith(lib.PREFIXES)]


def make_static(root, cols, lean=0.0):
    """Join everything into one plain node, body, with the col_ boxes beside it: parked for good, the cat can neither
    drag nor tip it (a scooter is far over the cat's push limit and must not slide about). Same cols as make_dyn."""
    obj = lib.join(statics(root), "body")
    if lean:
        obj.data.transform(Matrix.Rotation(math.radians(lean), 4, "Y"))
    for cid, size, c in cols:
        lib.collider_box(cid, size, c, anchor="center")
    return obj


def make_dyn(root, name, mass, cols, lean=0.0):
    """Join everything into dyn_<name> (lean: degrees about Y, + tips the top to +X), add the col_ boxes as its
    children. cols = [(id, size, centre)], upright: a leaning box would rest on an edge and topple at once."""
    obj = lib.join(statics(root), "dyn_" + name)
    if lean:
        obj.data.transform(Matrix.Rotation(math.radians(lean), 4, "Y"))
    lib.dyn(obj, mass)
    lib.set_parent([lib.collider_box(f"{name}_{cid}", size, c, anchor="center") for cid, size, c in cols], obj)
    return obj


# ---------------------------------------------------------------- scooter: classic step-through, 1.75 long

def build_scooter():
    root = bpy.data.objects["scooter"]
    r = 0.2
    disc_wheel(0, -0.6, r, 0.11)
    disc_wheel(0, 0.55, r, 0.11)
    # rear cowl over the engine and back wheel: a fat rounded shell
    lib.blob("cowl", (0.54, 0.84, 0.46), (0, 0.4, 0.53), mat="paint_body", anchor="center", segments=16, rings=10)
    lib.blob("cowl_trim", (0.56, 0.86, 0.035), (0, 0.4, 0.5), mat="chrome", anchor="center", segments=16, rings=4)
    # floorboard with rubber ribs, leg shield sweeping up to the handlebar
    lib.box("floor", (0.36, 0.62, 0.07), (0, -0.2, 0.2), bevel=0.025, mat="paint_body")
    for x in (-0.1, 0.0, 0.1):
        lib.box("rib", (0.03, 0.54, 0.02), (x, -0.2, 0.27), bevel=0.008, mat="plastic_black")
    side("shield", [(-0.43, 0.2), (-0.36, 0.2), (-0.44, 0.6), (-0.47, 0.92), (-0.55, 0.92), (-0.53, 0.6),
                    (-0.5, 0.3)], 0.46, "paint_body", bevel=0.03)
    lib.box("horn_grille", (0.12, 0.03, 0.1), (0, -0.55, 0.72), rot=(-8, 0, 0), bevel=0.012, mat="chrome",
            anchor="center")
    lib.tube("shield_edge", [(-0.23, -0.5, 0.22), (-0.24, -0.53, 0.6), (-0.24, -0.555, 0.92),
                             (0.24, -0.555, 0.92), (0.24, -0.53, 0.6), (0.23, -0.5, 0.22)], 0.018, mat="chrome")
    # front: mudguard, column, headset cowl with the lamp, handlebar, mirrors
    lib.blob("mudguard", (0.18, 0.36, 0.17), (0, -0.62, 0.36), mat="paint_body", anchor="center")
    lib.tube("column", [(0.06, -0.6, 0.2), (0.05, -0.56, 0.5), (0, -0.52, 0.95)], 0.03, mat="steel")
    lib.blob("headset", (0.44, 0.22, 0.15), (0, -0.53, 1.0), mat="paint_body", anchor="center")
    lib.cyl("lamp_rim", 0.075, 0.06, (0, -0.63, 1.0), rot=(90, 0, 0), sides=14, bevel=0.02, mat="chrome",
            anchor="center")
    lib.cyl("lamp", 0.055, 0.04, (0, -0.66, 1.0), rot=(90, 0, 0), sides=14, bevel=0.012, mat="cream",
            anchor="center")
    for sx in (-1, 1):
        lib.tube("grip", [(sx * 0.2, -0.53, 1.0), (sx * 0.34, -0.51, 0.99)], 0.026, mat="plastic_black")
        lib.tube("mirror_stalk", [(sx * 0.17, -0.52, 1.05), (sx * 0.26, -0.53, 1.2)], 0.012, mat="chrome")
        lib.blob("mirror", (0.1, 0.035, 0.08), (sx * 0.27, -0.53, 1.23), mat="chrome", anchor="center",
                 segments=8, rings=5)
    # nimbu-mirchi charm on a thread under the lamp: a lemon and three chillies
    lib.tube("thread", [(0, -0.65, 0.93), (0, -0.66, 0.84)], 0.01, mat="plastic_black")
    lib.blob("lemon", (0.05, 0.05, 0.06), (0, -0.66, 0.84), mat="auto_yellow", anchor="center", segments=8, rings=5)
    for i in (-1, 0, 1):
        lib.blob("chilli", (0.022, 0.022, 0.09), (i * 0.025, -0.66, 0.77), rot=(0, i * 15, 0), mat="leaf_light",
                 anchor="center", segments=6, rings=4)
    # seat, taillight, spare wheel on its carrier behind
    lib.blob("seat", (0.3, 0.6, 0.13), (0, 0.38, 0.79), mat="plastic_black", anchor="center")
    lib.box("taillight", (0.12, 0.05, 0.06), (0, 0.77, 0.64), rot=(-30, 0, 0), bevel=0.015, mat="cloth_red",
            anchor="center")
    for sx in (-1, 1):
        lib.tube("carrier", [(sx * 0.1, 0.66, 0.7), (sx * 0.1, 0.86, 0.66), (sx * 0.06, 0.86, 0.4)], 0.014,
                 mat="chrome")
    disc_wheel(0, 0.87, r, 0.1, hub="chrome", z=0.5, axle="y")
    # centre stand
    for sx in (-1, 1):
        lib.tube("stand", [(sx * 0.12, 0.05, 0.22), (sx * 0.14, 0.1, 0.02)], 0.018, mat="steel")
    lib.tube("stand_foot", [(-0.15, 0.1, 0.02), (0.15, 0.1, 0.02)], 0.018, mat="steel")
    make_static(root, [("frame", (0.5, 1.6, 0.72), (0, 0.05, 0.36)),
                       ("handlebar", (0.7, 0.24, 0.3), (0, -0.53, 1.05)),
                       ("seat", (0.32, 0.62, 0.12), (0, 0.38, 0.79))])


# ---------------------------------------------------------------- bike: commuter motorbike on its side stand, 2.0

def build_bike():
    root = bpy.data.objects["bike"]
    r, lean = 0.3, -7.0  # leans to its left (-X), onto the stand
    disc_wheel(0, -0.68, r, 0.1)
    disc_wheel(0, 0.68, r, 0.1)
    # front: fork, mudguard, lamp, handlebar, mirrors
    for sx in (-1, 1):
        lib.tube("fork", [(sx * 0.08, -0.68, 0.3), (sx * 0.08, -0.52, 0.94)], 0.028, mat="chrome")
    ring("mudguard_f", -0.68, 0.3, 0.36, 0.035, "paint_body", 20, 140, n=10)
    lib.cyl("lamp_rim", 0.1, 0.08, (0, -0.62, 0.94), rot=(90, 0, 0), sides=14, bevel=0.02, mat="chrome",
            anchor="center")
    lib.cyl("lamp", 0.075, 0.04, (0, -0.665, 0.94), rot=(90, 0, 0), sides=14, bevel=0.012, mat="cream",
            anchor="center")
    lib.blob("visor", (0.26, 0.14, 0.12), (0, -0.58, 1.04), mat="paint_body", anchor="center", segments=10, rings=6)
    lib.tube("handlebar", [(-0.36, -0.42, 1.08), (-0.2, -0.48, 1.06), (0.2, -0.48, 1.06), (0.36, -0.42, 1.08)],
             0.02, smooth=True, mat="steel")
    for sx in (-1, 1):
        lib.tube("grip", [(sx * 0.3, -0.44, 1.075), (sx * 0.4, -0.41, 1.08)], 0.026, mat="plastic_black")
        lib.tube("mirror_stalk", [(sx * 0.24, -0.47, 1.07), (sx * 0.3, -0.46, 1.27)], 0.012, mat="steel")
    lib.blob("mirror", (0.12, 0.04, 0.09), (0.31, -0.46, 1.3), mat="plastic_black", anchor="center",
             segments=8, rings=5)
    # helmet sitting over the left mirror, strap hanging down
    lib.blob("helmet", (0.27, 0.3, 0.25), (-0.31, -0.46, 1.32), mat="cloth_red", anchor="center")
    lib.blob("helmet_visor", (0.2, 0.08, 0.1), (-0.31, -0.6, 1.3), mat="plastic_black", anchor="center",
             segments=10, rings=6)
    lib.blob("helmet_stripe", (0.06, 0.31, 0.26), (-0.31, -0.46, 1.32), mat="cream", anchor="center")
    for sx in (-1, 1):
        lib.tube("strap", [(-0.31 + sx * 0.11, -0.44, 1.24), (-0.31 + sx * 0.06, -0.43, 1.12),
                           (-0.31, -0.43, 1.08)], 0.01, mat="plastic_black")
    # tank with a cream stripe, seat, side panel, grab rail
    lib.blob("tank", (0.32, 0.56, 0.27), (0, -0.2, 0.88), mat="paint_body", anchor="center")
    for sx in (-1, 1):
        lib.blob("tank_stripe", (0.03, 0.34, 0.06), (sx * 0.15, -0.2, 0.88), mat="cream", anchor="center",
                 segments=8, rings=5)
    lib.blob("seat", (0.28, 0.72, 0.13), (0, 0.33, 0.87), mat="plastic_black", anchor="center")
    lib.box("side_panel", (0.3, 0.34, 0.22), (0, 0.22, 0.6), bevel=0.05, mat="paint_body")
    lib.tube("grab_rail", [(-0.14, 0.45, 0.86), (-0.15, 0.78, 0.84), (0.15, 0.78, 0.84), (0.14, 0.45, 0.86)], 0.016,
             mat="steel")
    # frame, engine with fins, exhaust and silencer on the right
    lib.tube("frame", [(0, -0.52, 0.92), (0, -0.1, 0.82), (0, 0.6, 0.76)], 0.035, mat="plastic_black")
    lib.tube("downtube", [(0, -0.5, 0.88), (0, -0.32, 0.38), (0, 0.05, 0.3)], 0.035, mat="plastic_black")
    lib.box("engine", (0.26, 0.38, 0.3), (0, -0.08, 0.3), bevel=0.06, mat="slate")
    for i in range(3):
        lib.box("fin", (0.3, 0.05, 0.04), (0, -0.2, 0.62 + i * 0.06 - 0.05), rot=(-20, 0, 0), bevel=0.01,
                mat="steel", anchor="center")
    lib.box("cylinder", (0.2, 0.2, 0.22), (0, -0.18, 0.62), rot=(-20, 0, 0), bevel=0.04, mat="slate",
            anchor="center")
    lib.cyl("clutch_cover", 0.12, 0.05, (-0.14, -0.04, 0.42), rot=(0, 90, 0), sides=12, bevel=0.02, mat="steel",
            anchor="center")
    lib.tube("exhaust", [(0.06, -0.3, 0.5), (0.14, -0.28, 0.26), (0.17, 0.0, 0.26), (0.18, 0.25, 0.32)], 0.03,
             smooth=True, mat="chrome")
    lib.cyl("silencer", 0.06, 0.48, (0.19, 0.48, 0.36), rot=(90, 0, 0), radius_top=0.05, sides=12, bevel=0.02,
            mat="chrome", anchor="center")
    # swingarm, shocks, chain guard, rear mudguard, taillight, plate
    for sx in (-1, 1):
        lib.tube("swingarm", [(sx * 0.09, 0.05, 0.36), (sx * 0.09, 0.68, 0.3)], 0.025, mat="plastic_black")
        lib.tube("shock", [(sx * 0.1, 0.64, 0.32), (sx * 0.11, 0.48, 0.76)], 0.03, mat="chrome")
        lib.box("footpeg", (0.1, 0.05, 0.04), (sx * 0.17, 0.08, 0.3), bevel=0.012, mat="plastic_black",
                anchor="center")
    lib.box("chain_guard", (0.04, 0.6, 0.1), (-0.11, 0.36, 0.33), rot=(-5, 0, 0), bevel=0.015, mat="plastic_black",
            anchor="center")
    ring("mudguard_b", 0.68, 0.3, 0.36, 0.035, "paint_body", 30, 160, n=10)
    lib.tube("tail_bracket", [(0, 0.82, 0.66), (0, 0.98, 0.66)], 0.02, mat="plastic_black")
    lib.box("taillight", (0.14, 0.06, 0.07), (0, 0.98, 0.72), bevel=0.02, mat="cloth_red", anchor="center")
    lib.box("plate", (0.2, 0.02, 0.12), (0, 0.98, 0.6), bevel=0.008, mat="auto_yellow", anchor="center")
    # side stand on the left; its foot computed so it touches the ground once the bike leans
    fx = -0.32
    fz = fx * math.sin(math.radians(lean)) / math.cos(math.radians(lean)) + 0.02
    lib.tube("side_stand", [(-0.1, 0.02, 0.32), (fx, 0.1, fz)], 0.018, mat="steel")
    lib.box("stand_foot", (0.06, 0.08, 0.02), (fx, 0.1, fz - 0.02), bevel=0.006, mat="steel")
    make_static(root, [("frame", (0.4, 1.9, 0.78), (0, 0.02, 0.39)),
                       ("handlebar", (0.82, 0.3, 0.42), (0, -0.46, 1.17)),
                       ("seat", (0.3, 0.72, 0.14), (0, 0.33, 0.85))], lean=lean)


# ---------------------------------------------------------------- cycle: black roadster with a milk can, 1.8

def bike_wheel(y, r):
    """Thin tyre, chrome rim, eight spokes, hub: a bicycle wheel, part of the dyn."""
    zc = r - y * y / 56
    ring("tyre", y, zc, r - 0.025, 0.028, "plastic_black", n=24)
    ring("rim", y, zc, r - 0.06, 0.018, "chrome", n=20)
    for k in range(8):
        a = math.radians(k * 45 + 10)
        lib.tube("spoke", [(0, y, zc), (0, y + (r - 0.06) * math.cos(a), zc + (r - 0.06) * math.sin(a))], 0.01,
                 sides=4, mat="chrome")
    lib.cyl("hub", 0.035, 0.12, (0, y, zc), rot=(0, 90, 0), sides=8, bevel=0.01, mat="chrome", anchor="center")


def build_cycle():
    root = bpy.data.objects["cycle"]
    r, fy, by = 0.35, -0.55, 0.55
    bike_wheel(fy, r)
    bike_wheel(by, r)
    bb, seat_top, head_lo, head_hi = (0, -0.02, 0.3), (0, 0.14, 0.84), (0, -0.4, 0.76), (0, -0.44, 0.9)
    T = "paint_body"
    lib.tube("seat_tube", [bb, seat_top], 0.025, mat=T)
    lib.tube("top_tube", [(0, -0.42, 0.84), (0, 0.13, 0.8)], 0.025, mat=T)
    lib.tube("down_tube", [head_lo, bb], 0.028, mat=T)
    lib.tube("head_tube", [head_lo, head_hi], 0.032, mat=T)
    for sx in (-1, 1):
        lib.tube("chain_stay", [(sx * 0.03, -0.02, 0.3), (sx * 0.06, by, r)], 0.018, mat=T)
        lib.tube("seat_stay", [(sx * 0.03, 0.13, 0.8), (sx * 0.06, by, r)], 0.016, mat=T)
        lib.tube("fork", [(sx * 0.05, fy, r), (sx * 0.05, -0.5, 0.6), (sx * 0.02, -0.41, 0.77)], 0.018, smooth=True,
                 mat=T)
    # pinstripe bands so the black frame reads
    for p in ((0, -0.28, 0.83), (0, -0.25, 0.6)):
        lib.blob("band", (0.065, 0.03, 0.065), p, mat="auto_yellow", anchor="center", segments=8, rings=5)
    # mudguards
    ring("guard_f", fy, r, r + 0.04, 0.028, T, 20, 160, n=10)
    ring("guard_b", by, r, r + 0.04, 0.028, T, 20, 170, n=10)
    # swept-back roadster handlebar, grips, bell, small lamp
    lib.tube("stem", [head_hi, (0, -0.46, 1.04)], 0.02, mat="chrome")
    lib.tube("handlebar", [(-0.3, -0.2, 1.04), (-0.28, -0.38, 1.07), (0, -0.47, 1.05), (0.28, -0.38, 1.07),
                           (0.3, -0.2, 1.04)], 0.018, smooth=True, mat="chrome")
    for sx in (-1, 1):
        lib.blob("grip", (0.06, 0.13, 0.06), (sx * 0.3, -0.18, 1.04), mat="wood_dark", anchor="center",
                 segments=8, rings=5)
    lib.blob("bell", (0.07, 0.07, 0.05), (0.18, -0.4, 1.09), mat="chrome", anchor="center", segments=10, rings=6)
    lib.cyl("lamp", 0.05, 0.08, (0, -0.52, 0.84), rot=(90, 0, 0), sides=10, bevel=0.015, mat="chrome",
            anchor="center")
    lib.cyl("lamp_lens", 0.035, 0.02, (0, -0.565, 0.84), rot=(90, 0, 0), sides=10, bevel=0.006, mat="cream",
            anchor="center")
    # sprung leather saddle
    lib.blob("saddle", (0.2, 0.3, 0.08), (0, 0.17, 0.93), mat="wood_dark", anchor="center")
    lib.tube("seat_post", [seat_top, (0, 0.15, 0.92)], 0.018, mat="chrome")
    for sx in (-1, 1):
        lib.tube("spring", [(sx * 0.06, 0.24, 0.84), (sx * 0.06, 0.24, 0.9)], 0.02, mat="chrome")
    # chainring, cranks, pedals, chain guard
    lib.cyl("chainring", 0.1, 0.025, (0.06, -0.02, 0.3), rot=(0, 90, 0), sides=12, bevel=0.006, mat="chrome",
            anchor="center")
    for sx, (dy, dz) in ((1, (0.1, -0.13)), (-1, (-0.1, 0.13))):
        end = (sx * 0.1, -0.02 + dy, 0.3 + dz)
        lib.tube("crank", [(sx * 0.08, -0.02, 0.3), end], 0.016, mat="chrome")
        lib.box("pedal", (0.1, 0.06, 0.03), (sx * 0.15, end[1], end[2]), bevel=0.008, mat="plastic_black",
                anchor="center")
    lib.box("chain_guard", (0.03, 0.62, 0.12), (0.09, 0.27, 0.32), rot=(4, 0, 0), bevel=0.012, mat=T,
            anchor="center")
    # rear carrier and the milk can tied on it
    for sx in (-1, 1):
        lib.tube("rack_rail", [(sx * 0.11, 0.24, 0.74), (sx * 0.11, 0.86, 0.74)], 0.014, mat="steel")
        lib.tube("rack_strut", [(sx * 0.11, 0.82, 0.74), (sx * 0.07, by, r)], 0.012, mat="steel")
    lib.tube("rack_front", [(-0.11, 0.24, 0.74), (0, 0.15, 0.78), (0.11, 0.24, 0.74)], 0.012, mat="steel")
    for y in (0.45, 0.7):
        lib.tube("rack_bar", [(-0.11, y, 0.74), (0.11, y, 0.74)], 0.012, mat="steel")
    cz = 0.75
    lib.cyl("can", 0.14, 0.3, (0, 0.6, cz), sides=14, bevel=0.03, mat="tin")
    lib.cyl("can_shoulder", 0.135, 0.08, (0, 0.6, cz + 0.3), radius_top=0.075, sides=14, bevel=0.01, mat="tin")
    lib.cyl("can_neck", 0.075, 0.05, (0, 0.6, cz + 0.38), sides=12, bevel=0.01, mat="tin")
    lib.cyl("can_lid", 0.085, 0.03, (0, 0.6, cz + 0.43), sides=12, bevel=0.01, mat="steel")
    lib.cyl("can_band", 0.148, 0.03, (0, 0.6, cz + 0.08), sides=14, bevel=0.0, mat="steel")
    lib.tube("rope", [(-0.11, 0.48, 0.74), (-0.145, 0.6, 0.9), (0, 0.75, 0.92), (0.145, 0.6, 0.9),
                      (0.11, 0.48, 0.74)], 0.014, smooth=True, mat="cloth_red")
    # roadster rear stand: two legs from the rear axle to a foot bar on the ground
    for sx in (-1, 1):
        lib.tube("stand", [(sx * 0.07, by, r), (sx * 0.11, by + 0.1, 0.02)], 0.016, mat="steel")
    lib.tube("stand_foot", [(-0.12, by + 0.1, 0.02), (0.12, by + 0.1, 0.02)], 0.016, mat="steel")
    dyn = make_dyn(root, "cycle", 12, [("frame", (0.16, 1.76, 0.86), (0, 0, 0.43)),
                                       ("handlebar", (0.66, 0.34, 0.14), (0, -0.33, 1.05)),
                                       ("can", (0.3, 0.6, 0.5), (0, 0.57, 0.97))])
    # the mouth of the can, under the lid: where the milk comes out when the cycle lies over (task props)
    lib.set_parent(lib.empty("spawn_milk", (0, 0.6, cz + 0.42)), dyn)


# ---------------------------------------------------------------- auto_run: auto.glb with a driver, wheels as nodes

def driver():
    """Seated driver, clay shapes: khaki shirt, dark trousers, hands on the handlebar grips."""
    for sx in (-1, 1):
        x = sx * 0.1
        lib.tube("thigh", [(x, -0.24, 0.85), (sx * 0.13, -0.6, 0.86)], 0.07, mat="navy")
        lib.tube("shin", [(sx * 0.13, -0.6, 0.86), (sx * 0.14, -0.66, 0.44)], 0.06, mat="navy")
        lib.blob("foot", (0.11, 0.2, 0.08), (sx * 0.14, -0.72, 0.37), mat="plastic_black")
        lib.tube("upper_arm", [(sx * 0.19, -0.27, 1.16), (sx * 0.25, -0.44, 1.0)], 0.055, mat="khaki")
        lib.tube("fore_arm", [(sx * 0.25, -0.44, 1.0), (sx * 0.31, -0.63, 1.06)], 0.045, mat="skin")
        lib.blob("hand", (0.08, 0.1, 0.08), (sx * 0.32, -0.64, 1.06), mat="skin", anchor="center", segments=8,
                 rings=5)
    lib.blob("hips", (0.32, 0.3, 0.16), (0, -0.28, 0.78), mat="navy")
    lib.blob("torso", (0.38, 0.27, 0.42), (0, -0.27, 1.03), mat="khaki", anchor="center")
    lib.blob("collar", (0.16, 0.1, 0.05), (0, -0.37, 1.2), mat="khaki", anchor="center", segments=8, rings=5)
    lib.blob("head", (0.2, 0.21, 0.22), (0, -0.3, 1.33), mat="skin", anchor="center")
    lib.blob("hair", (0.21, 0.2, 0.1), (0, -0.28, 1.4), mat="hair_black", anchor="center", segments=10, rings=6)
    lib.blob("moustache", (0.1, 0.03, 0.025), (0, -0.405, 1.3), mat="hair_black", anchor="center", segments=8,
             rings=4)
    lib.blob("nose", (0.035, 0.04, 0.045), (0, -0.405, 1.335), mat="skin", anchor="center", segments=6, rings=4)


def build_auto_run():
    root = bpy.data.objects["auto_run"]
    G = "paint_body"
    # front fork and mudguard
    for sx in (-1, 1):
        lib.tube("fork", [(sx * 0.09, -1.0, 0.21), (sx * 0.09, -0.97, 0.5)], 0.025, mat="steel")
    lib.blob("mudguard", (0.2, 0.52, 0.16), (0, -1.0, 0.36), mat=G)
    # cowl with the one headlamp (glow) and indicators
    side("cowl", [(-1.22, 0.45), (-1.3, 0.62), (-1.29, 0.82), (-1.2, 0.95), (-0.98, 0.99), (-0.74, 0.99),
                  (-0.72, 0.45)], 0.78, G, bevel=0.07)
    lib.cyl("headlight_rim", 0.11, 0.06, (0, -1.3, 0.74), rot=(90, 0, 0), sides=14, bevel=0.02, mat="steel",
            anchor="center")
    lib.cyl("glow_head", 0.08, 0.04, (0, -1.33, 0.74), rot=(90, 0, 0), sides=14, bevel=0.015, mat="lamp_warm",
            anchor="center")
    lib.box("cowl_stripe", (0.8, 0.5, 0.05), (0, -1.0, 0.86), bevel=0.02, mat="auto_yellow")
    for sx in (-1, 1):
        lib.blob("indicator", (0.07, 0.05, 0.05), (sx * 0.3, -1.27, 0.88), mat="wall_ochre", anchor="center",
                 segments=8, rings=5)
    # floor, driver's seat, driver
    lib.box("floor", (1.1, 1.0, 0.1), (0, -0.25, 0.32), bevel=0.03, mat="plastic_black")
    lib.box("seat_box", (0.5, 0.36, 0.3), (0, -0.3, 0.42), bevel=0.04, mat=G)
    lib.box("driver_seat", (0.58, 0.4, 0.1), (0, -0.3, 0.72), bevel=0.04, mat="plastic_black")
    driver()
    # windscreen, wiper, handlebar, meter
    lib.box("windscreen", (1.0, 0.03, 0.6), (0, -0.85, 0.97), rot=(-12, 0, 0), bevel=0.01, mat="glass")
    lib.tube("wiper", [(0.12, -0.885, 1.0), (-0.24, -0.83, 1.28)], 0.014, mat="plastic_black")
    lib.blob("wiper_pivot", (0.05, 0.04, 0.05), (0.12, -0.88, 1.0), mat="plastic_black", anchor="center",
             segments=8, rings=5)
    lib.tube("column", [(0, -0.78, 0.97), (0, -0.66, 1.08)], 0.03, mat="steel")
    lib.tube("handlebar", [(-0.32, -0.64, 1.06), (-0.2, -0.66, 1.1), (0.2, -0.66, 1.1), (0.32, -0.64, 1.06)],
             0.022, sides=8, smooth=True, mat="steel")
    lib.tube("meter_stalk", [(-0.5, -0.8, 1.1), (-0.6, -0.76, 1.1)], 0.018, mat="steel")
    lib.box("meter", (0.2, 0.12, 0.2), (-0.64, -0.74, 1.02), rot=(0, 0, -25), bevel=0.03, mat="plastic_black")
    lib.box("meter_face", (0.14, 0.02, 0.08), (-0.655, -0.805, 1.1), rot=(0, 0, -25), bevel=0.008,
            mat="cloth_red")
    lib.box("meter_flag", (0.04, 0.04, 0.14), (-0.62, -0.72, 1.22), bevel=0.012, mat="steel")
    # rear tub, bench, backrest, tail
    side("tub", [(-0.15, 0.32), (1.5, 0.32), (1.56, 0.45), (1.56, 0.62), (1.5, 0.66), (0.0, 0.66),
                 (-0.15, 0.5)], 1.3, G, bevel=0.06)
    lib.box("tub_stripe", (1.33, 1.5, 0.05), (0, 0.75, 0.48), bevel=0.02, mat="auto_yellow")
    lib.box("bench", (1.1, 0.5, 0.12), (0, 0.85, 0.66), bevel=0.05, mat="plastic_black")
    lib.box("backrest", (1.1, 0.12, 0.42), (0, 1.12, 0.78), rot=(-8, 0, 0), bevel=0.05, mat="plastic_black")
    lib.box("tail_plate", (0.4, 0.03, 0.13), (0, 1.575, 0.4), bevel=0.01, mat="auto_yellow")
    lib.join([lib.box("tl", (0.12, 0.04, 0.08), (sx * 0.5, 1.575, 0.52), bevel=0.015, mat="lamp_red")
              for sx in (-1, 1)], "glow_tail")
    # pillars, grab rails, hood
    for x, y, z0, z1 in ((-0.5, -0.84, 0.97, 1.56), (0.5, -0.84, 0.97, 1.56),
                         (-0.62, 0.05, 0.62, 1.56), (0.62, 0.05, 0.62, 1.56),
                         (-0.62, 1.22, 0.62, 1.56), (0.62, 1.22, 0.62, 1.56)):
        lib.tube("pillar", [(x, y, z0), (x, y, z1)], 0.025, mat="steel")
    for sx in (-1, 1):
        lib.tube("grab_rail", [(sx * 0.62, 0.05, 1.05), (sx * 0.62, 0.6, 1.08), (sx * 0.62, 1.22, 1.05)], 0.018,
                 mat="steel")
    side("hood", [(-0.97, 1.5), (-0.94, 1.6), (-0.78, 1.67), (-0.4, 1.7), (0.9, 1.71), (1.2, 1.67), (1.31, 1.58),
                  (1.31, 1.5), (0.0, 1.47)], 1.36, "auto_yellow", bevel=0.05)
    for y, z in ((-0.2, 1.685), (0.55, 1.695)):
        lib.box("hood_seam", (1.37, 0.05, 0.03), (0, y, z), bevel=0.012, mat="wall_ochre")
    lib.box("hood_back", (1.26, 0.06, 0.92), (0, 1.25, 0.64), bevel=0.03, mat="auto_yellow")
    lib.box("rear_window", (0.5, 0.02, 0.18), (0, 1.285, 1.25), bevel=0.01, mat="glass")
    for sx in (-1, 1):
        lib.cyl("flap_roll", 0.05, 1.05, (sx * 0.66, 0.65, 1.47), rot=(90, 0, 0), sides=8, bevel=0.015,
                mat="auto_yellow", anchor="center")
        for y in (0.3, 1.0):
            lib.cyl("flap_tie", 0.056, 0.03, (sx * 0.66, y, 1.47), rot=(90, 0, 0), sides=8, bevel=0.0,
                    mat="plastic_black", anchor="center")
    # wheels as nodes, origin at the centre, axle X (auto.glb's 0.21 radius), sunk onto the R = 28 ground
    r = 0.21
    for name, x, y in (("wheel_f", 0, -1.0), ("wheel_bl", -0.57, 0.85), ("wheel_br", 0.57, 0.85)):
        z = r - (x * x + y * y) / 56
        set_origin(lib.join(disc_wheel(x, y, r, 0.13, z=z), name), (x, y, z))
    lib.join([o for o in statics(root) if not o.name.startswith("wheel_")], "body")
    build_auto.cols()
    lib.light("head", (0, -1.35 - 2.2, 0.5), "#ffe9b0", radius=4.0, intensity=1.0)
    lib.render_preview(PREV + "auto_run_driver", views=("iso", "side"), focus=((0, -0.5, 1.0), 0.75))


BUILDERS = {"scooter": build_scooter, "bike": build_bike, "cycle": build_cycle, "auto_run": build_auto_run}


def build(name):
    lib.reset()
    lib.PALETTE["paint_body"] = BODY[name]
    lib.asset(name, kind="prop")
    if name == "auto_run":
        lib.emit("lamp_warm", 3.0)
        lib.emit("lamp_red", 2.5)
    BUILDERS[name]()
    lib.render_preview(PREV + name, views=("iso", "side", "front", "top"))
    col_preview(PREV + name + "_cols", views=("iso", "side"))
    lib.finish(name, previews=False)


def lineup():
    """The four with the parked auto, for scale."""
    lib.reset()
    x = 0.0
    for name, w in (("auto", 1.4), ("auto_run", 1.4), ("bike", 0.9), ("scooter", 0.7), ("cycle", 0.7)):
        with bpy.data.libraries.load(lib._path(f"tools/blender/out/{name}.blend")) as (src, dst):
            dst.objects = list(src.objects)
        for o in dst.objects:
            bpy.context.scene.collection.objects.link(o)
            if o.parent is None:
                o.location.x += x + w / 2
        x += w + 0.6
    lib.render_preview(PREV + "wheels_lineup", views=("iso", "side"), size=(1600, 720))


def main():
    args = lib.argv()
    keys = [a for a in args if a in BUILDERS] or ([] if args else list(BUILDERS))
    for k in keys:
        build(k)
    if not args or "line" in args:
        lineup()


lib.run(main)
