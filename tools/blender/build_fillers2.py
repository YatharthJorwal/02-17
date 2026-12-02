"""Three more filler buildings: f a corner sweet shop with a flat above, g a single-storey clinic with a verandah,
h an old haveli-style house. Shells only. Spec: docs/progress/_wave2.md (fillers2), docs/CONTRACT.md 8.1, 8.2.
Blender frame: x east, y north, front -Y, origin at the centre of the footprint on the ground. Nothing reaches
further forward than y = -3.6 (the main street is 7.6 m wide).

Same street as build_fillers.py: its wall, window, door, parapet and roof-clutter helpers are reused by import.
Role keys (CONTRACT 8.2): paint_wall, paint_band, paint_trim (everything build_fillers draws in cream),
paint_door, and paint_cloth for f's awning.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_fillers2.py -- [f g h] [line]
No argument builds all three and the line-up. `line` alone re-renders the line-up from the saved .blend files.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402
import bpy  # noqa: E402

_run, lib.run = lib.run, (lambda main: None)  # importing build_fillers must not build its five buildings
import build_fillers as bf  # noqa: E402
lib.run = _run
from build_fillers import (add, band, board, bx, clothesline, col, door, downpipe, faces, plant_pot,  # noqa: E402
                           plinth, roof, slab_band, tank, window)

B, F = bf.B, bf.F
W, BAND, T, D, CLOTH = "paint_wall", "paint_band", "paint_trim", "paint_door", "paint_cloth"
ROLES = {
    "f": dict(paint_wall="#e9a27c", paint_band="#7a3340", paint_trim="#f1e4c4", paint_door="#2f7d6a",
              paint_cloth="#c23a3a"),
    "g": dict(paint_wall="#d9e7df", paint_band="#3f8a64", paint_trim="#8fb9c9", paint_door="#3b5f86"),
    "h": dict(paint_wall="#c97b5e", paint_band="#5e3326", paint_trim="#ecd3a2", paint_door="#4a2e1f"),
}
lib.PALETTE.update(counter_glass="#cfe8f0", saree_pink="#d8457e", peel="#e8c9a0", plus_green="#36d27a")


def arc(cx, cz, r, a0, a1, n):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def arch_frame(xc, y, d, wo, wi, z0, zs, zt, m):
    """Round-headed surround on a south face y: two jambs and a spandrel with the arch cut out, d deep."""
    bx(xc - wo / 2, xc - wi / 2, y - d, y, z0, zs, m)
    bx(xc + wi / 2, xc + wo / 2, y - d, y, z0, zs, m)
    pts = [(-wo / 2, 0), (-wi / 2, 0)] + arc(0, 0, wi / 2, 180, 0, 8)[1:-1] + \
          [(wi / 2, 0), (wo / 2, 0), (wo / 2, zt - zs), (-wo / 2, zt - zs)]
    add(lib.extrude("arch", pts, d, (xc, y - d / 2, zs), plane="xz", mat=m, bevel=0))


def half_disc(xc, y, d, r, zs, m):
    add(lib.extrude("arch_fill", arc(0, 0, r, 0, 180, 8), d, (xc, y - d / 2, zs), plane="xz", mat=m, bevel=0))


def bracket(x, y, ztop, s, m):
    """Carved bracket under a balcony or a sill, sticking out of a south face y."""
    pts = [(0, -0.75), (0.12, -0.75), (0.2, -0.5), (0.45, -0.27), (0.7, -0.14), (0.7, 0), (0, 0)]
    add(lib.extrude("bracket", [(u * s, z * s) for u, z in pts], 0.12 * s, (x, y, ztop), plane="xz",
                    rot=(0, 0, -90), mat=m, bevel=0))


def roof_poly(pts, z, wall, h=0.75):
    """Parapet and coping along an axis-aligned outline given counter-clockwise (bf.roof does rectangles)."""
    for i in range(len(pts)):
        (ax, ay), (cx, cy) = pts[i], pts[(i + 1) % len(pts)]
        L = math.hypot(cx - ax, cy - ay)
        ux, uy = (cx - ax) / L, (cy - ay) / L
        lx, ly = -uy, ux  # left of the edge = inside
        for t0, t1, e, z0, z1, m in ((0, 0.2, 0, z, z + h, wall), (-0.06, 0.26, 0.06, z + h, z + h + 0.1, "cream")):
            xs = [ax - ux * e + lx * t0, ax - ux * e + lx * t1, cx + ux * e + lx * t0, cx + ux * e + lx * t1]
            ys = [ay - uy * e + ly * t0, ay - uy * e + ly * t1, cy + uy * e + ly * t0, cy + uy * e + ly * t1]
            bx(min(xs), max(xs), min(ys), max(ys), z0, z1, m, 0)


def glow_box(name, parts):
    """Join emissive pieces (not part of B) into one glow_ node."""
    return lib.join(parts, name)


# ---------------------------------------------------------------- f: corner sweet shop


def build_f():
    """Corner sweet shop with a flat above, 7 x 6.5: open shop front behind a lit glass counter, kadhai on a
    stove at the corner, striped awning, rounded corner balcony with a drying saree, painted ad on the side."""
    bx(-3.5, 3.5, -3.25, 3.25, -1.2, 0.15, "slate", 0.04)  # plinth; skirt to -1.2 for R = 28 (corners 4.8 m out)
    gy0 = -1.5  # the shop's back wall; the shop is open in front of it
    bx(-3.45, 3.45, gy0, 3.15, 0.15, 3.0, W)
    bx(-3.45, -3.1, -3.15, gy0, 0.15, 3.0, W)  # west side wall of the shop
    faces(-3.45, 3.45, gy0, 3.15)
    bx(-3.47, 3.47, gy0 - 0.02, 3.17, 0.15, 0.9, BAND, 0)
    bx(-3.47, -3.08, -3.17, gy0, 0.15, 0.9, BAND, 0)
    bx(-3.1, 3.4, -3.2, gy0, 0.15, 0.165, "terracotta", 0)  # red-oxide shop floor

    # upper floor: an L, its front-east corner cut away for the round balcony
    for a in ((-3.45, 2.2, -3.15, 3.15), (2.2, 3.45, -1.9, 3.15)):
        bx(*a, 2.9, 6.1, W)
        slab_band(*a, 2.86)
    roof_poly([(-3.45, -3.15), (2.2, -3.15), (2.2, -1.9), (3.45, -1.9), (3.45, 3.15), (-3.45, 3.15)], 6.1, W)
    bx(-3.25, 2.0, -2.95, 2.95, 6.08, 6.12, "concrete", 0)
    bx(2.0, 3.25, -1.7, 2.95, 6.08, 6.12, "concrete", 0)

    # round corner balcony: quarter-disc slab on a round column, railing, a saree drying over it
    cx, cy, R = 2.2, -1.9, 1.35
    add(lib.extrude("balc", [(cx, cy)] + arc(cx, cy, R, -90, 0, 8), 0.22, (0, 0, 2.88), mat=T, bevel=0.02))
    add(lib.extrude("balc_floor", [(cx, cy)] + arc(cx, cy, R - 0.08, -90, 0, 8), 0.03, (0, 0, 3.1),
                    mat="terracotta", bevel=0))
    px, py = cx + 0.85 * math.cos(math.radians(-45)), cy + 0.85 * math.sin(math.radians(-45))
    bx(px - 0.2, px + 0.2, py - 0.2, py + 0.2, 0.15, 0.45, BAND, 0)
    add(lib.cyl("column", 0.14, 2.45, (px, py, 0.45), sides=10, mat=T, bevel=0))
    bx(px - 0.2, px + 0.2, py - 0.2, py + 0.2, 2.72, 2.88, T, 0)
    rail = arc(cx, cy, R - 0.06, -90, 0, 10)
    for i, (x, y) in enumerate(rail):
        bx(x - 0.02, x + 0.02, y - 0.02, y + 0.02, 3.13, 4.05, "plastic_black", 0)
    for z in (3.25, 4.05):
        add(lib.tube("rail", [(x, y, z) for x, y in rail], 0.03 if z > 4 else 0.018, mat="plastic_black"))
    for i in range(7):  # the saree over the rail, hanging into the street, a gold border at the hem
        a = math.radians(-82 + i * 9)
        r = R - 0.01 + 0.03 * (i % 2)  # pleats
        x, y, yaw = cx + r * math.cos(a), cy + r * math.sin(a), math.degrees(a) + 90
        z0 = 2.7 + (0.0, 0.08, 0.14, 0.1, 0.03, -0.05, 0.02)[i]  # the hem sags and lifts
        add(lib.box("saree", (0.23, 0.02, 4.08 - z0), (x, y, z0), rot=(0, 0, yaw), mat="saree_pink", bevel=0))
        add(lib.box("saree_hem", (0.23, 0.03, 0.12), (x, y, z0 + 0.03), rot=(0, 0, yaw), mat="auto_yellow",
                    bevel=0))
    for i in range(7):  # the part folded over to the inside
        a = math.radians(-82 + i * 9)
        x, y, yaw = cx + (R - 0.12) * math.cos(a), cy + (R - 0.12) * math.sin(a), math.degrees(a) + 90
        add(lib.box("saree_in", (0.22, 0.02, 0.45), (x, y, 3.62), rot=(0, 0, yaw), mat="saree_pink", bevel=0))
    plant_pot(2.45, -2.1, 3.13, 1.0, "leaf_light")
    faces(2.2, 3.45, -1.9, 3.15)
    door(2.5, 3.15, 3.13, 2.0, D, lock=False)
    faces(-3.45, 2.2, -3.15, 3.15)
    window("e", -2.55, 4.0, 0.7, 1.1, True, 0.12)

    # the shop front: board above a striped awning
    window("s", -2.45, 4.25, 1.0, 1.2, True)
    window("s", 0.75, 4.25, 1.0, 1.2, False)
    board("shop_f", -0.85, 3.47, 4.0, 0.8, "plum", d=0.1)
    ang = math.degrees(math.atan2(0.32, 0.42))
    n = 16
    for i in range(n):
        x = -3.05 + (i + 0.5) * 5.15 / n
        m = CLOTH if i % 2 == 0 else "fur_white"
        add(lib.box("awning", (5.15 / n + 0.002, 0.53, 0.04), (x, -3.36, 2.62), rot=(ang, 0, 0), anchor="center",
                    mat=m, bevel=0))
        bx(x - 5.15 / n / 2, x + 5.15 / n / 2, -3.59, -3.57, 2.28 if i % 2 == 0 else 2.36, 2.48, m, 0)
    for x in (-2.9, 1.9):
        add(lib.tube("awning_strut", [(x, -3.15, 2.2), (x, -3.52, 2.47)], 0.018, mat="steel"))

    # the glass counter: trays of sweets on two lit shelves inside, seen through clear glass; on top only the
    # payment-code standee and the menu card on its easel
    bx(-2.9, 1.3, -3.1, -2.5, 0.165, 0.38, "wood_light", 0)
    bx(-2.88, 1.28, -3.08, -2.52, 0.38, 0.40, "fur_white", 0)  # lower shelf (the counter's floor)
    bx(-2.88, 1.28, -3.08, -2.52, 0.655, 0.67, "fur_white", 0)  # upper shelf
    glow_box("glow_counter", [lib.box("gc", (4.1, 0.03, 0.02), (-0.8, y, z), mat=lib.emit("tube_white"), bevel=0)
                              for y, z in ((-2.56, 0.635), (-2.545, 0.93))])  # a tube under each shelf, at the back
    for x in (-2.9, 1.3):  # steel corner posts and the frame round the top
        for y in (-3.1, -2.5):
            bx(x - 0.025, x + 0.025, y - 0.025, y + 0.025, 0.38, 0.95, "steel", 0)
    for x in (-1.5, -0.1):
        bx(x - 0.015, x + 0.015, -3.13, -3.1, 0.38, 0.95, "steel", 0)
    for y0, y1 in ((-3.13, -3.07), (-2.53, -2.47)):
        bx(-2.93, 1.33, y0, y1, 0.95, 0.99, "steel", 0)
    for x0, x1 in ((-2.93, -2.87), (1.27, 1.33)):
        bx(x0, x1, -3.07, -2.53, 0.95, 0.99, "steel", 0)
    gl = lib.mat("counter_glass")
    gl.diffuse_color = (*gl.diffuse_color[:3], 0.22)
    gl.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.22
    gl.surface_render_method = "BLENDED"
    bx(-2.87, 1.27, -3.07, -2.53, 0.978, 0.99, gl, 0)  # top pane, flush with the frame: things stand on it
    bx(-2.875, 1.275, -3.105, -3.095, 0.40, 0.95, gl, 0)  # front pane
    for x in (-2.905, 1.305):
        bx(x - 0.005, x + 0.005, -3.075, -2.525, 0.40, 0.95, gl, 0)
    shelves = ((0.40, (("fur_ginger", "ball"), ("wall_mint", "barfi"), ("auto_yellow", "jalebi"), ("wood_dark", "ball"),
                       ("fur_cream", "katli"))),
               (0.67, (("fur_white", "ball"), ("cloth_red", "barfi"), ("fur_ginger", "katli"), ("wall_pink", "barfi"),
                       ("auto_yellow", "ball"))))
    for z0, k, (m, kind) in [(z0, k, s) for z0, sweets in shelves for k, s in enumerate(sweets)]:
        xc, yc, z = -2.45 + k * 0.84, -2.8, z0
        bx(xc - 0.36, xc + 0.36, yc - 0.22, yc + 0.22, z, z + 0.03, "tin", 0)
        z += 0.03
        if kind == "ball":
            for dx in (-0.2, 0, 0.2):
                for dy in (-0.09, 0.09):
                    add(lib.blob("sweet", (0.15, 0.15, 0.13), (xc + dx, yc + dy, z), mat=m, segments=6, rings=4))
        elif kind == "barfi":
            for dx in (-0.21, -0.07, 0.07, 0.21):
                for dy in (-0.09, 0.09):
                    bx(xc + dx - 0.06, xc + dx + 0.06, yc + dy - 0.08, yc + dy + 0.08, z, z + 0.07, m, 0)
                    bx(xc + dx - 0.06, xc + dx + 0.06, yc + dy - 0.08, yc + dy + 0.08, z + 0.07, z + 0.085,
                       "fur_white", 0)
        elif kind == "jalebi":
            for dx, dy, lv in ((-0.18, -0.08, 0), (0.0, 0.08, 0), (0.18, -0.06, 0), (-0.08, 0.0, 1), (0.1, 0.0, 1)):
                add(lib.tube("jalebi", [(xc + dx + 0.07 * math.cos(a * 0.9), yc + dy + 0.07 * math.sin(a * 0.9),
                                         z + 0.03 + lv * 0.04) for a in range(6)], 0.022, sides=4, mat=m))
        else:
            for dx in (-0.22, -0.07, 0.08, 0.23):
                for dy in (-0.09, 0.09):
                    add(lib.box("katli", (0.12, 0.12, 0.03), (xc + dx, yc + dy, z), rot=(0, 0, 45), mat=m, bevel=0))
    # on the counter top: the payment-code standee (a white acrylic stand) and the menu card on a little easel
    qx, mx, top = 0.75, -2.2, 0.99
    bx(qx - 0.13, qx + 0.13, -2.88, -2.76, top, top + 0.02, "fur_white", 0)
    bx(qx - 0.125, qx + 0.125, -2.835, -2.815, top + 0.02, top + 0.35, "fur_white", 0)
    lib.sign("qr_f", (0.22, 0.3), (qx, -2.84, top + 0.185), mat="cream")  # 5 mm proud of the stand
    lean = 14  # the menu leans back on its easel
    sl, cl = math.sin(math.radians(lean)), math.cos(math.radians(lean))
    add(lib.box("easel_back", (0.33, 0.012, 0.46), (mx, -2.78, top), rot=(-lean, 0, 0), mat="wood_dark", bevel=0))
    for s in (-1, 1):
        add(lib.tube("easel_leg", [(mx + s * 0.13, -2.69, top + 0.42), (mx + s * 0.15, -2.56, top)], 0.008,
                     mat="wood_dark"))
    bx(mx - 0.17, mx + 0.17, -2.86, -2.8, top, top + 0.025, "wood_dark", 0)  # the lip the card stands in
    lib.sign("menu_f", (0.3, 0.42), (mx, -2.792 + 0.21 * sl, top + 0.025 + 0.21 * cl), rot=(-lean, 0, 0),
             mat="cream")

    # the halwai's stool beside the kadhai, at the street edge of the shop floor; he sits facing the street
    tx, ty, seat = 2.95, -2.95, 0.165 + 0.44
    add(lib.cyl("stool", 0.19, 0.05, (tx, ty, seat - 0.05), sides=10, mat="wood_light", bevel=0))
    for a in (45, 135, 225, 315):
        ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
        add(lib.tube("stool_leg", [(tx + 0.12 * ca, ty + 0.12 * sa, seat - 0.05), (tx + 0.16 * ca, ty + 0.16 * sa, 0.165)],
                     0.016, mat="wood_dark"))
    lib.empty("spawn_sit_f", (tx, ty, seat))  # rot 0: facing -y, the street

    # back wall of the shop: shelves of sweet boxes and jars, a tube light, a calendar
    y = gy0
    for z in (1.25, 1.8):
        bx(-2.95, 1.9, y - 0.32, y, z - 0.04, z, "wood_light", 0)
        for i in range(9):
            x = -2.8 + i * 0.52
            if i % 3 == 2:
                add(lib.cyl("jar", 0.1, 0.26, (x, y - 0.16, z), mat="glass", sides=8, bevel=0))
                add(lib.cyl("jar_lid", 0.105, 0.05, (x, y - 0.16, z + 0.26), mat="cloth_red", sides=8, bevel=0))
            else:
                for j, mm in enumerate(("cloth_red", "auto_yellow", "wall_pink")[i % 3:] + ("tarp_blue",)):
                    bx(x - 0.17, x + 0.17, y - 0.28, y - 0.04, z + j * 0.1, z + j * 0.1 + 0.09, mm, 0)
    bx(-1.0, 0.2, y - 0.08, y, 2.48, 2.56, "fur_white", 0)
    add(lib.cyl("tube", 0.03, 1.1, (-0.4, y - 0.1, 2.52), rot=(0, 90, 0), anchor="center", sides=8,
                mat=lib.emit("tube_white"), bevel=0))
    bx(2.2, 2.75, y - 0.02, y, 1.4, 2.1, "fur_white", 0)
    bx(2.25, 2.7, y - 0.03, y - 0.02, 1.75, 2.05, "plum", 0)
    lib.light("shop", (-0.6, -2.5, 2.3), "amber_window", radius=3.0, intensity=1.0, flicker=0)

    # the kadhai on a clay stove at the front corner, coals glowing, jalebis in the oil
    sx, sy = 2.05, -3.05
    bx(sx - 0.42, sx + 0.42, sy - 0.32, sy + 0.32, -0.4, 0.7, "terracotta", 0.06)
    bx(sx - 0.2, sx + 0.2, sy - 0.33, sy - 0.3, 0.15, 0.42, "plastic_black", 0)
    bx(sx - 0.15, sx + 0.15, sy - 0.34, sy - 0.32, 0.18, 0.32, lib.emit("coral_neon"), 0)
    add(lib.cyl("kadhai", 0.3, 0.24, (sx, sy, 0.7), radius_top=0.45, sides=12, mat="plastic_black", bevel=0))
    add(lib.cyl("oil", 0.42, 0.012, (sx, sy, 0.94), sides=12, mat="wall_ochre", bevel=0))
    for s in (-1, 1):
        add(lib.tube("kadhai_ear", [(sx + s * 0.43, sy - 0.08, 0.9), (sx + s * 0.53, sy, 0.92),
                                    (sx + s * 0.43, sy + 0.08, 0.9)], 0.02, mat="plastic_black"))
    for dx, dy in ((-0.18, 0.05), (0.12, -0.12), (0.1, 0.18)):
        add(lib.tube("jalebi", [(sx + dx + 0.08 * math.cos(a * 0.9), sy + dy + 0.08 * math.sin(a * 0.9), 0.965)
                                for a in range(6)], 0.022, sides=4, mat="auto_yellow"))
    add(lib.tube("ladle", [(sx + 0.25, sy - 0.1, 0.96), (sx + 0.55, sy - 0.25, 1.35)], 0.015, mat="steel"))

    # painted advertisement on the side wall (the corner faces a lane)
    bx(3.45, 3.53, 0.12, 2.68, 0.92, 2.68, "plum", 0.02)
    lib.sign("wall_f", (2.4, 1.6), (3.532, 1.4, 1.8), rot=(0, 0, 90), mat="cream")

    # sides and back
    faces(2.2, 3.45, -1.9, 3.15)
    window("e", 1.6, 4.0, 0.9, 1.2, True, 0.15)
    faces(-3.45, 3.45, gy0, 3.15)
    for u, zb, lit in ((-1.6, 1.0, False), (1.6, 4.0, True), (-1.6, 4.0, False)):
        window("n", u, zb, 0.9, 1.2, lit, 0.15)
    window("w", 1.0, 4.0, 0.8, 1.1, True, 0.12)
    downpipe(-3.52, 2.9, 6.1)

    # roof: the stair room (mumty) with the tank on top, washing on a line
    bx(0.6, 2.5, 1.3, 2.95, 6.1, 8.2, W)
    bx(0.5, 2.6, 1.2, 3.05, 8.2, 8.3, "cream", 0)
    faces(0.6, 2.5, 1.3, 2.95)
    door(1.15, 1.95, 6.12, 1.9, D, lock=False)
    tank(1.55, 2.15, 8.3, s=0.8)
    clothesline(-3.0, -0.4, 0.3, 6.1, ((0.2, 0.45, 0.6, "tarp_blue"), (0.5, 0.5, 0.45, "auto_yellow"),
                                       (0.78, 0.4, 0.55, "plum")))

    col("body", -3.5, 3.5, gy0, 3.25, -1.0, 6.95)
    col("upper", -3.5, 2.2, -3.2, gy0, 2.9, 6.95)
    col("shop_floor", -3.1, 3.5, -3.25, gy0, -1.0, 0.165)
    col("wall_w", -3.5, -3.1, -3.25, gy0, -1.0, 3.0)
    col("counter", -2.93, 1.33, -3.13, -2.47, -1.0, 0.99)
    col("stove", sx - 0.42, sx + 0.42, sy - 0.32, sy + 0.32, -1.0, 0.94)
    # invisible: the cat may stand on the counter top but not get behind it, and never into the hot oil
    col("guard_shop", -3.1, 3.5, -2.47, -2.37, -1.0, 2.8)
    col("guard_kadhai", sx - 0.5, sx + 0.5, sy - 0.4, sy + 0.4, 0.94, 2.3)
    col("column", px - 0.2, px + 0.2, py - 0.2, py + 0.2, 0.0, 2.88)


# ---------------------------------------------------------------- g: clinic


def build_g():
    """Single-storey clinic, 7.5 x 6: a verandah with three pillars and two steps, a bench, a water cooler,
    a lit green plus, a board, a notice board, a hand pump and a plant in front."""
    plinth(-3.75, 3.75, -3.0, 3.0, top=0.4)
    x0, x1, y0, y1 = -3.65, 3.65, -1.5, 2.9
    bx(x0, x1, y0, y1, 0.4, 3.0, W)
    faces(x0, x1, y0, y1)
    band(x0, x1, y0, y1, BAND, 0.4, 1.2)
    bx(x0, x1, -2.95, y0, 0.4, 0.415, "terracotta", 0)  # verandah floor
    roof(-3.7, 3.7, -3.05, 2.95, 3.0, W, h=0.5)
    bx(-3.72, 3.72, -3.08, y0, 2.78, 3.0, T, 0.02)  # verandah slab with its fascia
    # two steps up to the verandah, in front of the door
    bx(-2.4, -0.4, -3.3, -3.0, -0.6, 0.27, "concrete", 0.03)
    bx(-2.4, -0.4, -3.6, -3.3, -0.6, 0.14, "concrete", 0.03)
    for x in (-3.4, 0.0, 3.4):
        bx(x - 0.19, x + 0.19, -2.99, -2.61, 0.415, 0.75, BAND, 0.03)
        bx(x - 0.14, x + 0.14, -2.94, -2.66, 0.75, 2.62, T, 0.02)
        bx(x - 0.19, x + 0.19, -2.99, -2.61, 2.62, 2.78, T, 0.03)

    door(-2.1, -1.42, 0.415, 2.1, D)
    door(-1.38, -0.7, 0.415, 2.1, D, lock=False)
    window("s", -3.0, 1.3, 0.8, 1.2, True, 0)
    window("s", 1.35, 1.45, 1.0, 1.1, False, 0)
    # tube light above the door, the notice board beside it
    bx(-2.0, -0.8, y0 - 0.06, y0, 2.48, 2.56, "fur_white", 0)
    add(lib.cyl("tube", 0.03, 1.1, (-1.4, y0 - 0.08, 2.52), rot=(0, 90, 0), anchor="center", sides=8,
                mat=lib.emit("tube_white"), bevel=0))
    lib.light("verandah", (-0.6, -2.3, 2.3), "tube_white", radius=3.0, intensity=1.0, flicker=0)
    bx(-0.56, 0.46, y0 - 0.05, y0, 1.25, 2.05, "wood_dark", 0.015)
    lib.sign("notice_g", (0.9, 0.7), (-0.05, y0 - 0.052, 1.65), mat="cream")

    # wooden bench under the window
    for x in (0.7, 2.0):
        for y in (-1.95, -1.62):
            bx(x - 0.03, x + 0.03, y - 0.03, y + 0.03, 0.415, 0.86, "wood_dark", 0)
    bx(0.6, 2.1, -2.0, -1.57, 0.84, 0.9, "wood_light", 0.015)
    for z in (1.0, 1.2):
        bx(0.6, 2.1, -1.6, -1.55, z, z + 0.12, "wood_light", 0.01)
    for x in (0.6, 2.04):  # end posts that carry the backrest slats
        bx(x, x + 0.06, -1.6, -1.55, 0.88, 1.32, "wood_light", 0.01)
    # steel water cooler with two taps and a chained glass
    bx(2.45, 3.05, -2.0, -1.55, 0.415, 1.45, "tin", 0.04)
    bx(2.5, 3.0, -1.95, -1.6, 1.45, 1.5, "steel", 0.02)
    bx(2.5, 3.0, -2.08, -1.98, 0.55, 0.6, "steel", 0.01)
    for x in (2.6, 2.9):
        add(lib.tube("tap", [(x, -2.0, 0.95), (x, -2.1, 0.95), (x, -2.1, 0.88)], 0.02, mat="steel"))
    add(lib.cyl("glass", 0.04, 0.1, (2.75, -2.04, 0.6), radius_top=0.05, mat="steel", sides=8, bevel=0.01))
    # board on the parapet over the verandah, the lit green plus beside it
    faces(-3.7, 3.7, -3.05, 2.95)
    board("shop_g", -0.4, 3.25, 3.6, 0.7, "auto_green", d=0.06)
    gx, gy, gz = 2.75, -3.17, 3.28
    glow_box("glow_plus", [
        lib.box("pbox", (0.56, 0.22, 0.56), (gx, gy, gz), anchor="center", mat=lib.emit("tube_white"), bevel=0.02),
        lib.box("plus_v", (0.14, 0.03, 0.44), (gx, gy - 0.12, gz), anchor="center", mat=lib.emit("plus_green"),
                bevel=0),
        lib.box("plus_h", (0.44, 0.03, 0.14), (gx, gy - 0.12, gz), anchor="center", mat="plus_green", bevel=0),
        lib.box("plus_v2", (0.03, 0.14, 0.44), (gx + 0.29, gy, gz), anchor="center", mat="plus_green", bevel=0),
        lib.box("plus_h2", (0.03, 0.14, 0.14), (gx + 0.29, gy, gz), anchor="center", mat="plus_green", bevel=0)])
    bx(gx - 0.05, gx + 0.05, gy + 0.11, -3.05, gz - 0.05, gz + 0.05, "steel", 0)
    bpy.data.objects["sign_shop_g"].location.y -= 0.004  # off the board's face

    # in front: a hand pump on its platform with a bucket, a big potted plant
    bx(2.25, 3.5, -3.6, -3.02, -0.5, 0.1, "concrete", 0.03)
    pxp, pyp = 2.95, -3.3
    add(lib.cyl("pump", 0.09, 0.62, (pxp, pyp, 0.1), sides=10, mat="tarp_blue", bevel=0.02))
    bx(pxp - 0.12, pxp + 0.12, pyp - 0.12, pyp + 0.12, 0.1, 0.2, "tarp_blue", 0.02)
    bx(pxp - 0.11, pxp + 0.11, pyp - 0.11, pyp + 0.11, 0.72, 1.0, "tarp_blue", 0.03)
    add(lib.tube("spout", [(pxp - 0.08, pyp, 0.66), (pxp - 0.32, pyp, 0.62), (pxp - 0.36, pyp, 0.55)], 0.035,
                 mat="tarp_blue"))
    add(lib.tube("handle", [(pxp + 0.05, pyp, 0.96), (pxp + 0.5, pyp, 1.22)], 0.03, mat="steel"))
    add(lib.cyl("bucket", 0.13, 0.26, (pxp - 0.42, pyp, 0.1), radius_top=0.16, mat="tin", sides=10, bevel=0.02))
    bx(-3.45, -2.85, -3.6, -3.0, -0.5, 0.02, "concrete", 0.03)  # a pad that carries the pot to the true ground
    plant_pot(-3.15, -3.3, 0.02, 1.5, "leaf_dark")

    # sides and back (the faces were last set to the parapet outline: put them back on the walls)
    faces(x0, x1, y0, y1)
    for u, lit in ((-1.8, True), (1.8, False)):
        window("n", u, 1.3, 0.9, 1.1, lit, 0.15)
    window("e", 0.7, 1.3, 0.8, 1.1, False, 0.15)
    window("w", 0.7, 1.3, 0.8, 1.1, True, 0.15)
    downpipe(3.72, 2.6, 3.0)

    # roof: tank and an old TV aerial
    tank(2.2, 1.4, 3.0, s=0.85)
    add(lib.tube("aerial", [(-2.4, 1.8, 3.0), (-2.4, 1.8, 5.2)], 0.025, mat="steel"))
    for z, w in ((4.6, 0.7), (4.85, 0.55), (5.1, 0.4)):
        add(lib.tube("aerial_bar", [(-2.4 - w / 2, 1.8, z), (-2.4 + w / 2, 1.8, z)], 0.015, mat="steel"))

    col("body", -3.75, 3.75, y0, 3.0, -1.0, 3.6)
    col("verandah", -3.75, 3.75, -3.0, y0, -1.0, 0.415)
    rise, run = 0.42, 0.6
    a = math.atan2(rise, run)
    nrm = (0, -math.sin(a), math.cos(a))
    mid = (-1.4, -3.3, 0.0 + rise / 2)
    lib.collider_box("steps", (2.0, math.hypot(rise, run), 0.3), tuple(mid[i] - 0.15 * nrm[i] for i in range(3)),
                     rot=(math.degrees(a), 0, 0), anchor="center")
    col("bench", 0.6, 2.1, -2.0, y0, 0.4, 0.9)
    col("cooler", 2.45, 3.05, -2.08, y0, 0.4, 1.5)
    col("pump", 2.25, 3.5, -3.6, -3.02, -0.4, 1.0)
    col("pillar", -0.19, 0.19, -2.99, -2.61, 0.4, 2.78)
    col("pot", -3.42, -2.88, -3.57, -3.03, -0.2, 0.36)


# ---------------------------------------------------------------- h: haveli


def peel(face, u, z, s, k):
    """A patch where the top coat has flaked off, showing the older colour under it."""
    rs = (1.0, 0.7, 0.95, 0.55, 1.1, 0.75, 0.9)[k % 7:] + (1.0, 0.7, 0.95, 0.55, 1.1, 0.75, 0.9)[:k % 7]
    pts = [(1.3 * s * r * math.cos(i * 2 * math.pi / 7), s * r * math.sin(i * 2 * math.pi / 7)) for i, r in
           enumerate(rs)]
    if face == "s":
        add(lib.extrude("peel", pts, 0.02, (u, F["s"] - 0.005, z), plane="xz", mat="peel", bevel=0))
    else:
        add(lib.extrude("peel", pts, 0.02, (F["e"] + 0.005, u, z), plane="xz", rot=(0, 0, 90), mat="peel", bevel=0))


def arch_window(xc, zb, w, h, lit):
    """Tall haveli window with a round head: trim surround, closed shutters or a lit pane with a grille,
    a sill on two carved brackets."""
    y = F["s"]
    m = bf.GLOW if lit else D
    bx(xc - w / 2, xc + w / 2, y - 0.03, y, zb, zb + h, m, 0)
    half_disc(xc, y - 0.015, 0.03, w / 2, zb + h, m)
    if lit:
        for i in (1, 2):
            x = xc - w / 2 + i * w / 3
            bx(x - 0.015, x + 0.015, y - 0.07, y - 0.04, zb, zb + h, "plastic_black", 0)
        bx(xc + w / 2 - w * 0.35, xc + w / 2, y - 0.04, y - 0.03, zb + 0.04, zb + h, "cloth_red", 0)
    else:
        bx(xc - 0.015, xc + 0.015, y - 0.05, y - 0.03, zb, zb + h, "plastic_black", 0)
        for x0 in (xc - w / 2 + 0.06, xc + 0.05):
            for z in (zb + 0.1, zb + h * 0.55):
                bx(x0, x0 + w / 2 - 0.11, y - 0.05, y - 0.03, z, z + h * 0.35, "wood_dark", 0)
    arch_frame(xc, y, 0.08, w + 0.24, w, zb, zb + h, zb + h + w / 2 + 0.14, T)
    bx(xc - w / 2 - 0.18, xc + w / 2 + 0.18, y - 0.18, y, zb - 0.1, zb, T, 0)
    for s in (-1, 1):
        bracket(xc + s * (w / 2 + 0.02), y, zb - 0.1, 0.3, T)


def build_h():
    """Old haveli, 8 x 7, two storeys: deep arched doorway with a studded double door, a jharokha on carved
    brackets above it, a painted border under the parapet, a niche with a diya, a stone bench along the front."""
    x0, x1, y0, y1 = -3.9, 3.9, -2.6, 3.4
    plinth(-4.0, 4.0, -2.7, 3.5, top=0.2)
    bx(x0, x1, y0, y1, 0.2, 6.4, W)
    faces(x0, x1, y0, y1)
    band(x0, x1, y0, y1, BAND, 0.2, 1.0)
    bx(x0 - 0.08, x1 + 0.08, y0 - 0.08, y1 + 0.08, 3.15, 3.33, T, 0.02)  # string course between the floors
    roof(x0, x1, y0, y1, 6.4, W, h=0.6)
    for i in range(14):  # kangura merlons on the front coping
        x = x0 + 0.25 + i * (x1 - x0 - 0.5) / 13
        bx(x - 0.12, x + 0.12, y0 - 0.02, y0 + 0.2, 7.1, 7.32, "cream", 0)
        add(lib.blob("merlon", (0.24, 0.22, 0.16), (x, y0 + 0.09, 7.32), mat="cream", anchor="center", segments=6,
                     rings=3))
    # painted border along the top of the wall: a band with diamonds, trim lines above and below
    bx(x0 - 0.02, x1 + 0.02, y0 - 0.02, y1 + 0.02, 5.8, 6.25, BAND, 0)
    bx(x0 - 0.035, x1 + 0.035, y0 - 0.035, y1 + 0.035, 5.76, 5.81, T, 0)
    bx(x0 - 0.035, x1 + 0.035, y0 - 0.035, y1 + 0.035, 6.24, 6.29, T, 0)
    for i in range(16):
        x = x0 + 0.25 + i * (x1 - x0 - 0.5) / 15
        add(lib.box("dia", (0.2, 0.02, 0.2), (x, y0 - 0.03, 6.025), rot=(0, 45, 0), anchor="center",
                    mat="auto_yellow" if i % 2 else "cloth_red", bevel=0))
    for xs in (x0 - 0.03, x1 + 0.03):
        for i in range(12):
            y = y0 + 0.25 + i * (y1 - y0 - 0.5) / 11
            add(lib.box("dia", (0.2, 0.02, 0.2), (xs, y, 6.025), rot=(0, 45, 90), anchor="center",
                        mat="auto_yellow" if i % 2 else "cloth_red", bevel=0))

    # the deep arched doorway: a projecting sandstone frame, a studded double door with an arched head
    arch_frame(0.0, y0, 0.65, 2.5, 1.5, -1.0, 2.1, 3.05, T)
    bx(-0.75, 0.75, -3.3, y0, -1.0, 0.2, "concrete", 0.02)  # threshold step
    for s in (-1, 1):
        bx(s * 0.75 if s < 0 else 0.0, 0.0 if s < 0 else 0.75, y0 - 0.06, y0, 0.2, 2.1, D, 0)
    half_disc(0.0, y0 - 0.03, 0.06, 0.75, 2.1, D)
    bx(-0.02, 0.02, y0 - 0.08, y0 - 0.06, 0.2, 2.1, "plastic_black", 0)
    for z in (0.55, 1.25, 1.95):  # iron straps
        bx(-0.72, 0.72, y0 - 0.08, y0 - 0.06, z - 0.03, z + 0.03, "plastic_black", 0)
    for x in (-0.6, -0.4, -0.2, 0.2, 0.4, 0.6):  # brass studs
        for z in (0.4, 0.75, 0.95, 1.45, 1.65):
            bx(x - 0.03, x + 0.03, y0 - 0.1, y0 - 0.06, z - 0.03, z + 0.03, "auto_yellow", 0)
    for x in (-0.15, 0.15):  # ring knockers
        add(lib.tube("knocker", [(x + 0.08 * math.sin(a * math.pi / 4), y0 - 0.1, 1.2 + 0.08 * math.cos(a * math.pi / 4))
                                 for a in range(9)], 0.016, sides=4, mat="plastic_black"))
    for s in (-1, 1):  # lotus rosettes on the spandrels
        add(lib.blob("rosette", (0.22, 0.06, 0.22), (s * 0.95, y0 - 0.66, 2.72), mat="cloth_red", anchor="center",
                     segments=8, rings=4))

    # jharokha above the door: corbelled base on three carved brackets, three small arches, curved roof
    for x in (-0.85, 0.0, 0.85):
        bracket(x, y0, 3.55, 1.0, "wood_dark")
    bx(-1.15, 1.15, -3.4, y0, 3.55, 3.7, "wood_dark", 0.02)
    add(lib.blob("pendant", (0.22, 0.22, 0.3), (0, -3.2, 3.32), mat="wood_dark", segments=8, rings=5))
    bx(-1.1, 1.1, -3.35, -3.25, 3.7, 4.25, "wood_light", 0.015)
    for x in (-0.68, 0.0, 0.68):
        bx(x - 0.24, x + 0.24, -3.37, -3.35, 3.8, 4.15, "wood_dark", 0)
    for s in (-1, 1):
        bx(s * 1.1 - 0.05, s * 1.1 + 0.05, -3.35, y0, 3.7, 4.25, "wood_light", 0)
    bx(-1.0, 1.0, y0 - 0.05, y0, 4.25, 5.1, bf.GLOW, 0)  # lit room behind the arches
    bx(0.2, 0.75, y0 - 0.07, y0 - 0.05, 4.25, 5.05, "plum", 0)  # a curtain
    for x in (-1.05, -0.35, 0.35, 1.05):
        bx(x - 0.045, x + 0.045, -3.34, -3.26, 4.25, 5.05, "wood_dark", 0)
        bx(x - 0.045, x + 0.045, -3.0, -2.91, 4.25, 5.05, "wood_dark", 0)
    for xc in (-0.7, 0.0, 0.7):
        add(lib.extrude("jh_arch", [(-0.31, 0), (-0.27, 0)] + arc(0, 0, 0.27, 180, 0, 6)[1:-1] +
                        [(0.27, 0), (0.31, 0), (0.31, 0.34), (-0.31, 0.34)], 0.08, (xc, -3.29, 4.72), plane="xz",
                        mat="wood_light", bevel=0))
    for s in (-1, 1):  # side openings: a post at the wall and a solid side above the rail
        bx(s * 1.1 - 0.05, s * 1.1 + 0.05, y0 - 0.15, y0, 4.25, 5.06, "wood_dark", 0)
    bx(-1.2, 1.2, -3.42, y0, 5.06, 5.14, "wood_dark", 0.02)
    roof_pts = [(-0.05, 0), (0.95, 0), (0.9, 0.14), (0.74, 0.3), (0.5, 0.42), (0.22, 0.47), (-0.05, 0.47)]
    add(lib.extrude("bangla", roof_pts, 2.5, (0, y0, 5.14), plane="xz", rot=(0, 0, -90), mat=T, bevel=0.02))
    add(lib.blob("finial", (0.16, 0.16, 0.26), (0, -3.15, 5.54), mat="auto_yellow", segments=8, rings=5))

    # niche with a diya to the left of the door, the number plate to the right
    nx = -1.75
    bx(nx - 0.32, nx + 0.32, y0 - 0.16, y0, 1.0, 1.06, T, 0.01)
    bx(nx - 0.2, nx + 0.2, y0 - 0.01, y0, 1.06, 1.45, "wood_dark", 0)
    half_disc(nx, y0 - 0.005, 0.01, 0.2, 1.45, "wood_dark")
    arch_frame(nx, y0, 0.1, 0.6, 0.4, 1.06, 1.45, 1.78, T)
    add(lib.blob("diya", (0.16, 0.11, 0.06), (nx, y0 - 0.09, 1.06), mat="terracotta", segments=8, rings=4))
    lib.blob("glow_diya", (0.05, 0.05, 0.1), (nx, y0 - 0.09, 1.11), mat=bf.GLOW, segments=8, rings=5)
    add(lib.blob("soot", (0.22, 0.01, 0.3), (nx, y0 - 0.012, 1.75), mat="fur_charcoal", segments=8, rings=4))
    lib.light("diya", (nx, y0 - 0.45, 1.25), "amber_window", radius=2.0, intensity=1.0, flicker=1)
    bx(1.33, 1.87, y0 - 0.02, y0, 1.47, 1.73, "auto_yellow", 0.006)
    lib.sign("house_h", (0.5, 0.25), (1.6, y0 - 0.022, 1.6), mat="cream")

    # chabutra: the stone bench along the front on both sides of the door, a clay pot on it
    for a0, a1 in ((-3.95, -1.25), (1.25, 3.95)):
        bx(a0, a1, -3.4, y0, -1.0, 0.42, "slate", 0.03)
        bx(a0 - 0.04, a1 + 0.04, -3.45, y0, 0.42, 0.5, "concrete", 0.02)
    add(lib.blob("matka", (0.36, 0.36, 0.34), (3.3, -3.0, 0.5), mat="terracotta", segments=10, rings=6))
    add(lib.cyl("matka_lid", 0.11, 0.04, (3.3, -3.0, 0.83), mat="steel", sides=8, bevel=0.01))

    # windows: high grilled ones below, tall arched ones above
    window("s", -2.9, 1.55, 0.7, 0.8, False, 0)
    window("s", 2.9, 1.55, 0.7, 0.8, True, 0)
    arch_window(-2.75, 3.75, 0.8, 1.35, False)
    arch_window(2.75, 3.75, 0.8, 1.35, True)
    for u, zb, lit in ((-1.8, 1.4, True), (1.8, 1.4, False), (-1.8, 4.0, False), (1.8, 4.0, True)):
        window("n", u, zb, 0.8, 1.1, lit, 0)  # no sunshades: each costs ~100 tris
    for face, lits in (("e", (False, True)), ("w", (True, False))):
        for u, zb, lit in ((0.8, 1.4, lits[0]), (0.8, 4.0, lits[1])):
            window(face, u, zb, 0.7, 1.1, lit, 0)

    # flaking paint
    for k, (u, z, s) in enumerate(((-3.35, 2.4, 0.32), (-1.6, 5.3, 0.26), (1.75, 2.55, 0.22), (3.5, 5.15, 0.3),
                                   (-3.55, 4.9, 0.18), (1.3, 3.75, 0.16))):
        peel("s", u, z, s, k)
    for k, (u, z, s) in enumerate(((-1.4, 2.3, 0.35), (2.2, 4.9, 0.28), (2.6, 1.9, 0.2))):
        peel("e", u, z, s, k + 3)
    downpipe(-3.97, 3.1, 6.4)

    tank(2.0, 2.0, 6.4, s=0.9)
    clothesline(-3.0, 0.2, 1.4, 6.4, ((0.25, 0.5, 0.55, "cloth_red"), (0.55, 0.45, 0.6, "fur_white"),
                                      (0.8, 0.4, 0.45, "tarp_blue")))

    col("body", -4.0, 4.0, -2.7, 3.5, -1.0, 7.2)
    col("chabutra_w", -3.99, -1.25, -3.45, -2.6, -1.0, 0.5)
    col("chabutra_e", 1.25, 3.99, -3.45, -2.6, -1.0, 0.5)
    col("jamb_w", -1.25, -0.75, -3.25, -2.6, -1.0, 3.05)
    col("jamb_e", 0.75, 1.25, -3.25, -2.6, -1.0, 3.05)
    col("step", -0.75, 0.75, -3.3, -2.6, -1.0, 0.2)


# ---------------------------------------------------------------- build


BUILDERS = {"f": build_f, "g": build_g, "h": build_h}
PREV = "tools/blender/out/previews/"


def build(key):
    name = "filler_" + key
    lib.reset()
    B.clear()
    lib.PALETTE.update(ROLES[key])
    lib.asset(name, kind="building")
    bf.GLOW = lib.emit("amber_window")
    BUILDERS[key]()
    trim = lib.mat("paint_trim")
    for o in B:  # build_fillers draws trim in cream; here it is the repaintable trim role
        for i, m in enumerate(o.data.materials):
            if m is not None and m.name == "cream":
                o.data.materials[i] = trim
    lib.join(B, "body")
    lib.render_preview(PREV + name, views=("iso", "front"))
    lib.finish(name, previews=False)


def lineup():
    """f, g, h beside filler_b and home, to judge them as one street."""
    lib.reset()
    x = 0.0
    for name, w in (("home", 9.2), ("filler_b", 6.0), ("filler_f", 7.0), ("filler_g", 7.5), ("filler_h", 8.0)):
        with bpy.data.libraries.load(lib._path(f"tools/blender/out/{name}.blend")) as (src, dst):
            dst.objects = list(src.objects)
        for o in dst.objects:
            bpy.context.scene.collection.objects.link(o)
            if o.parent is None:
                o.location.x += x + w / 2
        x += w + 0.4
    lib.render_preview(PREV + "filler2_lineup", views=("iso", "front"), size=(1600, 720))


def main():
    args = lib.argv()
    keys = [a for a in args if a in BUILDERS] or ([] if args else list(BUILDERS))
    for k in keys:
        build(k)
    if not args or "line" in args:
        lineup()


lib.run(main)
