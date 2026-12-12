"""Five filler buildings that line the streets: shells only, closed doors and shutters, no rooms.
Spec: docs/CONTRACT.md 4.6 and docs/progress/fillers.md. Blender frame: x east, y north, front -Y,
origin at the centre of the footprint on the ground. Same street as build_home.py: its wall, window,
parapet and roof-clutter helpers are copied here (not imported) and parameterised.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_fillers.py -- [a b c d e] [line]
No argument builds all five and the line-up. `line` alone re-renders the line-up from the saved .blend files.
Writes public/models/filler_<x>.glb, tools/blender/out/filler_<x>.blend, tools/blender/out/previews/filler*.png.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402
import bpy  # noqa: E402

B = []  # pieces of the current building's body, joined at the end
F = {}  # the current wall faces: w, e (x) and s, n (y)
SHADE = 0.28  # chhajja depth (home uses 0.34; a little less keeps the footprints honest)
GLOW = None  # the amber_window material, glowing (one strength per file)


def bx(x0, x1, y0, y1, z0, z1, m, bevel=None):
    if bevel is not None and bevel <= 0.015:  # a bevelled box costs ~108 tris, a plain one 12: tiny bevels go
        bevel = 0
    o = lib.box("p", (x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, z0), bevel=bevel, mat=m)
    B.append(o)
    return o


def add(o):
    B.append(o)
    return o


def col(name, x0, x1, y0, y1, z0, z1):
    return lib.collider_box(name, (x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, z0))


def faces(x0, x1, y0, y1):
    F.update(w=x0, e=x1, s=y0, n=y1)


def face_box(face, d0, d1, u0, u1, z0, z1, m, bevel=None):
    """Box on the outside of a wall face: d = distance out from the face, u = along it."""
    if face == "s":
        return bx(u0, u1, F["s"] - d1, F["s"] - d0, z0, z1, m, bevel)
    if face == "n":
        return bx(u0, u1, F["n"] + d0, F["n"] + d1, z0, z1, m, bevel)
    if face == "e":
        return bx(F["e"] + d0, F["e"] + d1, u0, u1, z0, z1, m, bevel)
    return bx(F["w"] - d1, F["w"] - d0, u0, u1, z0, z1, m, bevel)


_curtains = iter(["cloth_red", "plum", "wall_ochre", "tarp_blue"] * 20)


def window(face, u, zb, w, h, lit, shade=SHADE):
    """Delhi window (as in build_home): pane, cream frame, sill, chhajja sunshade, black grille."""
    u0, u1, zt = u - w / 2, u + w / 2, zb + h
    face_box(face, 0, 0.03, u0, u1, zb, zt, GLOW if lit else "navy", 0.005)
    if lit:  # a curtain drawn over part of the glow
        side = u0 if (int(abs(u) * 10 + zb) % 2) else u1 - w * 0.32
        face_box(face, 0.03, 0.045, side, side + w * 0.32, zb + 0.04, zt - 0.03, next(_curtains), 0.005)
    face_box(face, 0, 0.07, u0 - 0.07, u0, zb, zt, "cream", 0.015)
    face_box(face, 0, 0.07, u1, u1 + 0.07, zb, zt, "cream", 0.015)
    face_box(face, 0, 0.07, u0 - 0.07, u1 + 0.07, zt, zt + 0.07, "cream", 0.015)
    face_box(face, 0, 0.14, u0 - 0.12, u1 + 0.12, zb - 0.08, zb, "concrete", 0)
    if shade:
        face_box(face, 0, shade, u0 - 0.18, u1 + 0.18, zt + 0.2, zt + 0.28, "cream", 0.025)
    n = max(2, round(w / 0.3))
    for i in range(1, n):
        uu = u0 + i * w / n
        face_box(face, 0.08, 0.105, uu - 0.012, uu + 0.012, zb, zt, "plastic_black", 0)
    face_box(face, 0.08, 0.11, u0, u1, zb + h / 2 - 0.015, zb + h / 2 + 0.015, "plastic_black", 0)


def door(x0, x1, z0, h, leaf="wood_light", lock=True):
    """Closed door on the south face: dark frame, leaf with two raised panels, knob, padlock."""
    y = F["s"]
    bx(x0 - 0.07, x0, y - 0.07, y, z0, z0 + h + 0.07, "wood_dark", 0.015)
    bx(x1, x1 + 0.07, y - 0.07, y, z0, z0 + h + 0.07, "wood_dark", 0.015)
    bx(x0 - 0.07, x1 + 0.07, y - 0.07, y, z0 + h, z0 + h + 0.08, "wood_dark", 0.015)
    bx(x0, x1, y - 0.04, y, z0, z0 + h, leaf, 0.015)
    for zz in (z0 + 0.2, z0 + h * 0.55):
        bx(x0 + 0.1, x1 - 0.1, y - 0.065, y - 0.04, zz, zz + h * 0.35, leaf, 0.012)
    add(lib.blob("knob", (0.06, 0.06, 0.06), (x1 - 0.12, y - 0.07, z0 + 1.0), mat="steel", anchor="center",
                 segments=8, rings=6))
    if lock:
        bx(x1 - 0.17, x1 - 0.07, y - 0.1, y - 0.035, z0 + 0.86, z0 + 0.96, "auto_yellow", 0.012)


def plinth(x0, x1, y0, y1, top=0.10):
    """Raised plinth with the foundation skirt down to z = -1.0 (the ground curves away)."""
    bx(x0, x1, y0, y1, -1.0, top, "slate", 0.04)


def band(x0, x1, y0, y1, m, z0=0.10, z1=0.9):
    """The darker painted dado at the bottom of a Delhi house."""
    bx(x0 - 0.02, x1 + 0.02, y0 - 0.02, y1 + 0.02, z0, z1, m, 0.02)


def slab_band(x0, x1, y0, y1, z=2.88):
    bx(x0 - 0.07, x1 + 0.07, y0 - 0.07, y1 + 0.07, z, z + 0.26, "cream", 0.02)


def roof(x0, x1, y0, y1, z, wall, h=0.75):
    """Roof deck, parapet and its cream coping."""
    bx(x0 + 0.2, x1 - 0.2, y0 + 0.2, y1 - 0.2, z - 0.02, z + 0.02, "concrete", 0.01)
    for a0, a1, b0, b1 in ((x0, x1, y0, y0 + 0.2), (x0, x1, y1 - 0.2, y1), (x0, x0 + 0.2, y0 + 0.2, y1 - 0.2),
                           (x1 - 0.2, x1, y0 + 0.2, y1 - 0.2)):
        bx(a0, a1, b0, b1, z, z + h, wall)
    for a0, a1, b0, b1 in ((x0 - 0.06, x1 + 0.06, y0 - 0.06, y0 + 0.26), (x0 - 0.06, x1 + 0.06, y1 - 0.26, y1 + 0.06),
                           (x0 - 0.06, x0 + 0.26, y0 + 0.26, y1 - 0.26), (x1 - 0.26, x1 + 0.06, y0 + 0.26, y1 - 0.26)):
        bx(a0, a1, b0, b1, z + h, z + h + 0.1, "cream", 0.02)


# ---------------------------------------------------------------- roof clutter


def tank(tx, ty, z, s=1.0):
    """Black plastic water tank on a steel stand."""
    for dx in (-0.4 * s, 0.4 * s):
        for dy in (-0.4 * s, 0.4 * s):
            bx(tx + dx - 0.04, tx + dx + 0.04, ty + dy - 0.04, ty + dy + 0.04, z, z + 0.6, "steel", 0.01)
    bx(tx - 0.55 * s, tx + 0.55 * s, ty - 0.55 * s, ty + 0.55 * s, z + 0.6, z + 0.66, "steel", 0.015)
    r, hh, z1 = 0.5 * s, 0.85 * s, z + 0.66
    add(lib.cyl("tank", r, hh, (tx, ty, z1), sides=14, mat="plastic_black", bevel=0.04))
    for k in (0.25, 0.6):
        add(lib.cyl("rib", r + 0.025, 0.05, (tx, ty, z1 + hh * k), sides=14, mat="plastic_black", bevel=0.015))
    add(lib.blob("tank_top", (2 * r, 2 * r, 0.26 * s), (tx, ty, z1 + hh), mat="plastic_black", anchor="center",
                 segments=14, rings=6))
    add(lib.cyl("lid", 0.15 * s, 0.08, (tx, ty, z1 + hh + 0.1 * s), mat="plastic_black", bevel=0.02))
    add(lib.tube("tank_pipe", [(tx - 0.35 * s, ty - 0.3 * s, z1 + 0.1), (tx - 0.8 * s, ty - 0.3 * s, z + 0.5),
                               (tx - 0.8 * s, ty - 0.3 * s, z + 0.02)], 0.035, smooth=True, mat="cream"))


def dish(x, y, z, yaw=-20):
    add(lib.tube("dish_pole", [(x, y, z), (x, y, z + 0.5)], 0.03, mat="steel"))
    add(lib.blob("dish", (0.7, 0.7, 0.15), (x, y - 0.12, z + 0.6), rot=(60, 0, yaw), mat="tin", anchor="center",
                 segments=12, rings=6))
    add(lib.blob("lnb", (0.08, 0.1, 0.08), (x + 0.1, y - 0.5, z + 0.68), mat="plastic_black", anchor="center",
                 segments=6, rings=4))
    add(lib.tube("dish_arm", [(x, y - 0.12, z + 0.6), (x + 0.1, y - 0.47, z + 0.67)], 0.015, mat="steel"))
    add(lib.tube("dish_stub", [(x, y, z + 0.45), (x, y - 0.12, z + 0.6)], 0.025, mat="steel"))  # pole to dish


def clothesline(xa, xb, y, z, clothes):
    for x in (xa, xb):
        add(lib.tube("cl_pole", [(x, y, z), (x, y, z + 1.4)], 0.03, mat="steel"))
        add(lib.tube("cl_bar", [(x, y - 0.25, z + 1.4), (x, y + 0.25, z + 1.4)], 0.025, mat="steel"))
    top = z + 1.38
    for yy in (y - 0.2, y + 0.2):
        add(lib.tube("cl_line", lib.sag((xa, yy, top), (xb, yy, top), 0.2), 0.008, sides=4, mat="cream"))
    for i, (t, w, h, m) in enumerate(clothes):
        x, yy = xa + (xb - xa) * t, y - 0.2 if i % 2 == 0 else y + 0.2
        zz = top - 0.2 * 4 * t * (1 - t)
        bx(x - w / 2, x + w / 2, yy - 0.02, yy + 0.02, zz - h, zz + 0.01, m, 0.012)


def coop(x, y, z):
    """Pigeon coop: a wooden box on legs, barred front, tin roof, two pigeons."""
    for dx in (-0.45, 0.45):
        for dy in (-0.3, 0.3):
            bx(x + dx - 0.035, x + dx + 0.035, y + dy - 0.035, y + dy + 0.035, z, z + 0.5, "wood_dark", 0.01)
    bx(x - 0.55, x + 0.55, y - 0.38, y + 0.38, z + 0.5, z + 1.15, "wood_light", 0.03)
    bx(x - 0.45, x + 0.45, y - 0.4, y - 0.38, z + 0.6, z + 1.05, "plastic_black", 0.005)
    for i in range(7):
        xx = x - 0.39 + i * 0.13
        bx(xx - 0.012, xx + 0.012, y - 0.43, y - 0.4, z + 0.6, z + 1.05, "steel", 0)
    add(lib.box("coop_roof", (1.3, 1.0, 0.05), (x, y, z + 1.22), rot=(-10, 0, 0), anchor="center", mat="tin",
                bevel=0.015))
    for dx, yaw in ((-0.25, 30), (0.2, -60)):
        add(lib.blob("pigeon", (0.14, 0.24, 0.13), (x + dx, y, z + 1.25), rot=(0, 0, yaw), mat="slate",
                     segments=8, rings=6))
        add(lib.blob("pigeon_head", (0.08, 0.08, 0.08), (x + dx + 0.05 * math.sin(math.radians(-yaw)),
                                                         y - 0.1 * math.cos(math.radians(yaw)), z + 1.36),
                     mat="slate", anchor="center", segments=8, rings=4))


def solar(x, y, z):
    """Solar water heater: a tilted panel facing the street, a cream drum along its top."""
    for dx in (-0.7, 0.7):
        bx(x + dx - 0.03, x + dx + 0.03, y - 0.5, y - 0.44, z, z + 0.3, "steel", 0.01)
        bx(x + dx - 0.03, x + dx + 0.03, y + 0.4, y + 0.46, z, z + 1.0, "steel", 0.01)
    add(lib.box("panel", (1.6, 1.2, 0.06), (x, y - 0.02, z + 0.62), rot=(32, 0, 0), anchor="center", mat="navy",
                bevel=0.015))
    for k in range(5):
        add(lib.box("tube", (0.05, 1.12, 0.03), (x - 0.6 + k * 0.3, y - 0.04, z + 0.66), rot=(32, 0, 0),
                    anchor="center", mat="glass", bevel=0))
    add(lib.cyl("drum", 0.2, 1.7, (x, y + 0.5, z + 1.12), rot=(0, 90, 0), anchor="center", mat="cream", sides=12,
                bevel=0.04))


def crates(x, y, z):
    """Stacked plastic and wooden crates."""
    for dx, dy, lv, m in ((0, 0, 0, "cloth_red"), (0.52, 0.05, 0, "auto_yellow"), (0.02, 0.02, 1, "tarp_blue"),
                          (0.26, -0.5, 0, "wood_light"), (0.5, 0.0, 1, "cloth_red"), (0.1, 0.0, 2, "auto_yellow")):
        cx, cy, cz = x + dx, y + dy, z + lv * 0.36
        bx(cx - 0.25, cx + 0.25, cy - 0.2, cy + 0.2, cz, cz + 0.37, m, 0.03)
        bx(cx - 0.18, cx + 0.18, cy - 0.205, cy - 0.2, cz + 0.2, cz + 0.27, "plastic_black", 0.005)  # hand hole


def ac(x, z):
    """Split AC outdoor unit on the south face (as in build_home)."""
    y = F["s"]
    bx(x - 0.45, x + 0.45, y - 0.38, y, z, z + 0.55, "cream", 0.04)
    add(lib.cyl("ac_fan", 0.2, 0.03, (x + 0.1, y - 0.38, z + 0.27), rot=(90, 0, 0), anchor="center",
                mat="plastic_black"))
    add(lib.cyl("ac_hub", 0.06, 0.04, (x + 0.1, y - 0.4, z + 0.27), rot=(90, 0, 0), anchor="center", mat="tin"))
    for dx in (-0.35, 0.35):
        bx(x + dx - 0.03, x + dx + 0.03, y - 0.4, y, z - 0.06, z, "steel", 0.01)
    add(lib.tube("ac_drip", [(x - 0.3, y - 0.2, z), (x - 0.3, y - 0.2, z - 0.4), (x - 0.25, y - 0.25, z - 0.7)],
                 0.015))


def shutter(x0, x1, z0, z1, m="tin"):
    """Rolling shutter, down and padlocked, on the south face: ribs, guide rails, roll box, bottom bar."""
    y = F["s"]
    bx(x0, x1, y - 0.05, y, z0, z1, m, 0.01)
    n = int((z1 - z0 - 0.15) / 0.16)
    for i in range(n):
        z = z0 + 0.16 + i * 0.16
        bx(x0 + 0.02, x1 - 0.02, y - 0.065, y - 0.05, z, z + 0.025, "steel", 0)
    for a, b in ((x0 - 0.06, x0), (x1, x1 + 0.06)):
        bx(a, b, y - 0.09, y, z0, z1, "steel", 0.01)
    bx(x0 - 0.08, x1 + 0.08, y - 0.24, y, z1, z1 + 0.22, m, 0.04)
    bx(x0, x1, y - 0.1, y, z0, z0 + 0.08, "steel", 0.01)
    xc = (x0 + x1) / 2
    for dx in (-0.4, 0.4):  # pull handles
        bx(xc + dx - 0.07, xc + dx + 0.07, y - 0.13, y - 0.08, z0 + 0.06, z0 + 0.13, "steel", 0.008)
    bx(xc - 0.08, xc + 0.08, y - 0.17, y - 0.1, z0 + 0.04, z0 + 0.2, "auto_yellow", 0.015)
    add(lib.tube("shackle", [(xc - 0.04, y - 0.135, z0 + 0.2), (xc - 0.04, y - 0.135, z0 + 0.26),
                             (xc + 0.04, y - 0.135, z0 + 0.26), (xc + 0.04, y - 0.135, z0 + 0.2)], 0.012, mat="steel"))


def board(sign_id, xc, zc, w, h, frame, d=0.08):
    """Painted shop or house board on the south face; the engine paints sign_<id> onto the plane."""
    y = F["s"]
    bx(xc - w / 2 - 0.06, xc + w / 2 + 0.06, y - d - 0.06, y - d, zc - h / 2 - 0.06, zc + h / 2 + 0.06, frame, 0.02)
    if d > 0.02:  # brackets back to the wall
        for dx in (-w / 2 + 0.2, w / 2 - 0.2):
            bx(xc + dx - 0.03, xc + dx + 0.03, y - d, y, zc - 0.03, zc + 0.03, "steel", 0.008)
    lib.sign(sign_id, (w, h), (xc, y - d - 0.066, zc), mat="cream")


def bulb(lid, x, y, z, arm_from=None):
    """Bare bulb under a tin cap, its light pool (radius 3). arm_from: wall point of a bracket."""
    if arm_from:
        add(lib.tube("bulb_arm", [arm_from, (arm_from[0], arm_from[1], z + 0.12), (x, y, z + 0.12)], 0.018,
                     mat="steel"))
    add(lib.cone("bulb_cap", 0.1, 0.08, (x, y, z + 0.08), mat="tin", sides=10))
    add(lib.blob("bulb", (0.12, 0.12, 0.14), (x, y, z), mat=GLOW, anchor="center", segments=10, rings=6))
    lib.light(lid, (x, y, z - 0.1), "amber_window", radius=3.0, intensity=1.0, flicker=0)


def plant_pot(x, y, z, s, m):
    add(lib.cyl("pot", 0.14 * s, 0.24 * s, (x, y, z), radius_top=0.18 * s, mat="terracotta", bevel=0.03, sides=10))
    add(lib.blob("plant", (0.36 * s, 0.36 * s, 0.4 * s), (x, y, z + 0.2 * s), mat=m, segments=10, rings=6))


def downpipe(x, y, z1):
    add(lib.tube("downpipe", [(x, y, -0.5), (x, y, z1), (x, y, z1 + 0.35)], 0.05, sides=8, mat="cream"))


# ---------------------------------------------------------------- the five buildings


def build_a():
    """Two-storey house, 7 x 7: front yard with a gate in a low boundary wall, a balcony, a staircase stub."""
    W = "wall_mint"
    x0, x1, y0, y1 = -3.4, 3.4, -2.0, 3.4
    plinth(-3.5, 3.5, -2.1, 3.5)
    bx(x0, x1, y0, y1, 0.10, 6.10, W)
    faces(x0, x1, y0, y1)
    band(x0, x1, y0, y1, "leaf_dark")
    slab_band(x0, x1, y0, y1)
    roof(x0, x1, y0, y1, 6.10, W)

    # front yard: paving, boundary wall with coping, two gate pillars, a closed steel gate
    bx(-3.5, 3.5, -3.5, -2.1, -1.0, 0.0, "slate", 0.04)
    bx(-3.3, 3.3, -3.3, -2.0, -0.05, 0.02, "concrete", 0)
    for a0, a1, b0, b1 in ((-3.5, -0.2, -3.5, -3.3), (2.2, 3.5, -3.5, -3.3), (-3.5, -3.3, -3.3, -2.1),
                           (3.3, 3.5, -3.3, -2.1)):
        bx(a0, a1, b0, b1, 0.0, 1.0, W)
        bx(a0 - 0.03, a1 + 0.03, b0 - 0.03, b1 + 0.03, 0.1, 0.45, "leaf_dark", 0)
        bx(a0 - 0.04, a1 + 0.04, b0 - 0.04, b1 + 0.04, 1.0, 1.08, "cream", 0.02)
    for a0, a1 in ((-0.2, 0.4), (1.6, 2.2)):
        bx(a0, a1, -3.55, -3.22, -1.0, 1.45, W)
        bx(a0 - 0.04, a1 + 0.04, -3.59, -3.18, 1.45, 1.55, "cream", 0.025)
        add(lib.blob("finial", (0.22, 0.22, 0.2), ((a0 + a1) / 2, -3.385, 1.55), mat="cream", segments=10, rings=6))
    for i in range(10):
        x = 0.46 + i * 0.12
        bx(x - 0.015, x + 0.015, -3.42, -3.38, 0.04, 1.2, "auto_green", 0)
    for z in (0.06, 0.62, 1.18):
        bx(0.4, 1.6, -3.43, -3.37, z, z + 0.05, "auto_green", 0.01)
    bx(0.97, 1.03, -3.44, -3.36, 0.06, 1.23, "auto_green", 0.01)  # the meeting stiles
    bx(1.04, 1.12, -3.48, -3.43, 0.7, 0.8, "auto_yellow", 0.012)  # padlock on the latch
    bx(1.62, 2.18, -3.575, -3.55, 0.93, 1.25, "auto_yellow", 0.006)
    lib.sign("house_1", (0.5, 0.25), (1.9, -3.581, 1.09), mat="cream")

    # front door and ground window
    door(0.45, 1.35, 0.10, 2.1, "auto_green")
    window("s", -1.9, 1.0, 1.1, 1.2, True)
    # staircase stub up the front wall, east of the door: six steps to a landing that goes nowhere
    for i in range(6):
        bx(1.75 + 0.25 * i, 3.3, -2.75, -2.0, 0.02, 0.26 * (i + 1), "concrete", 0)
    add(lib.tube("stair_rail", [(1.8, -2.72, 0.95), (3.05, -2.72, 2.25), (3.28, -2.72, 2.25)], 0.025, mat="steel"))
    for x, z in ((1.8, 0.28), (2.5, 0.98), (3.25, 1.58)):
        add(lib.tube("stair_post", [(x, -2.72, z), (x, -2.72, z + 0.72 if x < 3 else 2.25)], 0.02, mat="steel"))
    rise, run = 1.56 - 0.02, 1.55
    ang = math.degrees(math.atan2(rise, run))
    n = (-math.sin(math.radians(ang)), 0, math.cos(math.radians(ang)))
    mid = (1.75 + run / 2, -2.375, 0.02 + rise / 2)
    lib.collider_box("stair", (math.hypot(rise, run), 0.75, 0.3), tuple(mid[i] - 0.15 * n[i] for i in range(3)),
                     rot=(0, -ang, 0), anchor="center")

    # first-floor balcony: slab, railing, potted plants, a closed door and a lit window
    bx(-2.9, 0.3, -2.85, -2.0, 2.9, 3.12, "concrete", 0.03)
    bx(-2.95, 0.35, -2.9, -2.82, 2.88, 3.14, "cream", 0.02)
    for a0, a1, b0, b1 in ((-2.9, 0.3, -2.85, -2.8), (-2.9, -2.85, -2.85, -2.0), (0.25, 0.3, -2.85, -2.0)):
        bx(a0, a1, b0, b1, 3.95, 4.0, "plastic_black", 0.01)
        bx(a0, a1, b0, b1, 3.18, 3.22, "plastic_black", 0.005)
    for i in range(22):
        x = -2.85 + i * 0.15
        bx(x - 0.012, x + 0.012, -2.84, -2.81, 3.12, 3.97, "plastic_black", 0)
    for y in (-2.65, -2.45, -2.25):
        for x in (-2.875, 0.275):
            bx(x - 0.012, x + 0.012, y - 0.012, y + 0.012, 3.12, 3.97, "plastic_black", 0)
    for x, s, m in ((-2.6, 1.0, "leaf_light"), (-0.45, 1.2, "leaf_dark"), (-0.05, 0.85, "leaf_light")):
        plant_pot(x, -2.55, 3.12, s, m)
    door(-2.35, -1.45, 3.12, 2.05, "wood_light", lock=False)
    window("s", -0.35, 4.0, 0.9, 1.3, True)
    window("s", 2.3, 4.0, 1.0, 1.3, False)
    # back and sides
    for u, zb, lit in ((-1.8, 1.0, False), (1.8, 1.0, True), (-1.8, 4.0, True), (1.8, 4.0, False)):
        window("n", u, zb, 1.0, 1.2, lit, 0.15)
    window("e", 0.5, 4.0, 0.7, 1.0, True, 0.12)
    window("w", 1.5, 1.0, 0.7, 1.0, False, 0.12)
    downpipe(x0 - 0.07, 3.1, 6.1)

    tank(2.0, 2.2, 6.10)
    solar(-1.6, 1.2, 6.10)

    col("body", -3.5, 3.5, -2.1, 3.5, -1.0, 6.95)
    col("yard", -3.5, 3.5, -3.3, -2.1, -1.0, 0.02)
    col("wall_front", -3.5, 3.5, -3.59, -3.3, -1.0, 1.55)
    col("wall_w", -3.5, -3.3, -3.3, -2.1, -1.0, 1.08)
    col("wall_e", 3.3, 3.5, -3.3, -2.1, -1.0, 1.08)


def build_b():
    """Shop with a flat above, 6 x 6.5: one rolling shutter, a step, a board, an AC, a bulb."""
    W = "wall_pink"
    x0, x1, y0, y1 = -2.9, 2.9, -2.85, 3.15
    plinth(-3.0, 3.0, -2.95, 3.25)
    bx(x0, x1, y0, y1, 0.10, 6.10, W)
    faces(x0, x1, y0, y1)
    band(x0, x1, y0, y1, "plum")
    slab_band(x0, x1, y0, y1)
    roof(x0, x1, y0, y1, 6.10, W)

    bx(-2.3, 2.3, -3.25, -2.95, -0.6, -0.04, "concrete", 0.03)  # the step
    shutter(-2.1, 2.1, 0.10, 2.45)
    board("shop_1", 0.0, 3.17, 3.5, 0.7, "auto_yellow")
    bulb("bulb", 1.6, y0 - 0.36, 2.62, arm_from=(1.6, y0, 2.9))

    window("s", -1.45, 4.0, 1.0, 1.3, True)
    window("s", 1.45, 4.0, 1.0, 1.3, False)
    ac(0.05, 4.45)
    for u, zb, lit in ((-1.4, 1.0, False), (1.4, 1.0, True), (-1.4, 4.0, True), (1.4, 4.0, False)):
        window("n", u, zb, 0.9, 1.2, lit, 0.15)
    window("e", 0.3, 4.0, 0.7, 1.0, True, 0.12)
    window("w", 1.2, 4.0, 0.7, 1.0, False, 0.12)
    downpipe(x0 - 0.07, 2.8, 6.1)

    tank(-1.6, 2.0, 6.10)
    dish(2.3, -2.75, 6.95)  # on the parapet coping, so it shows from the street
    window("e", 1.6, 1.0, 0.7, 1.0, False, 0.12)
    clothesline(-0.6, 2.2, 0.7, 6.10, ((0.2, 0.5, 0.5, "tarp_blue"), (0.45, 0.4, 0.6, "cream"),
                                         (0.7, 0.55, 0.45, "wall_ochre")))

    col("body", -3.0, 3.0, -2.95, 3.25, -1.0, 6.95)
    col("step", -2.3, 2.3, -3.25, -2.95, -0.6, -0.04)


def build_c():
    """Single-storey row of two shops, 8 x 5: two shutters, two boards, a tin awning, crates on the roof."""
    W = "wall_ochre"
    x0, x1, y0, y1 = -3.9, 3.9, -1.7, 2.4
    plinth(-4.0, 4.0, -1.8, 2.5)
    bx(x0, x1, y0, y1, 0.10, 3.0, W)
    faces(x0, x1, y0, y1)
    band(x0, x1, y0, y1, "terracotta")
    roof(x0, x1, y0, y1, 3.0, W, h=0.5)

    bx(-3.7, 3.7, -2.3, -1.8, -0.6, -0.04, "concrete", 0.03)  # the step along both shops
    shutter(-3.45, -0.65, 0.10, 2.0, "tin")
    shutter(0.65, 3.45, 0.10, 2.0, "auto_green")
    # tin awning on three brackets, the two boards above it
    ang = math.degrees(math.atan2(0.22, 0.82))
    add(lib.box("awning", (7.7, 0.86, 0.04), (0, y0 - 0.41, 2.3), rot=(ang, 0, 0), anchor="center", mat="tin",
                bevel=0.01))
    for i in range(23):
        x = -3.75 + i * (7.5 / 22)
        add(lib.box("awning_rib", (0.05, 0.86, 0.03), (x, y0 - 0.41, 2.33), rot=(ang, 0, 0), anchor="center",
                    mat="steel", bevel=0))
    for x in (-3.6, 0.0, 3.6):
        add(lib.tube("awning_strut", [(x, y0, 1.95), (x, y0 - 0.72, 2.22)], 0.02, mat="steel"))
    board("shop_2", -2.05, 2.7, 2.5, 0.45, "cloth_red", d=0.02)
    board("shop_3", 2.05, 2.7, 2.5, 0.45, "tarp_blue", d=0.02)
    # the pier between the shops: electric meter box and a cable up to the roof
    bx(-0.25, 0.25, y0 - 0.12, y0, 1.25, 1.75, "cream", 0.03)
    add(lib.cyl("dial", 0.07, 0.03, (0, y0 - 0.13, 1.55), rot=(90, 0, 0), anchor="center", mat="plastic_black"))
    add(lib.tube("meter_wire", [(0.1, y0 - 0.06, 1.75), (0.15, y0 - 0.05, 2.2), (0.1, y0 - 0.05, 3.1)], 0.015,
                 smooth=True))
    for u, lit in ((-2.0, True), (2.0, False)):
        window("n", u, 1.1, 0.9, 1.1, lit, 0.15)
    downpipe(x1 + 0.07, 2.0, 3.0)

    crates(-2.4, 1.0, 3.0)
    tank(2.3, 1.3, 3.0, s=0.85)

    col("body", -4.0, 4.0, -1.8, 2.5, -1.0, 3.6)
    col("step", -3.7, 3.7, -2.3, -1.8, -0.6, -0.04)


def build_d():
    """Narrow two-storey house, 5 x 7: a first floor cantilevered 0.5 over the street, a grilled verandah."""
    W = "wall_sky"
    plinth(-2.5, 2.5, -3.0, 3.5)
    bx(-2.4, 2.4, -1.9, 3.4, 0.10, 3.0, W)  # ground floor, set back behind the verandah
    faces(-2.4, 2.4, -1.9, 3.4)
    band(-2.4, 2.4, -1.9, 3.4, "navy")
    bx(-2.4, 2.4, -3.0, -1.85, 0.08, 0.115, "terracotta", 0.005)  # red-oxide verandah floor
    door(-0.45, 0.45, 0.10, 2.1, "wood_light")
    window("s", 1.4, 1.0, 0.8, 1.1, True, 0)
    plant_pot(-1.5, -2.3, 0.115, 1.1, "leaf_dark")
    # cantilevered first floor
    bx(-2.4, 2.4, -3.4, 3.4, 2.9, 6.10, W)
    slab_band(-2.4, 2.4, -3.4, 3.4, 2.84)
    roof(-2.4, 2.4, -3.4, 3.4, 6.10, W)
    # verandah pillars and grille, its gate in the middle
    for a0, a1 in ((-2.5, -1.95), (1.95, 2.5)):
        bx(a0, a1, -3.0, -2.7, 0.10, 2.9, W)
        bx(a0 - 0.02, a1 + 0.02, -3.02, -2.68, 0.10, 0.9, "navy", 0.02)
    for i in range(1, 16):
        x = -1.95 + i * 0.244
        bx(x - 0.014, x + 0.014, -2.88, -2.84, 0.1, 2.9, "plastic_black", 0)
    for z in (0.12, 1.0, 2.0, 2.82):
        bx(-1.95, 1.95, -2.89, -2.83, z, z + 0.05, "plastic_black", 0.01)
    for x in (-0.5, 0.5):
        bx(x - 0.03, x + 0.03, -2.9, -2.82, 0.1, 2.0, "plastic_black", 0.01)
    bx(0.38, 0.48, -2.95, -2.89, 0.9, 1.0, "auto_yellow", 0.012)
    bx(-2.43, -2.02, -3.02, -3.0, 1.45, 1.75, "auto_yellow", 0.006)
    lib.sign("house_2", (0.37, 0.25), (-2.225, -3.022, 1.6), mat="cream")
    bx(-0.7, 0.7, -3.3, -3.0, -0.6, -0.04, "concrete", 0.03)  # step at the gate

    faces(-2.4, 2.4, -3.4, 3.4)
    for u, lit in ((-1.5, True), (0.0, False), (1.5, True)):
        window("s", u, 4.0, 0.85, 1.3, lit, 0.22)
    for u, zb, lit in ((-1.2, 1.0, False), (1.2, 4.0, True), (-1.2, 4.0, False)):
        window("n", u, zb, 0.8, 1.2, lit, 0.12)
    downpipe(-2.47, 3.0, 6.1)

    tank(1.3, 2.2, 6.10, s=0.9)
    coop(-1.1, 1.6, 6.10)
    dish(2.3, -2.6, 6.95, yaw=20)  # on the east coping: the front one would overhang the footprint

    col("ground", -2.5, 2.5, -3.0, 3.5, -1.0, 2.9)
    col("upper", -2.5, 2.5, -3.45, 3.5, 2.9, 6.95)
    col("step", -0.7, 0.7, -3.3, -3.0, -0.6, -0.04)


def build_e():
    """Single-storey old house, 7.5 x 7: a decorated double door, a two-pillar verandah, a courtyard wall,
    a bicycle, a bulb by the door."""
    W = "cream"
    x0, x1, y0, y1 = -3.65, 1.5, -2.4, 3.4
    plinth(-3.75, 1.6, -3.25, 3.5, top=0.35)
    bx(x0, x1, y0, y1, 0.35, 3.2, W)
    faces(x0, x1, y0, y1)
    band(x0, x1, y0, y1, "wall_ochre", 0.35, 1.1)
    roof(x0, x1, y0, y1, 3.2, W, h=0.5)
    for x in (x0, x1):  # corner finials on the parapet
        for y in (y0, y1):
            add(lib.blob("finial", (0.26, 0.26, 0.26), (x + (0.08 if x < 0 else -0.08), y + (0.08 if y < 0 else -0.08),
                                                      3.8), mat="cream", segments=10, rings=6))
    bx(-1.75, -0.25, -3.5, -3.25, -0.6, 0.18, "concrete", 0.03)  # step up to the verandah

    # the big double door in a carved frame with an arched head, brass studs
    xc, y = -1.0, y0
    for a0, a1 in ((-1.84, -1.66), (-0.34, -0.16)):
        bx(a0, a1, y - 0.12, y, 0.35, 2.4, "wood_dark", 0.02)
    add(lib.extrude("door_arch", [(-0.84, 0), (0.84, 0), (0.84, 0.14), (0.55, 0.3), (0, 0.38), (-0.55, 0.3),
                                  (-0.84, 0.14)], 0.12, (xc, y - 0.06, 2.3), plane="xz", mat="wood_dark", bevel=0.02))
    add(lib.extrude("door_arch_in", [(-0.62, 0), (0.62, 0), (0.62, 0.1), (0.4, 0.2), (0, 0.25), (-0.4, 0.2),
                                     (-0.62, 0.1)], 0.04, (xc, y - 0.13, 2.36), plane="xz", mat="wall_ochre",
                    bevel=0.01))
    for a0, a1 in ((-1.66, -1.02), (-0.98, -0.34)):
        bx(a0, a1, y - 0.06, y, 0.35, 2.3, "wood_light", 0.015)
        for zz in (0.55, 1.45):
            bx(a0 + 0.08, a1 - 0.08, y - 0.08, y - 0.06, zz, zz + 0.72, "wood_dark", 0.01)
        for zz in (0.72, 1.1, 1.62, 2.0):
            for xx in (a0 + 0.18, a1 - 0.18):
                bx(xx - 0.025, xx + 0.025, y - 0.11, y - 0.08, zz - 0.025, zz + 0.025, "auto_yellow", 0)
    for xx in (-1.1, -0.9):  # knocker rings
        add(lib.tube("knocker", [(xx + 0.07 * math.sin(a * math.pi / 4), y - 0.1, 1.45 + 0.07 * math.cos(a * math.pi / 4))
                                 for a in range(9)], 0.012, sides=4, mat="auto_yellow"))
    bx(-1.04, -0.96, y - 0.12, y - 0.06, 1.25, 1.38, "plastic_black", 0.01)  # padlock on the chain

    window("s", -2.75, 1.0, 0.75, 1.3, True, 0)
    window("s", 0.65, 1.0, 0.7, 1.3, False, 0)
    # verandah: round pillars on square bases, a cream slab with a drip edge
    for x in (-3.2, 1.15):
        bx(x - 0.18, x + 0.18, -3.18, -2.82, 0.35, 0.6, "cream", 0.03)
        add(lib.cyl("pillar", 0.12, 2.05, (x, -3.0, 0.6), sides=12, mat="cream", bevel=0.01))
        bx(x - 0.18, x + 0.18, -3.18, -2.82, 2.65, 2.8, "cream", 0.03)
    bx(-3.65, 1.5, -3.3, y0, 2.8, 2.97, "wall_ochre", 0.03)
    bx(-3.68, 1.53, -3.33, -3.2, 2.75, 3.0, "cream", 0.02)
    bulb("bulb", 0.05, -2.75, 2.4, arm_from=(0.05, y0, 2.65))

    # courtyard to the east: walls with coping, brick floor, a guava tree over the wall
    bx(1.5, 3.75, -3.2, 3.5, -1.0, 0.12, "slate", 0.04)
    bx(1.6, 3.55, -3.0, 3.3, 0.1, 0.13, "terracotta", 0.005)
    for a0, a1, b0, b1 in ((1.5, 3.75, -3.2, -3.0), (3.55, 3.75, -3.0, 3.5), (1.5, 3.55, 3.3, 3.5)):
        bx(a0, a1, b0, b1, 0.12, 2.0, W)
        bx(a0 - 0.02, a1 + 0.02, b0 - 0.02, b1 + 0.02, 0.12, 0.85, "wall_ochre", 0.02)
        bx(a0 - 0.04, a1 + 0.04, b0 - 0.04, b1 + 0.04, 2.0, 2.08, "wall_ochre", 0.02)
    add(lib.cyl("trunk", 0.12, 2.6, (2.6, 0.6, 0.12), radius_top=0.08, sides=8, mat="wood_dark"))
    for dx, dy, dz, s in ((0, 0, 2.7, 1.5), (-0.5, 0.3, 2.4, 1.0), (0.45, -0.35, 2.55, 1.1)):
        add(lib.blob("leaves", (s, s, s * 0.8), (2.6 + dx, 0.6 + dy, dz), mat="leaf_dark" if s > 1.2 else "leaf_light",
                     segments=10, rings=6))
    bx(1.67, 2.13, -3.22, -3.2, 1.45, 1.75, "auto_yellow", 0.006)
    lib.sign("house_3", (0.42, 0.26), (1.9, -3.227, 1.6), mat="cream")

    # a bicycle parked against the courtyard wall, front wheel turned
    by, r = -3.36, 0.31
    for cx, yaw in ((2.15, 0.0), (3.2, 0.25)):
        pts = [(cx + r * math.cos(a * math.pi / 6) * math.cos(yaw), by + r * math.cos(a * math.pi / 6) * math.sin(yaw),
                r + r * math.sin(a * math.pi / 6)) for a in range(13)]
        add(lib.tube("tyre", pts, 0.03, sides=4, mat="plastic_black"))
        add(lib.cyl("hub", 0.04, 0.08, (cx, by, r), rot=(90, 0, 0), anchor="center", mat="steel", sides=8))
    frame = [((2.15, by, r), (2.55, by, r)), ((2.55, by, r), (2.45, by, 0.82)), ((2.45, by, 0.82), (3.05, by, 0.86)),
             ((2.55, by, r), (3.05, by, 0.86)), ((3.05, by, 0.86), (3.2, by, r)), ((2.15, by, r), (2.45, by, 0.82)),
             ((3.05, by, 0.86), (3.0, by, 1.0))]
    for a, b in frame:
        add(lib.tube("frame", [a, b], 0.022, sides=6, mat="tarp_blue"))
    add(lib.tube("handlebar", [(2.95, by - 0.25, 1.02), (3.0, by, 1.0), (2.95, by + 0.22, 1.02)], 0.02,
                 mat="plastic_black"))
    add(lib.blob("saddle", (0.24, 0.12, 0.07), (2.43, by, 0.86), mat="plastic_black", segments=8, rings=4))
    add(lib.blob("chainring", (0.16, 0.03, 0.16), (2.55, by - 0.04, r), mat="steel", anchor="center", segments=8,
                 rings=4))
    bx(3.1, 3.45, by - 0.14, by + 0.14, 0.92, 1.12, "steel", 0.02)  # carrier basket on the front
    add(lib.tube("basket_stay", [(3.2, by, r), (3.2, by, 0.95)], 0.02, sides=6, mat="steel"))
    add(lib.tube("seat_post", [(2.45, by, 0.8), (2.45, by, 0.9)], 0.022, sides=6, mat="steel"))
    bx(1.82, 3.5, -3.55, -3.2, -0.6, 0.0, "concrete", 0.02)  # the pavement slab the bicycle stands on

    window("n", -2.5, 1.2, 0.8, 1.1, False, 0.12)
    window("n", -0.2, 1.2, 0.8, 1.1, True, 0.12)
    window("w", 0.5, 1.2, 0.7, 1.0, True, 0.12)

    tank(-2.7, 2.3, 3.2, s=0.85)
    clothesline(-2.9, 0.8, 0.4, 3.2, ((0.25, 0.45, 0.55, "cloth_red"), (0.55, 0.6, 0.4, "wall_mint"),
                                       (0.8, 0.35, 0.5, "plum")))

    col("body", -3.75, 1.6, -2.5, 3.5, -1.0, 3.8)
    col("verandah", -3.75, 1.6, -3.25, -2.5, -1.0, 0.35)
    col("step", -1.75, -0.25, -3.5, -3.25, -0.6, 0.18)
    col("court_floor", 1.5, 3.75, -3.2, 3.5, -1.0, 0.12)
    col("court_s", 1.5, 3.75, -3.24, -2.96, -1.0, 2.08)
    col("court_e", 3.51, 3.79, -2.96, 3.5, -1.0, 2.08)
    col("court_n", 1.5, 3.51, 3.26, 3.54, -1.0, 2.08)
    col("bicycle", 1.82, 3.5, -3.55, -3.15, -0.5, 1.12)


def build_i(terrace=False):
    """A 3.6 m frontage. Open baithak below, rented flat and washing above."""
    wall = "wall_mint"
    plinth(-1.8, 1.8, -2.3, 2.3, 0.055)
    col("floor", -1.8, 1.8, -2.3, 2.3, -0.8, 0.055)
    faces(-1.8, 1.8, -2.3, 2.3)
    for name, x0, x1, y0, y1 in (("back", -1.8, 1.8, 2.12, 2.3), ("west", -1.8, -1.62, -2.3, 2.12),
                                  ("east", 1.62, 1.8, -2.3, 2.12), ("front", -1.62, 0.4, -2.3, -2.12)):
        bx(x0, x1, y0, y1, 0.05, 2.96, wall, 0.01)
        bx(x0 - 0.012, x1 + 0.012, y0 - 0.012, y1 + 0.012, 0.05, 0.66, "navy", 0)
        col(name, x0, x1, y0, y1, 0.05, 2.96)
        if name == "west":
            # Low divan, two bolsters and a woven rug.
            bx(-1.48, 0.4, 1.1, 1.96, 0.055, 0.34, "wood_dark", 0.02)
            bx(-1.48, 0.4, 1.1, 1.96, 0.34, 0.46, "cloth_red", 0.055)
            col("divan", -1.48, 0.4, 1.1, 1.96, 0.055, 0.46)
            for x in (-1.29, 0.2):
                add(lib.blob("bolster", (0.28, 0.6, 0.26), (x, 1.55, 0.46), mat="auto_yellow"))
            lib.point("perch", (-0.55, 1.3, 0.58), "perch", "Nap", 1.25)
            lib.empty("spawn_perch", (-0.55, 1.5, 0.46))
            bx(-1.1, 0.9, -1.45, 0.7, 0.055, 0.072, "terracotta", 0)
            for y in (-1.3, -1.2, 0.44, 0.54):
                bx(-1.1, 0.9, y, y + 0.04, 0.072, 0.078, "cream", 0)
            plant_pot(1.23, 1.58, 0.055, 1.4, "leaf_dark")
            bx(-1.14, 0.1, 2.01, 2.11, 1.1, 2.1, "wood_dark", 0.02)
            bx(-1.07, 0.03, 1.99, 2.01, 1.17, 2.03, "wall_sky", 0)
            add(lib.cyl("sun", 0.19, 0.04, (-0.4, 2, 1.72), rot=(90, 0, 0), mat="auto_yellow"))
            lib.join(B, "baithak", floor=0)
            B.clear()
    window("s", -0.65, 1.05, 1.1, 1.1, True, 0.2)
    bx(0.36, 1.66, -2.315, -2.1, 2.23, 2.94, "wood_dark", 0.015)
    lib.sign("house_i", (0.8, 0.35), (1, -2.32, 2.55), mat="cream", floor=0, hide_in="baithak")
    lib.join(B, "frontage", floor=0, hide_in="baithak")
    B.clear()
    bx(-1.8, 1.8, -2.3, 2.3, 2.94, 5.85, wall)
    col("upper", -1.8, 1.8, -2.3, 2.3, 2.94, 6.5)
    slab_band(-1.8, 1.8, -2.3, 2.3)
    for x in (-0.82, 0.82):
        window("s", x, 3.82, 1.03, 1.33, x < 0)
        window("n", x, 3.9, 0.82, 1.22, x > 0, 0.1)
    bx(-1.62, 1.62, -2.83, -2.25, 2.96, 3.11, "cream", 0.02)
    for i in range(13):
        x = -1.53 + i * 0.255
        bx(x, x + 0.035, -2.8, -2.76, 3.1, 4.0, "navy", 0)
    bx(-1.57, 1.59, -2.82, -2.74, 4.0, 4.08, "navy", 0.01)
    plant_pot(-1.21, -2.52, 3.11, 1, "leaf_dark")
    roof(-1.8, 1.8, -2.3, 2.3, 5.85, wall, 0.56)
    window("e", 0.6, 3.87, 1.18, 1.08, terrace, 0.1)
    window("w", -0.5, 3.87, 1.18, 1.08, not terrace, 0.1)
    if terrace:
        dish(-0.8, 0.76, 5.87)
        for x in (-1.15, -0.7, 0.72, 1.17):
            plant_pot(x, -1.62, 5.87, 1.25, "leaf_dark")
        ac(0.0, 3.21)
    else:
        tank(0.65, 0.95, 5.85, 0.76)
        clothesline(-1.36, 1.36, -1, 5.85, [(0.17, 0.52, 0.76, "cloth_red"), (0.46, 0.72, 0.92, "cream"),
                                           (0.76, 0.51, 0.69, "tarp_blue")])
    lib.zone("gravity", (3.7, 4.95, 7.2), (0, 0, -0.35), kind="gravity")
    lib.zone("baithak", (3.38, 4.46, 2.8), (0, -0.08, 0.055), kind="room", room="baithak")


BUILDERS = {"i": build_i, "j": lambda: build_i(True), "a": build_a, "b": build_b, "c": build_c, "d": build_d, "e": build_e}
PREV = "tools/blender/out/previews/"


def build(key):
    global GLOW
    name = "filler_" + key
    lib.reset()
    B.clear()
    lib.asset(name, kind="building")
    GLOW = lib.emit("amber_window")
    BUILDERS[key]()
    lib.join(B, "body", **({"floor": 1} if key in ("i", "j") else {}))
    lib.render_preview(PREV + name, views=("iso", "front"))
    lib.finish(name, previews=False)


def lineup():
    """All five side by side (and home at the left end, for scale) to judge them as one street."""
    lib.reset()
    widths = [("home", 9.2), ("filler_a", 7.0), ("filler_b", 6.0), ("filler_c", 8.0), ("filler_d", 5.0),
              ("filler_e", 7.5)]
    x = 0.0
    for name, w in widths:
        path = lib._path(f"tools/blender/out/{name}.blend")
        with bpy.data.libraries.load(path) as (src, dst):
            dst.objects = list(src.objects)
        for o in dst.objects:
            bpy.context.scene.collection.objects.link(o)
            if o.parent is None:
                o.location.x += x + w / 2
        x += w + 0.4
    lib.render_preview(PREV + "filler_lineup", views=("iso", "front"), size=(1600, 720))


def main():
    args = lib.argv()
    keys = [a for a in args if a in BUILDERS] or ([] if args else list(BUILDERS))
    for k in keys:
        build(k)
    if not args or "line" in args:
        lineup()


if __name__ == "__main__":
    lib.run(main)
