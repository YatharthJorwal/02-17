"""The tapri: a Delhi roadside chai stall at 02:17. Wooden stall on a low plinth, tin roof weighed down with
a tyre and bricks, a blue tarpaulin awning on bamboo poles, a counter with a gap at the right, the stove still
lit under a dented kettle, glasses the cat can knock over, biscuit jars, crisp packets, a bare bulb.
Outside on the right: a bench with somebody's glasses (`auren_glasses`, `pt_auren`). Front faces -Y.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_tapri.py
Writes public/models/tapri.glb, tools/blender/out/tapri.blend and tools/blender/out/previews/tapri*_*.png.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import lib  # noqa: E402

NAME = "tapri"
lib.PALETTE.update({"chai": "#c8925a"})  # milky chai in the pan and glasses

P = 0.12              # plinth top
T = P + 0.85          # counter top
XP, YP = 1.44, 1.14   # post positions
MATKA = (-1.9, -0.55)                              # the water pot on its stand
STEP = ((0.56, 0.3, 0.3), (1.12, -1.38, -0.25))    # doorstep slab: size, base centre (top at 0.05)
ROOF_TILT = -math.degrees(math.atan2(0.15, 2.7))  # back edge 0.15 lower than the front


def roof_z(y):
    return 2.075 - y * 0.15 / 2.7


def build_frame():
    # plinth carried down below ground so no gap shows where the planet curves away. Its top stops 2 cm under
    # the lip, which is the floor: two tops in one plane flickered ("the floor buzzes"). 1 cm wider than the lip
    # all round, so there is no air under the lip's edge on the curve
    lib.box("plinth", (3.08, 2.48, 0.40), (0, 0, -0.3), bevel=0.04, mat="concrete")
    lib.box("plinth_lip", (3.06, 2.46, 0.05), (0, 0, P - 0.05), bevel=0.02, mat="pavement")
    # four posts up to the roof
    for x in (-XP, XP):
        for y in (-YP, YP):
            lib.box("post", (0.12, 0.12, roof_z(y) - P), (x, y, P - 0.02), bevel=0.02, mat="wood_dark")
    # back wall: vertical planks with a rail
    for i in range(10):
        x = -1.35 + i * 0.3
        lib.box("plank_back", (0.28, 0.05, roof_z(1.12) - P - 0.04), (x, 1.12, P), bevel=0.015, mat="wood_light")
    lib.box("rail_back", (2.9, 0.06, 0.08), (0, 1.075, P + 1.0), bevel=0.02, mat="wood_dark")
    # left wall: full height planks; right wall: half height, so the bench side stays open
    for i in range(7):
        y = -0.96 + i * 0.32
        lib.box("plank_left", (0.05, 0.3, roof_z(y) - P - 0.08), (-1.42, y, P), bevel=0.015, mat="wood_light")
        lib.box("plank_right", (0.05, 0.3, 0.9), (1.42, y, P), bevel=0.015, mat="wood_light")
    lib.box("rail_right", (0.08, 2.3, 0.07), (1.415, 0, P + 0.9), bevel=0.02, mat="wood_dark")
    # a calendar nailed to the back wall
    lib.box("calendar", (0.3, 0.02, 0.42), (0.85, 1.085, P + 1.25), bevel=0.006, mat="auto_yellow")
    lib.box("calendar_top", (0.32, 0.04, 0.1), (0.85, 1.08, P + 1.6), bevel=0.006, mat="cloth_red")


def build_roof():
    pivot = lib.empty("roof_pivot", (0, 0, 2.075), rot=(ROOF_TILT, 0, 0))
    parts = [lib.box("roof_sheet", (3.3, 2.75, 0.04), (0, 0, 0), bevel=0.012, mat="tin", parent=pivot)]
    for i in range(12):
        parts.append(lib.cyl("roof_rib", 0.032, 2.77, (-1.54 + i * 0.28, 0, 0.035), rot=(90, 0, 0), sides=8,
                             bevel=0, mat="tin", anchor="center", parent=pivot))
    # an old tyre and two bricks holding the sheet down
    ring = [(0.6 + 0.24 * math.cos(t), 0.35 + 0.24 * math.sin(t), 0.12) for t in (i * math.tau / 12 for i in range(13))]
    parts.append(lib.tube("roof_tyre", ring, 0.07, sides=8, smooth=True, mat="plastic_black", parent=pivot))
    parts.append(lib.box("roof_brick", (0.24, 0.12, 0.08), (-0.9, 0.6, 0.06), rot=(0, 0, 20), bevel=0.015,
                         mat="terracotta", parent=pivot))
    parts.append(lib.box("roof_brick", (0.24, 0.12, 0.08), (-0.2, -0.7, 0.06), rot=(0, 0, -12), bevel=0.015,
                         mat="terracotta", parent=pivot))
    lib.join(parts, "roof")
    bpy.data.objects.remove(pivot)


def build_awning_and_board():
    # painted board standing on the roof's front edge
    lib.box("board", (1.72, 0.05, 0.6), (0, -1.3, roof_z(-1.3) - 0.03), bevel=0.015, mat="wood_dark")
    lib.sign("tapri", (1.6, 0.5), (0, -1.329, roof_z(-1.3) + 0.27), mat="cream")
    for x in (-0.6, 0.6):
        lib.tube("board_strut", [(x, -1.27, roof_z(-1.3) + 0.4), (x, -0.9, roof_z(-0.9) + 0.02)], 0.02, mat="wood_dark")
    # blue tarp sagging out over the front on two bamboo poles (profile in y,z extruded along x)
    n = 8
    y0, y1, z0, z1 = -1.36, -2.16, 2.1, 1.95
    top = []
    for i in range(n + 1):
        t = i / n
        top.append((y0 + (y1 - y0) * t, z0 + (z1 - z0) * t - 0.07 * 4 * t * (1 - t)))
    bottom = [(y, z - 0.045) for y, z in reversed(top)]
    lib.extrude("tarp", top + bottom, 3.1, (0, 0, 0), plane="xz", rot=(0, 0, 90), bevel=0.01, mat="tarp_blue")
    # front valance with a scalloped hem
    lib.box("tarp_valance", (3.12, 0.035, 0.12), (0, y1, z1 - 0.12), bevel=0.012, mat="tarp_blue")
    for i in range(8):
        lib.blob("tarp_scallop", (0.36, 0.035, 0.1), (-1.36 + i * 0.39, y1, z1 - 0.15), mat="tarp_blue",
                 anchor="center", segments=10, rings=6)
    for x in (-1.35, 1.35):
        lib.cyl("bamboo", 0.04, 2.23, (x, -2.12, -0.3), sides=8, mat="wood_light")
        for z in (0.45, 1.0, 1.5):
            lib.cyl("bamboo_node", 0.048, 0.04, (x, -2.12, z), sides=8, bevel=0.01, mat="wood_light")
        lib.tube("tarp_tie", [(x - 0.05, -2.12, 1.8), (x + 0.05, -2.08, 1.86), (x, -2.16, 1.9)], 0.015,
                 mat="cloth_red")
    # crisp packets hanging in strips from a wire under the roof edge
    lib.tube("packet_wire", [(-1.4, -1.2, 2.04), (1.4, -1.2, 2.04)], 0.008, mat="plastic_black")
    colours = ("auto_yellow", "cloth_red", "leaf_light", "tarp_blue")
    for s, x in enumerate((-1.22, 0.42)):
        lib.tube("packet_string", [(x, -1.2, 2.04), (x, -1.2, 1.38)], 0.008, mat="cream")
        for k in range(4):
            m = colours[(k + 2 * s) % 4]
            lib.blob("packet", (0.15, 0.045, 0.17), (x, -1.2, 1.92 - k * 0.17), rot=(0, 8 * (-1) ** k, 0), mat=m,
                     anchor="center", segments=8, rings=6)


def build_counter():
    cx, cy = -0.3, -0.92
    lib.box("counter_body", (2.24, 0.5, 0.81), (cx, cy, P), bevel=0.025, mat="wood_light")
    lib.box("counter_top", (2.32, 0.58, 0.04), (cx, cy, P + 0.81), bevel=0.012, mat="tin")
    lib.box("counter_panel", (2.14, 0.03, 0.56), (cx, cy - 0.26, P + 0.1), bevel=0.012, mat="auto_green")
    lib.box("counter_stripe", (2.16, 0.05, 0.07), (cx, cy - 0.265, P + 0.6), bevel=0.012, mat="auto_yellow")
    lib.box("counter_kick", (2.2, 0.03, 0.08), (cx, cy - 0.262, P), bevel=0.01, mat="wood_dark")
    # back shelves with brackets
    for z in (P + 1.15, P + 1.45):
        lib.box("shelf", (2.7, 0.26, 0.04), (0, 0.96, z), bevel=0.012, mat="wood_dark")
        for x in (-1.0, 0.0, 1.0):
            lib.box("bracket", (0.04, 0.16, 0.1), (x, 1.02, z - 0.1), bevel=0.01, mat="wood_dark")
    # gas cylinder under the counter, pipe up to the stove
    lib.cyl("gas_cyl", 0.15, 0.52, (-0.95, -0.45, P), sides=14, bevel=0.03, mat="cloth_red")
    lib.blob("gas_dome", (0.3, 0.3, 0.14), (-0.95, -0.45, P + 0.45), mat="cloth_red")
    lib.cyl("gas_collar", 0.07, 0.1, (-0.95, -0.45, P + 0.56), sides=10, bevel=0.015, mat="steel")
    lib.tube("gas_pipe", [(-0.95, -0.45, P + 0.66), (-0.9, -0.5, P + 0.85), (-1.15, -0.62, T + 0.05),
                          (-1.15, -0.75, T + 0.04)], 0.016, sides=6, smooth=True, mat="cloth_red")


def build_stove():
    sx, sy = -1.0, -0.86
    lib.box("stove", (0.42, 0.3, 0.08), (sx, sy, T), bevel=0.02, mat="steel")
    lib.box("stove_front", (0.38, 0.02, 0.05), (sx, sy - 0.15, T + 0.015), bevel=0.008, mat="plastic_black")
    lib.blob("stove_knob", (0.05, 0.04, 0.05), (sx + 0.1, sy - 0.17, T + 0.04), mat="plastic_black", anchor="center",
             segments=8, rings=5)
    lib.cyl("burner", 0.075, 0.025, (sx, sy, T + 0.08), sides=12, bevel=0.008, mat="plastic_black")
    for a in (90, 210, 330):
        r = math.radians(a)
        lib.box("pan_prong", (0.12, 0.025, 0.065), (sx + 0.1 * math.cos(r), sy + 0.1 * math.sin(r), T + 0.075),
                rot=(0, 0, a), bevel=0.008, mat="plastic_black")
    # flame: blue ring with orange tips; its own node so the engine can halo it
    flame = [lib.tube("flame_ring", [(sx + 0.06 * math.cos(t), sy + 0.06 * math.sin(t), T + 0.11)
                                     for t in (i * math.tau / 10 for i in range(11))], 0.012, sides=6, smooth=True,
                      mat="screen_blue")]
    for i in range(8):
        t = i * math.tau / 8
        flame.append(lib.cone("flame_tip", 0.026, 0.09, (sx + 0.065 * math.cos(t), sy + 0.065 * math.sin(t), T + 0.106),
                              sides=6, bevel=0, mat="coral_neon"))
    lib.join(flame, "glow_stove")
    lib.light("stove", (sx, sy - 0.1, T + 0.3), "amber_window", radius=2.0, intensity=0.8, flicker=1)

    # big dented kettle: lumpy body, lid, knob, spout, handle
    kz = T + 0.14
    lib.blob("kettle", (0.36, 0.32, 0.27), (sx, sy, kz), rot=(0, 4, 8), mat="tin")
    lib.blob("kettle_dent", (0.2, 0.18, 0.16), (sx - 0.1, sy - 0.08, kz + 0.04), rot=(0, -20, 0), mat="tin")
    lib.cyl("kettle_lid", 0.09, 0.04, (sx, sy, kz + 0.24), sides=12, bevel=0.012, mat="steel")
    lib.blob("kettle_knob", (0.05, 0.05, 0.05), (sx, sy, kz + 0.28), mat="plastic_black")
    lib.tube("kettle_spout", [(sx + 0.13, sy, kz + 0.08), (sx + 0.22, sy - 0.02, kz + 0.15),
                              (sx + 0.27, sy - 0.03, kz + 0.25)], 0.025, sides=8, smooth=True, mat="tin")
    lib.tube("kettle_handle", [(sx - 0.1, sy, kz + 0.22), (sx - 0.08, sy, kz + 0.38), (sx + 0.08, sy, kz + 0.38),
                               (sx + 0.1, sy, kz + 0.22)], 0.018, sides=6, smooth=True, mat="plastic_black")
    

def build_counter_props():
    # chai pan (patila) with a handle, chai inside
    px, py = -0.58, -0.84
    lib.cyl("pan", 0.12, 0.12, (px, py, T), sides=14, bevel=0.015, mat="steel")
    lib.cyl("pan_chai", 0.1, 0.012, (px, py, T + 0.118), sides=14, bevel=0, mat="chai")  # 1 cm over the rim
    lib.box("pan_handle", (0.2, 0.04, 0.025), (px + 0.2, py - 0.03, T + 0.1), rot=(0, -8, -10), bevel=0.01,
            mat="plastic_black")
    # steel strainer lying by the pan
    sx, sy = -0.36, -1.04
    ring = [(sx + 0.06 * math.cos(t), sy + 0.06 * math.sin(t), T + 0.025) for t in (i * math.tau / 10 for i in range(11))]
    lib.tube("strainer_rim", ring, 0.012, sides=6, smooth=True, mat="steel")
    lib.blob("strainer_mesh", (0.11, 0.11, 0.035), (sx, sy, T), mat="concrete")
    lib.tube("strainer_handle", [(sx + 0.06, sy - 0.01, T + 0.025), (sx + 0.22, sy - 0.05, T + 0.03)], 0.012,
             mat="steel")
    # biscuit jars with red lids
    for k, x in enumerate((-0.2, 0.0, 0.2)):
        y = -0.76
        lib.cyl("jar", 0.075, 0.2, (x, y, T), sides=12, bevel=0.02, mat="glass")
        # the jar is not see-through, so the biscuits stand out of its front; six sides, so that no face of the
        # stack lies in the plane of one of the jar's twelve
        lib.cyl("jar_biscuits", 0.066, 0.11 + 0.03 * k, (x, y - 0.02, T + 0.02), sides=6, bevel=0.01,
                mat="wall_ochre" if k != 1 else "cream")
        lib.cyl("jar_lid", 0.07, 0.05, (x, y, T + 0.2), sides=12, bevel=0.015, mat="cloth_red")
        lib.blob("jar_lid_top", (0.12, 0.12, 0.05), (x, y, T + 0.23), mat="cloth_red")
    # the radio and some steel tins on the upper shelf, glasses stacked upside down on the lower
    z = P + 1.49
    lib.box("radio", (0.34, 0.14, 0.2), (-0.6, 0.95, z), bevel=0.03, mat="wood_dark")
    lib.blob("radio_grille", (0.14, 0.03, 0.14), (-0.68, 0.875, z + 0.1), mat="cream", anchor="center")
    lib.cyl("radio_dial", 0.03, 0.03, (-0.5, 0.88, z + 0.12), rot=(90, 0, 0), sides=10, anchor="center",
            mat="auto_yellow")
    lib.tube("radio_aerial", [(-0.46, 0.97, z + 0.2), (-0.3, 0.99, z + 0.52)], 0.008, mat="steel")
    for k, x in enumerate((0.2, 0.42, 0.62, 1.0)):
        lib.cyl("tin_box", 0.08 - 0.01 * (k % 2), 0.2 + 0.04 * (k % 3), (x, 0.95, z), sides=12, bevel=0.015,
                mat="steel")
    for k in range(5):
        x = -1.1 + k * 0.09
        lib.cyl("shelf_glass", 0.034, 0.11, (x, 0.95, P + 1.19), radius_top=0.028, sides=10, bevel=0.008,
                mat="glass")
    for k, x in enumerate((0.3, 0.55)):
        lib.box("milk_packet", (0.14, 0.08, 0.2), (x, 0.96, P + 1.19), rot=(0, 0, 10 - 20 * k), bevel=0.03,
                mat="fur_white")
        lib.box("milk_band", (0.16, 0.1, 0.05), (x, 0.96, P + 1.29), rot=(0, 0, 10 - 20 * k), bevel=0.02,
                mat="tarp_blue")
    # bare bulb on a wire from the roof
    bx, by = 0.15, -0.45
    lib.tube("bulb_wire", [(bx, by, roof_z(by)), (bx, by, 1.66)], 0.01, mat="plastic_black")
    lib.cyl("bulb_holder", 0.035, 0.08, (bx, by, 1.58), sides=10, bevel=0.01, mat="plastic_black")
    lib.blob("glow_bulb", (0.11, 0.11, 0.13), (bx, by, 1.46), mat=lib.emit("amber_window", 3.0))
    lib.light("bulb", (bx, by, 1.52), "amber_window", radius=3.5, intensity=1.0, flicker=1)


def build_glasses_dyn():
    for i, (x, y, full) in enumerate(((0.3, -1.04, True), (0.42, -1.0, False), (0.54, -1.05, True),
                                      (0.66, -0.98, False)), start=1):
        parts = [lib.cyl("glass_body", 0.03, 0.11, (x, y, T), radius_top=0.037, sides=10, bevel=0.008, mat="glass")]
        if full:
            parts.append(lib.cyl("glass_chai", 0.034, 0.012, (x, y, T + 0.105), sides=10, bevel=0, mat="chai"))
        lib.dyn(lib.join(parts, f"glass_{i}"), 0.15)


def build_outside():
    # bench on the right side, outside
    bx, by = 2.05, -0.4
    lib.box("bench_top", (0.4, 1.2, 0.06), (bx, by, 0.36), bevel=0.02, mat="wood_light")
    for y in (by - 0.5, by + 0.5):
        for x in (bx - 0.14, bx + 0.14):
            lib.box("bench_leg", (0.07, 0.07, 0.61), (x, y, -0.25), bevel=0.015, mat="wood_dark")
        lib.box("bench_rail", (0.3, 0.05, 0.05), (bx, y, 0.12), bevel=0.012, mat="wood_dark")
    # forgotten steel tumbler
    lib.cyl("bench_tumbler", 0.04, 0.12, (bx + 0.05, by + 0.25, 0.42), radius_top=0.046, sides=12, bevel=0.012,
            mat="steel")
    lib.cyl("bench_tumbler_chai", 0.042, 0.014, (bx + 0.05, by + 0.25, 0.535), sides=12, bevel=0, mat="chai")

    # wooden stool by the counter, outside
    sx, sy = -0.75, -1.72
    lib.box("stool_top", (0.36, 0.36, 0.05), (sx, sy, 0.36), bevel=0.02, mat="wood_light")
    for dx in (-0.12, 0.12):
        for dy in (-0.12, 0.12):
            lib.tube("stool_leg", [(sx + dx, sy + dy, 0.37), (sx + dx * 1.45, sy + dy * 1.45, -0.22)], 0.025,
                     mat="wood_dark")
    lib.box("stool_rung", (0.34, 0.04, 0.04), (sx, sy - 0.14, 0.1), bevel=0.01, mat="wood_dark")

    # water matka on an iron stand, left side. Static, with a collider (main): it must not be knocked over
    mx, my = MATKA
    for a in (0, 120, 240):
        r = math.radians(a)
        lib.tube("matka_leg", [(mx + 0.16 * math.cos(r), my + 0.16 * math.sin(r), 0.42),
                               (mx + 0.18 * math.cos(r), my + 0.18 * math.sin(r), -0.32)], 0.02,
                 mat="plastic_black")
    ring = [(mx + 0.16 * math.cos(t), my + 0.16 * math.sin(t), 0.42) for t in (i * math.tau / 10 for i in range(11))]
    lib.tube("matka_ring", ring, 0.02, sides=6, smooth=True, mat="plastic_black")
    lib.blob("matka", (0.42, 0.42, 0.4), (mx, my, 0.3), mat="terracotta")
    lib.cyl("matka_neck", 0.1, 0.08, (mx, my, 0.66), radius_top=0.12, sides=12, bevel=0.015, mat="terracotta")
    lib.cyl("matka_lid", 0.14, 0.025, (mx, my, 0.74), sides=12, bevel=0.01, mat="steel")
    lib.cyl("matka_mug", 0.04, 0.09, (mx + 0.04, my, 0.765), sides=10, bevel=0.01, mat="steel")
    lib.box("matka_mug_handle", (0.03, 0.02, 0.06), (mx + 0.09, my, 0.78), bevel=0.008, mat="steel")
    lib.blob("matka_band", (0.43, 0.43, 0.06), (mx, my, 0.46), mat="cream")

    # a stone slab at the gap by the counter: the plinth is a 0.18 m riser there on the 28 m ball
    lib.box("step", STEP[0], STEP[1], bevel=0.02, mat="pavement")

    # dustbin tin at the back left
    lib.cyl("dustbin", 0.155, 0.64, (-1.82, 0.55, -0.3), radius_top=0.18, sides=12, bevel=0.02, mat="tin")
    lib.cyl("dustbin_rim", 0.19, 0.03, (-1.82, 0.55, 0.33), sides=12, bevel=0.01, mat="steel")
    lib.blob("dustbin_paper", (0.14, 0.12, 0.08), (-1.8, 0.56, 0.32), mat="fur_white")


def build_auren_glasses():
    """Round spectacles, temples open, standing on the bench: about 1.6 times real size so they read."""
    pivot = lib.empty("glasses_pivot", (2.02, -0.66, 0.42), rot=(0, 0, 28))
    parts = []
    r = 0.042
    for sx in (-1, 1):
        cx = sx * 0.056
        ring = [(cx + r * math.cos(t), 0, 0.05 + r * math.sin(t)) for t in (i * math.tau / 14 for i in range(15))]
        parts.append(lib.tube("rim", ring, 0.009, sides=6, smooth=True, mat="plastic_black", parent=pivot))
        parts.append(lib.cyl("lens", r - 0.003, 0.008, (cx, 0, 0.05), rot=(90, 0, 0), sides=14, bevel=0,
                             anchor="center", mat="glass", parent=pivot))
        # hinge and temple, back over the bench, dipping to rest on it
        parts.append(lib.tube("temple", [(sx * 0.098, 0, 0.065), (sx * 0.104, 0.12, 0.05), (sx * 0.106, 0.2, 0.02),
                                         (sx * 0.1, 0.23, 0.008)], 0.009, sides=6, smooth=True, mat="plastic_black",
                              parent=pivot))
    parts.append(lib.tube("bridge", [(-0.016, 0, 0.068), (0, 0, 0.078), (0.016, 0, 0.068)], 0.009, sides=6,
                          smooth=True, mat="plastic_black", parent=pivot))
    lib.join(parts, "auren_glasses")
    bpy.data.objects.remove(pivot)
    lib.point("auren", (2.02, -0.66, 0.55), "card", "Somebody's glasses", 1.3)


def main():
    lib.reset()
    root = lib.asset(NAME, kind="prop")

    build_frame()
    build_roof()
    build_awning_and_board()
    build_counter()
    build_stove()
    build_counter_props()
    build_glasses_dyn()
    build_outside()
    build_auren_glasses()

    keep = ("auren_glasses", "roof")
    static = [o for o in root.children if o.type == "MESH" and not o.name.startswith(lib.PREFIXES)
              and o.name not in keep]
    lib.join(static + [bpy.data.objects["roof"]], "tapri_body")

    # colliders (nothing above 2 m)
    lib.collider_box("plinth", (3.0, 2.4, 0.42), (0, 0, -0.3))
    lib.collider_box("counter", (2.32, 0.58, 0.85), (-0.3, -0.92, P))
    lib.collider_box("back", (2.95, 0.1, 1.85), (0, 1.12, P))
    lib.collider_box("side_l", (0.1, 2.3, 1.85), (-1.42, 0, P))
    lib.collider_box("side_r", (0.1, 2.3, 0.95), (1.42, 0, P))
    for i, (x, y) in enumerate(((-XP, -YP), (XP, -YP), (-XP, YP), (XP, YP)), start=1):
        lib.collider_box(f"post_{i}", (0.12, 0.12, 1.85), (x, y, P))
    lib.collider_box("bench_top", (0.4, 1.2, 0.42), (2.05, -0.4, 0.0))
    lib.collider_box("stool", (0.36, 0.36, 0.41), (-0.75, -1.72, 0.0))
    lib.collider_box("matka", (0.44, 0.44, 0.97), (MATKA[0], MATKA[1], -0.2))  # pot and stand, top at the lid
    lib.collider_box("step", STEP[0], STEP[1])

    prefix = f"tools/blender/out/previews/{NAME}"
    lib.render_preview(prefix + "_counter", views=("front",), focus=((-0.4, -0.85, 1.2), 0.7))
    lib.render_preview(prefix + "_bench", views=("iso",), focus=((2.03, -0.6, 0.48), 0.35))
    lib.render_preview(prefix + "_matka", views=("front",), focus=((MATKA[0], MATKA[1], 0.4), 0.6))
    lib.render_preview(prefix + "_step", views=("iso",), focus=((0.9, -1.2, 0.3), 0.9))
    lib.finish(NAME)


lib.run(main)
