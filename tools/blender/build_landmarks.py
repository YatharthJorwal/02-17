"""Landmarks you know the neighbourhood by from far away: a small mandir, the municipal water tower,
a paan cabin and a milk booth. Spec: docs/progress/_wave2.md (landmarks), docs/CONTRACT.md 2, 3, 8.
Blender frame: x east, y north, front -Y, origin at the centre of the footprint on the ground.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_landmarks.py -- [mandir water_tower kiosk_paan kiosk_milk] [line]
No argument builds all four and the line-up. `line` alone re-renders the line-up from the saved .blend files.
Writes public/models/<name>.glb, tools/blender/out/<name>.blend, tools/blender/out/previews/<name>*.png.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

# role keys (CONTRACT 8.2) and six extra colours
lib.PALETTE.update({
    "paint_wall": "#efe8da",   # whitewash (mandir walls, water tank)
    "paint_trim": "#d0532c",   # sindoor red-orange bands
    "paint_body": "#2f8a7a",   # kiosk body: set per kiosk in build() (BODY)
    "marigold": "#ff9f1c", "saffron": "#ff7417", "brass": "#c9a13b",
    "beacon_red": "#ff2a2a", "milk_white": "#f1f3f5", "stain": "#5f6168",
})

B = []  # static pieces of the current asset, joined into `body` at the end
PREV = "tools/blender/out/previews/"


def bx(x0, x1, y0, y1, z0, z1, m, bevel=None):
    if bevel is None:
        bevel = lib._state["bevel"]
    if bevel <= 0.015:  # tiny bevels cost ~100 tris each: drop them
        bevel = 0
    o = lib.box("p", (x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, z0), bevel=bevel, mat=m)
    B.append(o)
    return o


def add(o):
    B.append(o)
    return o


def col(name, x0, x1, y0, y1, z0, z1):
    return lib.collider_box(name, (x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, z0))


def ramp(name, x0, x1, y_low, y_high, z_low, z_high, thick=0.3):
    """Ramp collider rising toward +Y, its top surface on the line (y_low, z_low) -> (y_high, z_high)."""
    rise, run = z_high - z_low, y_high - y_low
    ang = math.atan2(rise, run)
    n = (0, -math.sin(ang), math.cos(ang))
    mid = ((x0 + x1) / 2, (y_low + y_high) / 2, (z_low + z_high) / 2)
    return lib.collider_box(name, (x1 - x0, math.hypot(rise, run), thick),
                            tuple(mid[i] - thick / 2 * n[i] for i in range(3)), rot=(math.degrees(ang), 0, 0),
                            anchor="center")


def set_origin(obj, p):
    """Move a mesh object's origin to p (parent space) without moving the mesh."""
    p = Vector(p)
    obj.data.transform(Matrix.Translation(obj.location - p))
    obj.location = p
    return obj


def garland(a, b, drop, beads=7):
    """Marigold string: a sagging orange rope with fat blobs along it and a red bead in the middle."""
    pts = lib.sag(a, b, drop, n=8)
    add(lib.tube("garland", pts, 0.035, sides=6, mat="marigold"))
    for i in range(1, beads + 1):
        t = i / (beads + 1)
        p = Vector(a).lerp(Vector(b), t) - Vector((0, 0, drop * 4 * t * (1 - t)))
        add(lib.blob("bead", (0.1, 0.1, 0.1), p, mat="cloth_red" if i == (beads + 1) // 2 else "marigold",
                     anchor="center", segments=6, rings=3))


# ---------------------------------------------------------------- mandir

def build_mandir():
    """Neighbourhood temple, 5 x 5, about 6.5 tall: plinth and steps, a porch on two pillars with the bell,
    an open sanctum with a lit niche (a diya and flowers, no idol), a stepped shikhara with a kalash and a flag."""
    PT = 0.55                    # plinth top
    W, T = "paint_wall", "paint_trim"
    sy = 0.8                     # sanctum centre y
    # plinth: skirt to -1.0, red band at the top edge, pale floor
    bx(-2.5, 2.5, -1.6, 2.5, -1.0, PT - 0.12, "slate", 0.04)
    bx(-2.53, 2.53, -1.63, 2.53, PT - 0.12, PT, T, 0.02)
    bx(-2.42, 2.42, -1.55, 2.42, PT - 0.02, PT + 0.01, "cream", 0)
    # three steps up the front (risers 0.18), with low side blocks
    for k in range(3):
        bx(-1.2, 1.2, -1.6 - 0.3 * (3 - k), -1.6 + 0.01, -0.6, (k + 1) * PT / 3, "cream", 0.02)
    for x in (-1.45, 1.45):
        bx(x - 0.22, x + 0.22, -2.55, -1.6, -0.6, 0.38, W, 0.03)
        bx(x - 0.25, x + 0.25, -2.58, -1.57, 0.38, 0.46, T, 0.02)

    # sanctum walls (0.3 thick): back, sides, front piers with an arched head
    bx(-1.4, 1.4, 1.9, 2.2, PT, 3.4, W)
    for a0, a1 in ((-1.4, -1.1), (1.1, 1.4)):
        bx(a0, a1, -0.6, 1.9, PT, 3.4, W)
    for a0, a1 in ((-1.4, -0.6), (0.6, 1.4)):
        bx(a0, a1, -0.6, -0.3, PT, 3.4, W)
    arch = [(0.6 * math.cos(math.pi * i / 8), 1.6 + 0.55 * math.sin(math.pi * i / 8)) for i in range(9)]
    add(lib.extrude("arch_head", [(-0.6, 2.85)] + arch[::-1] + [(0.6, 2.85)], 0.3, (0, -0.45, PT), plane="xz",
                    mat=W, bevel=0.02))
    add(lib.tube("arch_trim", [(x, -0.62, PT + z) for x, z in [(-0.6, 0)] + arch[::-1] + [(0.6, 0)]], 0.05,
                 sides=6, mat=T))
    # red dado band all round the sanctum
    for a0, a1, b0, b1 in ((-1.43, 1.43, 1.87, 2.23), (-1.43, -1.07, -0.63, 1.87), (1.07, 1.43, -0.63, 1.87),
                           (-1.43, -0.6, -0.63, -0.27), (0.6, 1.43, -0.63, -0.27)):
        bx(a0, a1, b0, b1, PT, PT + 0.35, T, 0)
    # cornice and roof slab
    bx(-1.6, 1.6, -0.8, 2.4, 3.4, 3.62, T, 0.03)
    bx(-1.5, 1.5, -0.7, 2.3, 3.62, 3.7, W, 0.02)
    # shikhara: square frusta stepping in, each with a red ledge
    z, hw = 3.7, 1.3
    for d in (0.04, 0.07, 0.11, 0.15, 0.19, 0.23):  # stepping in faster near the top: a curved shikhara
        hw2 = hw - d
        add(lib.cyl("tier", hw * math.sqrt(2), 0.28, (0, sy, z), radius_top=hw2 * math.sqrt(2), sides=4,
                    rot=(0, 0, 45), mat=W, bevel=0.03))
        add(lib.cyl("ledge", (hw2 + 0.06) * math.sqrt(2), 0.06, (0, sy, z + 0.28), sides=4, rot=(0, 0, 45),
                    mat=T, bevel=0))
        z, hw = z + 0.34, hw2 - 0.04
    # amalaka (ribbed disc), kalash, flag
    add(lib.cyl("amalaka", 0.5, 0.2, (0, sy, z), sides=16, mat=W, bevel=0.06))
    add(lib.cyl("amalaka_neck", 0.22, 0.08, (0, sy, z + 0.2), sides=10, mat=T, bevel=0.02))
    kz = z + 0.28
    add(lib.blob("kalash", (0.34, 0.34, 0.3), (0, sy, kz), mat="brass", segments=10, rings=6))
    add(lib.cyl("kalash_neck", 0.08, 0.08, (0, sy, kz + 0.27), radius_top=0.11, sides=10, mat="brass", bevel=0.01))
    add(lib.cone("kalash_tip", 0.1, 0.22, (0, sy, kz + 0.35), sides=10, mat="brass", bevel=0))
    top = kz + 0.57
    add(lib.tube("flag_pole", [(0.32, sy + 0.1, z - 0.2), (0.32, sy + 0.1, top + 0.55)], 0.022, mat="wood_dark"))
    add(lib.extrude("flag", [(0, 0), (0.8, -0.2), (0, -0.42)], 0.03, (0.34, sy + 0.1, top + 0.53), plane="xz",
                    mat="saffron", bevel=0.01))
    # little corner spires on the roof slab
    for x in (-1.25, 1.25):
        for y in (-0.5, 2.1):
            add(lib.cyl("spire", 0.3, 0.55, (x, y, 3.7), radius_top=0.05, sides=4, rot=(0, 0, 45), mat=W, bevel=0.02))
            add(lib.blob("spire_tip", (0.1, 0.1, 0.1), (x, y, 4.22), mat="brass", segments=6, rings=4))

    # porch: two pillars, a slab with a red edge
    for x in (-1.25, 1.25):
        bx(x - 0.2, x + 0.2, -1.55, -1.15, PT, PT + 0.3, T, 0.03)
        add(lib.cyl("pillar", 0.13, 1.95, (x, -1.35, PT + 0.3), sides=10, mat=W, bevel=0.02))
        add(lib.cyl("pillar_ring", 0.16, 0.08, (x, -1.35, PT + 1.4), sides=10, mat=T, bevel=0.02))
        bx(x - 0.22, x + 0.22, -1.57, -1.13, 2.8, 2.9, T, 0.02)
    bx(-1.6, 1.6, -1.7, -0.6, 2.9, 3.08, W, 0.03)
    bx(-1.66, 1.66, -1.76, -1.62, 2.86, 3.12, T, 0.02)
    # bell hook plate under the slab
    add(lib.cyl("bell_plate", 0.09, 0.04, (0, -1.15, 2.86), sides=8, mat="brass", bevel=0.01))

    # marigold garlands: across the porch, across the arch, tassels down the pillars
    garland((-1.25, -1.64, 2.84), (1.25, -1.64, 2.84), 0.22, beads=7)
    garland((-0.62, -0.66, PT + 2.3), (0.62, -0.66, PT + 2.3), 0.2, beads=3)
    for x in (-1.25, 1.25):
        for k in range(4):
            add(lib.blob("tassel", (0.11, 0.11, 0.11), (x + (0.17 if x < 0 else -0.17), -1.55, 2.7 - k * 0.11),
                         mat="marigold" if k < 3 else "cloth_red", anchor="center", segments=6, rings=4))

    # inside: an altar step with flowers, a brass plate and a diya before a lit niche (no idol)
    bx(-0.8, 0.8, 1.35, 1.9, PT, PT + 0.32, T, 0.03)
    bx(-0.84, 0.84, 1.31, 1.92, PT + 0.32, PT + 0.37, "cream", 0.02)
    add(lib.cyl("thali", 0.2, 0.03, (0.35, 1.55, PT + 0.37), sides=12, mat="brass", bevel=0.01))
    for dx, dy, m in ((-0.4, 1.55, "marigold"), (-0.28, 1.68, "marigold"), (-0.52, 1.7, "cloth_red"),
                      (0.3, 1.5, "marigold"), (0.42, 1.6, "cloth_red"), (-0.15, 1.5, "marigold")):
        add(lib.blob("flower", (0.13, 0.13, 0.09), (dx, dy, PT + 0.37), mat=m, segments=6, rings=4))
    add(lib.blob("diya", (0.18, 0.14, 0.08), (0.0, 1.55, PT + 0.37), mat="terracotta", segments=8, rings=4))
    # the glowing niche on the back wall and the diya flame: one glow node
    niche = [(0.45, 0)] + [(0.45 * math.cos(math.pi * i / 8), 1.0 + 0.35 * math.sin(math.pi * i / 8))
                           for i in range(9)] + [(-0.45, 0)]
    glow = [lib.extrude("niche", niche, 0.03, (0, 1.885, PT + 0.51), plane="xz", mat=lib.emit("amber_window", 3.0),
                        bevel=0)]
    glow.append(lib.blob("flame", (0.06, 0.06, 0.13), (0.0, 1.53, PT + 0.43), mat=lib.emit("coral_neon"),
                         segments=6, rings=4))
    lib.join(glow, "glow_sanctum")
    add(lib.tube("niche_trim", [(x, 1.86, PT + 0.5 + z) for x, z in niche], 0.04, sides=6, mat=T))
    lib.light("sanctum", (0, 0.9, PT + 1.2), "#ffa64d", radius=3.5, intensity=1.1, flicker=0)

    # outside: a tulsi planter and a pair of chappals left at the steps
    bx(1.75, 2.25, -1.4, -0.9, PT, PT + 0.5, T, 0.03)
    bx(1.72, 2.28, -1.43, -0.87, PT + 0.5, PT + 0.56, W, 0.02)
    add(lib.blob("tulsi", (0.5, 0.5, 0.5), (2.0, -1.15, PT + 0.52), mat="leaf_light", segments=8, rings=5))
    for x, yaw, m in ((-1.85, 15, "plastic_black"), (-1.66, -10, "plastic_black"), (1.75, 30, "cloth_red"),
                      (1.95, 5, "cloth_red")):
        add(lib.blob("chappal", (0.11, 0.26, 0.04), (x, -2.68, 0.02 - (x * x + 2.68 ** 2) / 56), rot=(0, 0, yaw), mat=m, segments=8, rings=4))  # sunk to the true ground

    # the bell: chain, body, lip, clapper; origin at the hook so the engine can swing it
    hook = (0, -1.15, 2.84)
    bz = 1.86  # bell mouth: low enough to see from behind the cat, above a person's head
    parts = [lib.tube("chain", [hook, (0, -1.15, bz + 0.38)], 0.02, sides=4, mat="brass")]
    parts.append(lib.blob("bell_top", (0.24, 0.24, 0.16), (0, -1.15, bz + 0.34), mat="brass", anchor="center",
                          segments=10, rings=5))
    parts.append(lib.cyl("bell_body", 0.22, 0.32, (0, -1.15, bz + 0.02), radius_top=0.12, sides=12, mat="brass",
                         bevel=0.02))
    parts.append(lib.cyl("bell_lip", 0.25, 0.05, (0, -1.15, bz), sides=12, mat="brass", bevel=0.02))
    parts.append(lib.blob("clapper", (0.09, 0.09, 0.09), (0, -1.15, bz - 0.04), mat="steel", anchor="center",
                          segments=6, rings=4))
    set_origin(lib.join(parts, "bell"), hook)
    lib.point("bell", (0, -1.15, 1.3), "bell", "Bell", 1.3)

    lib.join(B, "body")
    col("plinth", -2.5, 2.5, -1.6, 2.5, -1.0, PT)
    ramp("steps", -1.2, 1.2, -2.5, -1.6, 0.0, PT)
    col("wall_n", -1.4, 1.4, 1.9, 2.2, PT, 3.4)
    col("wall_w", -1.4, -1.1, -0.6, 1.9, PT, 3.4)
    col("wall_e", 1.1, 1.4, -0.6, 1.9, PT, 3.4)
    col("pier_w", -1.4, -0.6, -0.6, -0.3, PT, 3.4)
    col("pier_e", 0.6, 1.4, -0.6, -0.3, PT, 3.4)
    col("pillar_w", -1.45, -1.05, -1.55, -1.15, PT, 2.9)
    col("pillar_e", 1.05, 1.45, -1.55, -1.15, PT, 2.9)
    col("altar", -0.8, 0.8, 1.35, 1.9, PT, PT + 0.37)
    col("tulsi", 1.75, 2.25, -1.4, -0.9, PT, PT + 0.56)
    col("tower", -1.6, 1.6, -0.8, 2.4, 3.3, 6.0)

    lib.render_preview(PREV + "mandir_sanctum", views=("front",), focus=((0, 0.5, 1.6), 1.6))
    lib.render_preview(PREV + "mandir_bell", views=("iso",), focus=((0, -1.2, 2.3), 0.9))


# ---------------------------------------------------------------- water tower

def build_water_tower():
    """Municipal overhead tank, 4.5 across, 11 tall: four concrete legs with ring beams, a round tank with a
    dome, a caged ladder, a pipe down a leg into a brick pump room, stains, a red lamp on top."""
    L = 1.6  # leg centres at (+-L, +-L)
    for x in (-L, L):
        for y in (-L, L):
            bx(x - 0.4, x + 0.4, y - 0.4, y + 0.4, -0.6, 0.15, "concrete", 0.03)
            bx(x - 0.21, x + 0.21, y - 0.21, y + 0.21, 0.15, 7.4, "concrete", 0.03)
            bx(x - 0.22, x + 0.22, y - 0.22, y + 0.22, 5.62, 7.39, "stain", 0)  # damp below the tank
    for z in (2.5, 5.0):
        for s in (-L, L):
            bx(-L, L, s - 0.13, s + 0.13, z, z + 0.3, "concrete", 0)
            bx(s - 0.13, s + 0.13, -L, L, z, z + 0.3, "concrete", 0)
    # thin steel X braces in the lowest bays on the sides (not the front: the pump room is there)
    for s in (-L, L):
        add(lib.tube("brace", [(s, -L, 0.3), (s, L, 2.5)], 0.035, sides=4, mat="steel"))
        add(lib.tube("brace", [(s, L, 0.3), (s, -L, 2.5)], 0.035, sides=4, mat="steel"))
    # tank: slab, wall, bands, dome, manhole, vent
    add(lib.cyl("slab", 2.3, 0.3, (0, 0, 7.4), sides=20, mat="concrete", bevel=0.04))
    add(lib.cyl("slab_stain", 2.26, 0.04, (0, 0, 7.37), sides=20, mat="stain", bevel=0))
    add(lib.cyl("tank", 2.2, 2.3, (0, 0, 7.69), sides=20, mat="paint_wall", bevel=0.03))
    for z in (7.7, 9.82):
        add(lib.cyl("band", 2.24, 0.18, (0, 0, z), sides=20, mat="paint_trim", bevel=0.02))
    add(lib.blob("dome", (4.4, 4.4, 1.2), (0, 0, 10.0), mat="paint_wall", anchor="center", segments=20, rings=8))
    add(lib.cyl("manhole", 0.32, 0.14, (0.6, -0.3, 10.47), sides=10, mat="concrete", bevel=0.03))
    add(lib.tube("vent", [(-0.7, 0.4, 10.4), (-0.7, 0.4, 10.85), (-0.5, 0.4, 10.95)], 0.05, sides=6, mat="steel"))
    add(lib.tube("beacon_mast", [(0, 0, 10.55), (0, 0, 10.92)], 0.03, sides=4, mat="steel"))
    add(lib.cyl("beacon_cap", 0.09, 0.05, (0, 0, 11.06), sides=8, mat="plastic_black", bevel=0.01))
    lib.blob("glow_beacon", (0.15, 0.15, 0.15), (0, 0, 10.92), mat=lib.emit("beacon_red", 5.0), segments=8, rings=5)
    # stains running down the tank wall from the top band (none behind the sign)
    for a, ln in ((-150, 1.2), (-125, 0.7), (-60, 1.5), (-35, 0.8), (-5, 1.9), (30, 1.0), (65, 1.6), (100, 0.9),
                  (140, 1.7), (175, 1.1), (210, 0.6)):
        r = math.radians(a)
        add(lib.box("streak", (0.16, 0.03, ln), (2.21 * math.cos(r), 2.21 * math.sin(r), 9.82 - ln),
                    rot=(0, 0, a + 90), mat="stain", bevel=0))
    # the sign board on the front of the tank
    bx(-0.9, 0.9, -2.32, -2.0, 8.46, 9.16, "paint_trim", 0.02)
    lib.sign("tower", (1.6, 0.5), (0, -2.325, 8.81), mat="cream")
    # caged ladder up the front-right leg and the tank
    lx, ly = L, -1.97
    for dx in (-0.2, 0.2):
        add(lib.tube("ladder_rail", [(lx + dx, ly, 0.2), (lx + dx, ly, 10.3), (lx + dx, -1.55, 10.45)], 0.025,
                     sides=4, mat="steel"))
    for i in range(33):
        z = 0.5 + i * 0.3
        bx(lx - 0.2, lx + 0.2, ly - 0.02, ly + 0.02, z - 0.02, z + 0.02, "steel", 0)
    for z in (3.2, 4.2, 5.2, 6.2, 7.2, 8.2, 9.2, 10.1):
        add(lib.tube("hoop", [(lx + 0.22 * math.cos(a), ly - 0.36 * math.sin(a), z)
                              for a in (math.pi * i / 6 for i in range(7))], 0.018, sides=4, mat="steel"))
    for dx in (-0.22, 0.22):
        add(lib.tube("cage_bar", [(lx + dx, ly, 3.2), (lx + dx, ly, 10.1)], 0.015, sides=4, mat="steel"))
    add(lib.tube("cage_bar", [(lx, ly - 0.36, 3.2), (lx, ly - 0.36, 10.1)], 0.015, sides=4, mat="steel"))

    # brick pump room under the tower, tin door at the front, the down pipe into its side
    px0, px1, py0, py1 = -1.25, 0.65, -1.2, 0.5
    bx(px0 - 0.1, px1 + 0.1, py0 - 0.1, py1 + 0.1, -0.6, 0.12, "concrete", 0.03)
    bx(px0, px1, py0, py1, 0.12, 2.1, "terracotta", 0.03)
    bx(px0 - 0.02, px1 + 0.02, py0 - 0.02, py1 + 0.02, 0.12, 0.5, "cream", 0.02)
    add(lib.box("pump_roof", (px1 - px0 + 0.3, py1 - py0 + 0.3, 0.06), ((px0 + px1) / 2, (py0 + py1) / 2, 2.2),
                rot=(-5, 0, 0), anchor="center", mat="tin", bevel=0.015))
    for i in range(7):
        x = px0 - 0.1 + i * (px1 - px0 + 0.2) / 6
        add(lib.box("pump_rib", (0.04, py1 - py0 + 0.3, 0.03), (x, (py0 + py1) / 2, 2.24), rot=(-5, 0, 0),
                    anchor="center", mat="steel", bevel=0))
    bx(-0.35, 0.45, py0 - 0.05, py0, 0.12, 1.95, "tin", 0.01)
    for z in (0.4, 0.9, 1.4):
        bx(-0.33, 0.43, py0 - 0.07, py0 - 0.05, z, z + 0.04, "steel", 0)
    bx(-0.32, -0.22, py0 - 0.1, py0 - 0.05, 1.0, 1.1, "auto_yellow", 0.012)  # padlock
    bx(px0 + 0.1, px0 + 0.5, py0 - 0.06, py0, 1.4, 1.75, "cream", 0.02)    # meter box
    add(lib.tube("meter_wire", [(px0 + 0.3, py0 - 0.03, 1.75), (px0 + 0.3, py0 - 0.03, 2.15)], 0.012, sides=4))
    pipe = [(-1.48, -1.48, 7.42), (-L, -1.86, 7.1), (-L, -1.86, 1.2), (-1.0, -1.86, 1.2), (-1.0, py0, 1.2)]
    add(lib.tube("down_pipe", pipe, 0.07, sides=8, mat="cream"))
    for z in (2.0, 3.8, 5.6):
        bx(-L - 0.12, -L + 0.12, -1.95, -1.78, z, z + 0.07, "steel", 0)
    add(lib.cyl("valve", 0.13, 0.05, (-1.3, -1.86, 1.2), rot=(0, 90, 0), sides=8, anchor="center", mat="cloth_red",
                bevel=0.01))

    lib.join(B, "body")
    for i, (x, y) in enumerate(((-L, -L), (L, -L), (-L, L), (L, L)), start=1):
        col(f"leg_{i}", x - 0.4, x + 0.4, y - 0.4, y + 0.4, -0.6, 7.4)
    col("pump", px0, px1, py0, py1, -0.6, 2.25)

    lib.render_preview(PREV + "water_tower_base", views=("iso",), focus=((-0.3, -1.0, 1.2), 1.8))


# ---------------------------------------------------------------- kiosks

def strips(x, y, z, n, colours):
    """Hanging sachet strip: a string with n flat packets."""
    add(lib.tube("strip_string", [(x, y, z), (x, y, z - n * 0.13)], 0.006, sides=4, mat="cream"))
    for k in range(n):
        bx(x - 0.05, x + 0.05, y - 0.012, y + 0.012, z - 0.13 * (k + 1), z - 0.13 * k - 0.02, colours[k % len(colours)])


def build_kiosk_paan():
    """Paan and cigarette cabin on four legs, 1.6 x 1.3, 2.4 tall: a top-hinged shutter propped up as a canopy,
    a fold-down counter with jars and leaves, strips of sachets, a bare bulb, a board on the roof."""
    Bd = "paint_body"
    for x in (-0.7, 0.7):
        for y in (-0.55, 0.55):
            bx(x - 0.04, x + 0.04, y - 0.04, y + 0.04, -0.6, 0.56, "steel", 0)
    bx(-0.8, 0.8, -0.65, 0.65, 0.55, 0.62, "wood_dark", 0.02)      # floor
    bx(-0.8, 0.8, 0.58, 0.65, 0.55, 2.0, Bd, 0.02)                 # back
    for x0, x1 in ((-0.8, -0.73), (0.73, 0.8)):
        bx(x0, x1, -0.65, 0.65, 0.55, 2.0, Bd, 0.02)               # sides
    bx(-0.8, 0.8, -0.65, -0.58, 0.55, 1.0, Bd, 0.02)               # front below the counter
    bx(-0.8, 0.8, -0.65, -0.58, 1.88, 2.0, Bd, 0.02)               # header
    bx(-0.78, 0.78, -0.68, -0.64, 0.62, 0.7, "auto_yellow", 0)     # yellow stripe
    for x0, x1 in ((-0.8, -0.68), (0.68, 0.8)):
        bx(x0, x1, -0.69, -0.64, 1.0, 1.9, "auto_yellow", 0)       # yellow frame
    bx(-0.88, 0.88, -0.74, 0.72, 2.0, 2.08, "tin", 0.015)          # roof
    # board standing on the roof front
    bx(-0.76, 0.76, -0.66, -0.6, 2.05, 2.42, "wood_dark", 0.015)
    lib.sign("kiosk_paan", (1.4, 0.35), (0, -0.665, 2.235), mat="cream")
    # shutter propped up 20 degrees above level, on two sticks
    hinge = (0, -0.66, 1.93)
    pivot = lib.empty("shutter_pivot", hinge, rot=(-20, 0, 0))
    lib.box("shutter", (1.5, 0.8, 0.035), (0, -0.4, 0.02), anchor="center", mat=Bd, bevel=0.01, parent=pivot)
    lib.box("shutter_rim", (1.5, 0.04, 0.08), (0, -0.8, 0.0), anchor="center", mat="auto_yellow", bevel=0.01,
            parent=pivot)
    add(lib.join(list(pivot.children), "shutter"))
    bpy.data.objects.remove(pivot)
    tip = Vector(hinge) + 0.62 * Vector((0, -math.cos(math.radians(20)), math.sin(math.radians(20))))
    for x in (-0.66, 0.66):
        add(lib.tube("stick", [(x, -0.98, 1.01), (x * 0.95, tip.y, tip.z - 0.02)], 0.018, sides=4, mat="wood_light"))
    # fold-down counter on two chains
    bx(-0.74, 0.74, -1.0, -0.6, 0.96, 1.01, "wood_light", 0)
    for x in (-0.7, 0.7):
        add(lib.tube("chain", [(x, -0.98, 1.0), (x, -0.64, 1.5)], 0.008, sides=4, mat="steel"))
    # on the counter: jars with red lids, a stack of paan leaves, the steel dabba with lime and katha cups
    for k, x in enumerate((-0.55, -0.38, -0.21)):
        add(lib.cyl("jar", 0.065, 0.18, (x, -0.8, 1.0), sides=10, mat="glass", bevel=0.015))
        add(lib.cyl("jar_in", 0.058, 0.08 + 0.03 * k, (x, -0.8, 1.01), sides=10,
                    mat=("auto_yellow", "cream", "wall_pink")[k], bevel=0))
        add(lib.cyl("jar_lid", 0.07, 0.04, (x, -0.8, 1.18), sides=10, mat="cloth_red", bevel=0.012))
    for k in range(4):
        add(lib.blob("leaf", (0.22, 0.16, 0.03), (0.3, -0.82, 1.0 + k * 0.022), rot=(0, 0, 15 * k),
                     mat="leaf_light" if k % 2 else "leaf_dark", segments=8, rings=3))
    add(lib.cyl("dabba", 0.11, 0.08, (0.05, -0.78, 1.0), sides=12, mat="steel", bevel=0.015))
    for dx, m in ((0.52, "fur_white"), (0.62, "wood_dark")):
        add(lib.cyl("cup", 0.04, 0.05, (dx, -0.75, 1.0), sides=8, mat="steel", bevel=0.01))
        add(lib.cyl("cup_in", 0.033, 0.01, (dx, -0.75, 1.045), sides=8, mat=m, bevel=0))
    # coir rope for lighters, hanging by the frame, its end a dull red
    add(lib.tube("rope", [(0.76, -0.7, 1.8), (0.79, -0.73, 1.45), (0.77, -0.72, 1.15)], 0.015, sides=4, smooth=True,
                 mat="wood_light"))
    add(lib.blob("rope_end", (0.04, 0.04, 0.05), (0.77, -0.72, 1.12), mat="cloth_red", segments=6, rings=3))
    # sachet strips hanging in the opening, left and right
    add(lib.tube("strip_rod", [(-0.72, -0.6, 1.86), (0.72, -0.6, 1.86)], 0.01, sides=4, mat="steel"))
    cols = ("cloth_red", "auto_yellow", "tarp_blue", "leaf_light", "wall_pink")
    for i, x in enumerate((-0.62, -0.5, -0.38, 0.4, 0.52, 0.64)):
        strips(x, -0.6, 1.86, 4 + i % 2, cols[i % 5:] + cols[:i % 5])
    # back shelves with cigarette packs and tins
    for z in (1.25, 1.6):
        bx(-0.72, 0.72, 0.4, 0.58, z, z + 0.03, "wood_light", 0)
        for k in range(9):
            x = -0.64 + k * 0.16
            bx(x - 0.06, x + 0.06, 0.45, 0.53, z + 0.03, z + 0.18, ("cloth_red", "cream", "tarp_blue",
                                                                       "auto_yellow", "leaf_dark")[(k + int(z * 10)) % 5])
    # stool for the paanwala inside
    add(lib.cyl("stool", 0.16, 0.45, (0, 0.15, 0.62), sides=10, mat="tarp_blue", bevel=0.02))
    # the bare bulb on a wire from the header, to the right
    add(lib.tube("bulb_wire", [(0.42, -0.66, 1.88), (0.42, -0.8, 1.86), (0.42, -0.8, 1.74)], 0.008, sides=4,
                 mat="plastic_black"))
    add(lib.cyl("bulb_holder", 0.03, 0.06, (0.42, -0.8, 1.68), sides=8, mat="plastic_black", bevel=0.01))
    lib.blob("glow_bulb", (0.1, 0.1, 0.12), (0.42, -0.8, 1.62), mat=lib.emit("amber_window", 3.0), anchor="center",
             segments=8, rings=5)
    lib.light("bulb", (0.42, -0.9, 1.55), "amber_window", radius=2.5, intensity=1.0, flicker=1)
    # a red plastic stool for customers
    for dx in (-0.12, 0.12):
        for dy in (-0.12, 0.12):
            add(lib.tube("stool_leg", [(-1.05 + dx, -1.0 + dy, 0.4), (-1.05 + dx * 1.3, -1.0 + dy * 1.3, -0.1)], 0.025,
                         sides=4, mat="cloth_red"))
    add(lib.cyl("stool_top", 0.18, 0.05, (-1.05, -1.0, 0.4), sides=12, mat="cloth_red", bevel=0.015))

    lib.join(B, "body")
    col("cabin", -0.8, 0.8, -0.65, 0.65, -0.6, 2.1)
    col("counter", -0.74, 0.74, -1.0, -0.65, 0.8, 1.0)
    col("stool", -1.25, -0.85, -1.2, -0.8, -0.1, 0.45)

    lib.render_preview(PREV + "kiosk_paan_counter", views=("front",), focus=((0, -0.7, 1.4), 0.75))


def build_kiosk_milk():
    """Milk booth, 2.2 x 1.8, 2.6 tall: a blue and white cabin with a recessed service window and ledge,
    a tube light under a sunshade, a board, a side door, stacked crates and a milk can."""
    Bd, Wt = "paint_body", "milk_white"
    x0, x1, y0, y1 = -1.1, 0.7, -0.8, 0.8     # cabin
    wx0, wx1, wz0, wz1, rec = -0.75, 0.35, 0.95, 1.8, 0.3
    bx(x0 - 0.05, x1 + 0.05, y0 - 0.05, y1 + 0.05, -0.6, 0.2, "concrete", 0.03)
    bx(x0, x1, y0, y1, 0.2, wz0, Bd)                                   # blue lower half
    bx(x0, x1, y0 + rec, y1, wz0, wz1, Wt)                             # behind the window
    bx(x0, wx0, y0, y0 + rec, wz0, wz1, Wt)
    bx(wx1, x1, y0, y0 + rec, wz0, wz1, Wt)
    bx(x0, x1, y0, y1, wz1, 2.15, Wt)                                  # white upper
    bx(x0 - 0.02, x1 + 0.02, y0 - 0.02, y1 + 0.02, 2.15, 2.35, Bd, 0.02)  # blue band
    bx(x0 - 0.1, x1 + 0.1, y0 - 0.05, y1 + 0.1, 2.35, 2.42, Bd, 0.02)  # roof
    bx(x0 - 0.02, x1 + 0.02, y0 - 0.02, y1 + 0.02, 0.86, 0.95, "milk_white", 0.02)  # white pinstripe
    # window: blue frame, steel ledge, grille, a dark back with milk packets and a dispenser tap
    for a0, a1 in ((wx0 - 0.07, wx0 + 0.01), (wx1 - 0.01, wx1 + 0.07)):
        bx(a0, a1, y0 - 0.03, y0 + 0.03, wz0 + 0.01, wz1 + 0.07, Bd, 0)
    bx(wx0 - 0.07, wx1 + 0.07, y0 - 0.03, y0 + 0.03, wz1 - 0.01, wz1 + 0.07, Bd, 0)
    bx(wx0 - 0.1, wx1 + 0.1, y0 - 0.22, y0 + rec + 0.01, wz0 - 0.04, wz0 + 0.02, "steel", 0.01)
    bx(wx0, wx1, y0 + rec - 0.02, y0 + rec, wz0 + 0.02, wz1, "navy", 0)
    for i in range(1, 5):
        x = wx0 + i * (wx1 - wx0) / 5
        bx(x - 0.012, x + 0.012, y0 + 0.02, y0 + 0.045, wz0 + 0.42, wz1, "steel", 0)
    bx(wx0, wx1, y0 + 0.02, y0 + 0.045, wz0 + 0.4, wz0 + 0.43, "steel", 0)
    for k, (x, z) in enumerate(((-0.6, 0.0), (-0.45, 0.0), (-0.52, 0.09), (0.15, 0.0), (0.27, 0.0))):
        add(lib.blob("milk_packet", (0.14, 0.1, 0.09), (x, y0 + 0.17, wz0 + 0.02 + z), rot=(0, 0, 10 * k),
                     mat="milk_white" if k % 2 == 0 else "tarp_blue", segments=8, rings=4))
    add(lib.cyl("tap_body", 0.07, 0.3, (-0.2, y0 + rec - 0.1, wz0 + 0.35), sides=10, mat="steel", bevel=0.015))
    add(lib.tube("tap", [(-0.2, y0 + rec - 0.17, wz0 + 0.4), (-0.2, y0 + 0.1, wz0 + 0.4), (-0.2, y0 + 0.1, wz0 + 0.3)],
                 0.02, sides=4, mat="steel"))
    # sunshade over the window, the tube light under it, the board above
    add(lib.box("shade", (wx1 - wx0 + 0.4, 0.4, 0.04), ((wx0 + wx1) / 2, y0 - 0.18, 1.92), rot=(-12, 0, 0),
                anchor="center", mat=Bd, bevel=0.012))
    bx(-0.62, 0.22, y0 - 0.09, y0, 1.81, 1.86, "steel", 0)
    lib.cyl("glow_tube", 0.03, 0.8, (-0.2, y0 - 0.12, 1.81), rot=(0, 90, 0), sides=8, anchor="center",
            mat=lib.emit("tube_white", 3.0), bevel=0)
    lib.light("tube", (-0.2, y0 - 0.6, 1.7), "tube_white", radius=3.0, intensity=1.0, flicker=0)
    bx(-1.15, 0.75, y0 - 0.08, y0, 1.95, 2.41, Bd, 0.015)
    lib.sign("kiosk_milk", (1.8, 0.4), (-0.2, y0 - 0.082, 2.18), mat="cream")
    # side door on the west wall, tin, padlocked
    bx(x0 - 0.04, x0, -0.2, 0.5, 0.25, 2.05, "tin", 0.01)
    for z in (0.7, 1.4):
        bx(x0 - 0.06, x0 - 0.04, -0.15, 0.45, z, z + 0.04, "steel", 0)
    bx(x0 - 0.09, x0 - 0.04, -0.15, -0.05, 1.0, 1.1, "auto_yellow", 0)
    # stacked crates on the east side and a steel milk can at the front corner
    for k, (y, lv, m) in enumerate(((-0.45, 0, "tarp_blue"), (0.1, 0, "cloth_red"), (-0.45, 1, "cloth_red"),
                                    (0.1, 1, "tarp_blue"), (-0.4, 2, "tarp_blue"))):
        z = lv * 0.30
        bx(0.75, 1.1, y - 0.25, y + 0.25, z, z + 0.31, m, 0.03)
        bx(0.755, 1.105, y - 0.18, y + 0.18, z + 0.19, z + 0.25, "plastic_black", 0)
    bx(0.74, 1.12, -0.72, 0.37, -0.6, 0.0, "concrete", 0.02)
    add(lib.cyl("can", 0.17, 0.5, (-1.05, -1.0, -0.08), radius_top=0.14, sides=12, mat="steel", bevel=0.02))
    add(lib.cyl("can_neck", 0.1, 0.1, (-1.05, -1.0, 0.42), sides=12, mat="steel", bevel=0.015))
    add(lib.cyl("can_lid", 0.12, 0.04, (-1.05, -1.0, 0.52), sides=12, mat="steel", bevel=0.01))

    lib.join(B, "body")
    col("cabin", x0 - 0.05, x1 + 0.05, y0 - 0.05, y1 + 0.05, -0.6, 2.42)
    col("ledge", wx0 - 0.1, wx1 + 0.1, y0 - 0.22, y0, wz0 - 0.15, wz0 + 0.02)
    col("crates", 0.75, 1.1, -0.7, 0.35, -0.6, 0.66)
    col("can", -1.22, -0.88, -1.17, -0.83, -0.1, 0.64)

    lib.render_preview(PREV + "kiosk_milk_window", views=("front",), focus=((-0.2, -0.8, 1.5), 0.9))


BUILDERS = {"mandir": build_mandir, "water_tower": build_water_tower, "kiosk_paan": build_kiosk_paan,
            "kiosk_milk": build_kiosk_milk}


BODY = {"kiosk_paan": "#2f8a7a", "kiosk_milk": "#2f5fb0"}  # paan cabin teal, milk booth blue


def build(name):
    lib.reset()
    lib.PALETTE["paint_body"] = BODY.get(name, "#2f8a7a")
    B.clear()
    lib.asset(name, kind="building" if name in ("mandir", "water_tower") else "prop")
    BUILDERS[name]()
    lib.render_preview(PREV + name, views=("iso", "front", "side"))
    lib.finish(name, previews=False)


def lineup():
    """All four beside home, for scale."""
    lib.reset()
    widths = [("home", 9.2), ("mandir", 5.0), ("water_tower", 4.6), ("kiosk_paan", 2.6), ("kiosk_milk", 2.6)]
    x = 0.0
    for name, w in widths:
        with bpy.data.libraries.load(lib._path(f"tools/blender/out/{name}.blend")) as (src, dst):
            dst.objects = list(src.objects)
        for o in dst.objects:
            bpy.context.scene.collection.objects.link(o)
            if o.parent is None:
                o.location.x += x + w / 2
        x += w + 0.6
    lib.render_preview(PREV + "landmarks_lineup", views=("iso", "front"), size=(1600, 720))


def main():
    args = lib.argv()
    keys = [a for a in args if a in BUILDERS] or ([] if args else list(BUILDERS))
    for k in keys:
        build(k)
    if not args or "line" in args:
        lineup()


lib.run(main)
