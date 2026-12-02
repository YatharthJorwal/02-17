"""The garden park: fountain, park_gate, fence, chhatri, tree_a, tree_b, bush, flowerbed.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_park_green.py -- [fountain park_gate ... | garden]
No argument builds all eight and the garden preview. Every asset's front is -Y, its long side along X.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402

lib.PALETTE.update({
    "water": "#4f9fe0",       # fountain water, faintly glowing
    "flower_red": "#e5512e",  # gulmohar blossom
    "paint_trim": "#2e5e4a",  # role key: painted park ironwork (gate, fence)
})
PREV = "tools/blender/out/previews/"


def ring(name, r_in, r_out, h, loc=(0, 0, 0), sides=24, mat="cream", bevel=None):
    """Hollow annulus along Z from loc.z to loc.z + h (lib has no ring)."""
    bm = bmesh.new()
    vs = []
    for i in range(sides):
        a = i * math.tau / sides
        c, s = math.cos(a), math.sin(a)
        vs.append([bm.verts.new((r * c, r * s, z)) for r, z in ((r_out, 0), (r_out, h), (r_in, h), (r_in, 0))])
    for i in range(sides):
        a, b = vs[i], vs[(i + 1) % sides]
        for k in range(4):
            bm.faces.new((a[k], b[k], b[(k + 1) % 4], a[(k + 1) % 4]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return lib._mesh(name, bm, loc, (0, 0, 0), None, bevel, mat, None, {})


def sheet(name, prof, a0, a1, mat, segs=4, thick=0.04):
    """Curved shell of revolution between angles a0..a1 (radians); prof = [(r, z), ...] top to bottom."""
    bm = bmesh.new()
    grid = [[[bm.verts.new(((r + d) * math.cos(a), (r + d) * math.sin(a), z)) for d in (0, thick)]
             for r, z in prof] for a in (a0 + (a1 - a0) * i / segs for i in range(segs + 1))]
    for i in range(segs):
        for j in range(len(prof) - 1):
            for k in (0, 1):
                bm.faces.new((grid[i][j][k], grid[i + 1][j][k], grid[i + 1][j + 1][k], grid[i][j + 1][k]))
    for i in (0, segs):  # end caps
        for j in range(len(prof) - 1):
            bm.faces.new((grid[i][j][0], grid[i][j + 1][0], grid[i][j + 1][1], grid[i][j][1]))
    for j in (0, len(prof) - 1):
        for i in range(segs):
            bm.faces.new((grid[i][j][0], grid[i][j][1], grid[i + 1][j][1], grid[i + 1][j][0]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return lib._mesh(name, bm, (0, 0, 0), (0, 0, 0), None, 0, mat, None, {})


def set_origin(obj, p):
    """Move obj's origin to p (parent space) without moving the mesh."""
    p = Vector(p)
    obj.data.transform(Matrix.Translation(obj.location - p))
    obj.location = p


def pivoted(parts, hinge, rot_z):
    """Swing parts (modelled closed) about a vertical hinge by rot_z degrees, keep world transforms."""
    piv = lib.empty("_pivot", hinge)
    lib.set_parent(parts, piv)
    piv.rotation_euler.z = math.radians(rot_z)
    bpy.context.view_layer.update()
    lib.set_parent(parts, None)
    for p in parts:
        p.parent = lib._state["root"]
        p.matrix_parent_inverse = Matrix()
    bpy.data.objects.remove(piv)
    return parts


def static(root, keep=()):
    return [o for o in root.children if o.type == "MESH" and o not in keep and not o.name.startswith(lib.PREFIXES)]


# ---------------------------------------------------------------- fountain

def fountain(root):
    water = lib.emit("water", 0.6)
    # basin: stone drum (skirt to -0.6), cream coping ring the cat walks on, a terracotta band
    lib.cyl("basin", 2.0, 0.9, (0, 0, -0.6), sides=24, bevel=0.03, mat="concrete")
    lib.cyl("basin_skirt", 2.04, 0.7, (0, 0, -0.6), sides=24, bevel=0.02, mat="concrete")  # no air under the band
    lib.cyl("band", 2.04, 0.08, (0, 0, 0.1), sides=24, bevel=0.02, mat="terracotta")
    ring("coping", 1.7, 2.08, 0.14, (0, 0, 0.3), sides=24, bevel=0.04, mat="cream")
    surf = [lib.cyl("w_basin", 1.72, 0.06, (0, 0, 0.3), sides=24, bevel=0, mat=water)]
    # centre: octagonal pedestal, lower bowl, column, upper bowl
    lib.cyl("pedestal", 0.34, 0.7, (0, 0, 0.3), sides=8, bevel=0.03, mat="cream")
    lib.cyl("ped_foot", 0.46, 0.14, (0, 0, 0.3), sides=8, bevel=0.03, mat="terracotta")
    lib.cyl("bowl_lo", 0.28, 0.34, (0, 0, 1.0), radius_top=1.02, sides=20, bevel=0.03, mat="cream")
    ring("lip_lo", 0.92, 1.06, 0.07, (0, 0, 1.3), sides=20, bevel=0.02, mat="cream")
    surf.append(lib.cyl("w_lo", 0.94, 0.05, (0, 0, 1.28), sides=20, bevel=0, mat=water))
    lib.cyl("column", 0.13, 0.62, (0, 0, 1.33), sides=10, bevel=0.02, mat="cream")
    lib.blob("collar", (0.36, 0.36, 0.14), (0, 0, 1.62), mat="terracotta", segments=10, rings=6)
    lib.cyl("bowl_hi", 0.14, 0.22, (0, 0, 1.92), radius_top=0.55, sides=16, bevel=0.03, mat="cream")
    surf.append(lib.cyl("w_hi", 0.5, 0.04, (0, 0, 2.11), sides=16, bevel=0, mat=water))
    # falling water: chunky strands from the upper bowl into the lower, and from the lower into the basin
    # water pours over each lip as curved sheets with gaps, so the stone shows between them
    for n, r0, z0, z1, off in ((5, 0.52, 2.15, 1.32, 0.3), (7, 1.02, 1.36, 0.35, 0.0)):
        prof = [(r0 - 0.04, z0), (r0 + 0.12, z0 + 0.03), (r0 + 0.22, z0 - 0.12), (r0 + 0.3, z1)]
        for i in range(n):
            a = i * math.tau / n + off
            sheet("fall", prof, a, a + 0.5 * math.tau / n, water)
            if z1 < 1:
                lib.blob("splash", (0.34, 0.34, 0.1), ((r0 + 0.3) * math.cos(a + 0.25 * math.tau / n),
                                                       (r0 + 0.3) * math.sin(a + 0.25 * math.tau / n), 0.33),
                         mat=water, segments=8, rings=4)
    # coins on the bottom
    for x, y in ((0.7, -1.35), (0.85, -1.22), (-1.1, -0.95)):
        lib.cyl("coin", 0.06, 0.015, (x, y, 0.36), sides=10, bevel=0, mat="auto_yellow")
    jet_parts = [lib.cyl("jet_col", 0.13, 0.7, (0, 0, 2.15), radius_top=0.06, sides=10, bevel=0, mat=water),
                 lib.blob("jet_top", (0.3, 0.3, 0.22), (0, 0, 2.78), mat=water, segments=10, rings=6)]
    for i in range(5):
        a = i * math.tau / 5
        jet_parts.append(lib.blob("jet_drop", (0.12, 0.12, 0.16),
                                  (0.14 * math.cos(a), 0.14 * math.sin(a), 2.62), mat=water, segments=8, rings=5))
    jet = lib.join(jet_parts, "jet")
    set_origin(jet, (0, 0, 2.15))
    glow = lib.join(surf, "glow_water")
    lib.join(static(root, (jet, glow)), "body")

    lib.light("fountain", (0, 0, 1.6), "#9fd8ff", radius=4.0, intensity=1.0)
    for k in range(4):  # rim: four straight boxes on the coping (N, E, S, W)
        a = k * 90
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        lib.collider_box(f"rim_{k}", (0.42, 2.1, 1.04), (1.86 * c, 1.86 * s, -0.6), rot=(0, 0, a))
    lib.collider(lib.cyl("water", 1.75, 0.5, (0, 0, -0.2), sides=12, bevel=0, mat=None), "hull")  # wading floor
    lib.collider(lib.cyl("centre", 1.0, 1.62, (0, 0, -0.3), sides=10, bevel=0, mat=None), "hull")
    return [("jet", ((0, 0, 2.0), 1.2))]


# ---------------------------------------------------------------- gate

def iron_leaf(x0, x1, y, h=1.55):
    """A closed gate leaf from x0 to x1 in the plane y: frame, bars with spear tips."""
    z0 = -0.05  # sunk: the leaves stand 1.5 m out, where the ground has dropped
    w = x1 - x0
    parts = [lib.box("leaf_rail", (w, 0.05, 0.05), ((x0 + x1) / 2, y, z0 + z), bevel=0, mat="paint_trim")
             for z in (0.0, 0.5, h - 0.25)]
    for x in (x0 + 0.03, x1 - 0.03):
        parts.append(lib.box("leaf_stile", (0.06, 0.06, h), (x, y, z0), bevel=0, mat="paint_trim"))
    n = 6
    for i in range(1, n):
        x = x0 + w * i / n
        parts.append(lib.cyl("leaf_bar", 0.016, h - 0.05, (x, y, z0), sides=6, bevel=0, mat="paint_trim"))
        parts.append(lib.cone("leaf_tip", 0.04, 0.12, (x, y, z0 + h - 0.06), sides=4, bevel=0, mat="auto_yellow"))
    parts.append(lib.tube("leaf_scroll", [(x0 + 0.1, y, z0 + h - 0.25), ((x0 + x1) / 2, y, z0 + h - 0.05),
                                          (x1 - 0.1, y, z0 + h - 0.25)], 0.02, sides=6, smooth=True,
                          mat="paint_trim"))
    return parts


def park_gate(root):
    for sx in (-1, 1):
        x = sx * 1.2
        lib.box("pillar", (0.8, 0.8, 3.0), (x, 0, -0.6), bevel=0.04, mat="terracotta")
        lib.box("pillar_base", (0.92, 0.92, 0.9), (x, 0, -0.6), bevel=0.04, mat="concrete")
        for z in (0.9, 1.7):
            lib.box("course", (0.84, 0.84, 0.08), (x, 0, z), bevel=0.02, mat="cream")
        lib.box("cap", (0.96, 0.96, 0.12), (x, 0, 2.4), bevel=0.03, mat="cream")
        lib.box("cap_top", (0.7, 0.7, 0.08), (x, 0, 2.52), bevel=0.02, mat="concrete")
        lib.cyl("lamp_stem", 0.05, 0.14, (x, 0, 2.6), sides=8, bevel=0, mat="plastic_black")
        # recessed panel on the front face
        lib.box("panel", (0.5, 0.04, 0.6), (x, -0.4, 1.05), bevel=0.015, mat="wood_dark")
    globes = [lib.blob("globe", (0.26, 0.26, 0.26), (sx * 1.2, 0, 2.72), mat=lib.emit("tube_white", 2.0),
                        segments=10, rings=6)
              for sx in (-1, 1)]
    # iron arch over the opening, the board on it
    lib.tube("arch", [(-0.8, 0, 2.15), (-0.45, 0, 2.5), (0, 0, 2.6), (0.45, 0, 2.5), (0.8, 0, 2.15)], 0.045,
             sides=8, smooth=True, mat="paint_trim")
    for x in (-0.95, -0.35, 0.35, 0.95):
        lib.box("strut", (0.05, 0.05, 0.35 if abs(x) > 0.8 else 0.4), (x, 0, 2.45 if abs(x) > 0.8 else 2.5), bevel=0.01, mat="paint_trim")
    lib.box("board", (2.32, 0.06, 0.6), (0, 0, 2.58), bevel=0.02, mat="paint_trim")
    lib.tube("crest", [(-1.1, 0, 3.18), (-0.5, 0, 3.15), (0, 0, 3.2), (0.5, 0, 3.15), (1.1, 0, 3.18)], 0.025,
             sides=6, smooth=True, mat="paint_trim")
    for x in (-0.9, -0.3, 0.3, 0.9):
        lib.cyl("crest_post", 0.015, 0.05, (x, 0, 3.15), sides=6, bevel=0, mat="paint_trim")
    lib.blob("crest_ball", (0.12, 0.12, 0.12), (0, 0, 3.1), mat="auto_yellow", segments=8, rings=5)
    lib.sign("park", (2.2, 0.5), (0, -0.035, 2.88))
    # leaves hang in the line y = 0.3 behind the pillars' centres; both swing inward (+Y) clear of the opening
    pivoted(iron_leaf(-0.8, -0.02, 0.3), (-0.8, 0.3, 0), 112)  # thrown wide open
    pivoted(iron_leaf(0.02, 0.8, 0.3), (0.8, 0.3, 0), -94)  # pushed just past square
    glow = lib.join(globes, "glow_gate")
    lib.join(static(root, (glow,)), "body")

    lib.light("gate", (0, -0.6, 2.4), "tube_white", radius=3.0, intensity=0.8)
    for sx in (-1, 1):
        lib.collider_box(f"pillar_{'l' if sx < 0 else 'r'}", (0.92, 0.92, 3.12), (sx * 1.2, 0, -0.6))
    for side, hx, a in (("l", -0.8, 112), ("r", 0.8, -94 + 180)):  # the open leaves, outside the opening
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        lib.collider_box(f"leaf_{side}", (0.78, 0.08, 1.6), (hx + 0.39 * c, 0.3 + 0.39 * s, 0), rot=(0, 0, a))
    return [("arch", ((0, 0, 2.7), 1.4))]


# ---------------------------------------------------------------- fence

def fence(root):
    lib.box("kerb", (3.0, 0.25, 0.85), (0, 0, -0.6), bevel=0.03, mat="cream")
    for sx in (-1, 1):
        x = sx * 1.44
        lib.box("post", (0.1, 0.1, 1.38), (x, 0, -0.6), bevel=0, mat="paint_trim")
        lib.cone("post_cap", 0.09, 0.12, (x, 0, 0.78), sides=4, bevel=0, mat="auto_yellow", rot=(0, 0, 45))
    for z in (0.34, 0.72):
        lib.box("rail", (2.8, 0.04, 0.04), (0, 0, z), bevel=0, mat="paint_trim")
    n = 18
    for i in range(1, n):
        x = -1.4 + 2.8 * i / n
        lib.box("bar", (0.025, 0.025, 0.53), (x, 0, 0.25), bevel=0, mat="paint_trim")
        lib.cone("tip", 0.035, 0.09, (x, 0, 0.78), sides=4, bevel=0, mat="auto_yellow", rot=(0, 0, 45))
    lib.join(static(root), "body")
    lib.collider_box("fence", (3.0, 0.25, 1.5), (0, 0, -0.6))
    return []


# ---------------------------------------------------------------- chhatri

def chhatri(root):
    P = 0.45
    lib.cyl("plinth", 1.54, P + 0.59, (0, 0, -0.6), sides=16, bevel=0.04, mat="concrete")
    lib.cyl("plinth_lip", 1.6, 0.08, (0, 0, P - 0.08), sides=16, bevel=0.025, mat="cream")
    lib.box("step", (0.9, 0.32, 0.24), (0, -1.62, -0.02), bevel=0.03, mat="concrete")
    for k in range(4):
        a = math.radians(45 + 90 * k)
        x, y = 1.12 * math.cos(a), 1.12 * math.sin(a)
        lib.box("pillar_base", (0.34, 0.34, 0.16), (x, y, P), bevel=0, mat="cream")
        lib.box("pillar", (0.24, 0.24, 1.9), (x, y, P + 0.1), bevel=0.04, mat="terracotta")
        lib.box("capital", (0.36, 0.36, 0.14), (x, y, P + 1.94), bevel=0.03, mat="cream")
        lib.box("bracket", (0.12, 0.3, 0.16), (x * 1.1, y * 1.1, P + 1.8), bevel=0, mat="cream",
                rot=(0, 0, math.degrees(a) + 90))
    lib.cyl("chhajja", 1.6, 0.16, (0, 0, 2.5), radius_top=1.36, sides=16, bevel=0, mat="cream")
    lib.cyl("drum", 1.36, 0.28, (0, 0, 2.62), sides=16, bevel=0.03, mat="cream")
    lib.cyl("drum_band", 1.38, 0.07, (0, 0, 2.72), sides=16, bevel=0, mat="terracotta")
    lib.blob("dome", (2.4, 2.4, 1.6), (0, 0, 2.9), anchor="center", mat="cream", segments=16, rings=9)
    lib.cyl("lotus", 0.32, 0.1, (0, 0, 3.6), radius_top=0.18, sides=12, bevel=0.02, mat="terracotta")
    lib.blob("kalash", (0.2, 0.2, 0.16), (0, 0, 3.66), mat="auto_yellow", segments=10, rings=6)
    lib.cone("finial", 0.05, 0.14, (0, 0, 3.8 - 0.14 - 0.0), sides=8, bevel=0, mat="auto_yellow")
    # a stone bench ring inside, open at the front
    for k in range(5):
        a = math.radians(-90 + 36 + 72 * k + 36)  # five segments, the gap faces -Y
        lib.box("bench", (0.86, 0.34, 0.08), (0.78 * math.cos(a), 0.78 * math.sin(a), P + 0.36), bevel=0.02,
                mat="cream", rot=(0, 0, math.degrees(a) + 90))
        lib.box("bench_leg", (0.3, 0.2, 0.36), (0.78 * math.cos(a), 0.78 * math.sin(a), P), bevel=0,
                mat="concrete", rot=(0, 0, math.degrees(a) + 90))
    # one bare bulb hanging under the dome
    lib.tube("flex", [(0, 0, 2.62), (0, 0, 2.2)], 0.012, sides=4, mat="plastic_black")
    bulb = lib.blob("glow_bulb", (0.12, 0.12, 0.15), (0, 0, 2.08), mat=lib.emit("amber_window", 3.0),
                    segments=8, rings=6)
    lib.join(static(root, (bulb,)), "body")

    lib.light("chhatri", (0, 0, 2.0), "amber_window", radius=3.0, intensity=0.9)
    lib.collider(lib.cyl("plinth", 1.58, P + 0.6, (0, 0, -0.6), sides=12, bevel=0, mat=None), "hull")
    for k in range(4):
        a = math.radians(45 + 90 * k)
        lib.collider_box(f"pillar_{k}", (0.3, 0.3, 2.0), (1.12 * math.cos(a), 1.12 * math.sin(a), P))
    return [("inside", ((0, -0.4, 1.2), 1.4))]


# ---------------------------------------------------------------- trees and bush

def tree_a(root):
    """Neem: a trunk leaning to +X, five rounded blobs in two greens, top at 6.5."""
    lib.tube("trunk", [(0, 0, -0.6), (0.0, 0, 0.4), (0.25, 0.05, 1.8), (0.65, 0.1, 3.3)], 0.2, sides=6,
             smooth=True, mat="wood_dark")
    lib.blob("flare", (0.8, 0.65, 0.45), (0, 0, -0.3), mat="wood_dark", segments=6, rings=4)
    for end in ((-0.9, 0.4, 3.9), (1.9, -0.3, 4.0), (0.6, -0.8, 4.4), (1.0, 0.8, 4.6)):
        lib.tube("branch", [(0.5, 0.08, 2.7), end], 0.09, sides=4, mat="wood_dark")
    for size, loc, m in (((3.0, 2.6, 2.0), (0.6, 0.1, 3.2), "leaf_dark"),
                         ((2.4, 2.2, 1.8), (-0.8, 0.4, 3.7), "leaf_light"),
                         ((2.4, 2.2, 1.8), (2.0, -0.3, 3.8), "leaf_light"),
                         ((2.2, 2.0, 1.7), (0.4, -0.9, 4.3), "leaf_dark"),
                         ((2.2, 2.0, 1.8), (1.0, 0.9, 4.5), "leaf_dark"),
                         ((2.0, 1.8, 1.5), (0.6, 0.0, 5.0), "leaf_light")):
        lib.blob("leaves", size, loc, mat=m, segments=8, rings=6)
    lib.join(static(root), "body")
    lib.collider_box("trunk", (0.45, 0.45, 3.6), (0, 0, -0.6), rot=(0, 10, 0))
    return []


def tree_b(root):
    """Gulmohar: short trunk forking into a wide flat umbrella, red-orange blossom clusters on top, 5 m."""
    lib.tube("trunk", [(0, 0, -0.6), (0, 0, 0.6), (0.1, 0.05, 2.0)], 0.2, sides=6, smooth=True, mat="wood_dark")
    lib.blob("flare", (0.7, 0.6, 0.32), (0, 0, -0.18), mat="wood_dark", segments=6, rings=4)
    for end in ((1.6, 0.3, 3.4), (-1.5, 0.2, 3.3), (0.2, 1.4, 3.5), (0.1, -1.4, 3.4)):
        lib.tube("branch", [(0.1, 0.05, 1.9), (end[0] * 0.5, end[1] * 0.5, 3.0), (end[0], end[1], end[2] + 0.4)], 0.1, sides=4,
                 mat="wood_dark")
    for size, loc in (((3.2, 2.8, 1.1), (0.0, 0.0, 3.5)),
                      ((2.4, 2.2, 0.95), (1.6, 0.4, 3.35)),
                      ((2.4, 2.2, 0.95), (-1.6, 0.2, 3.3)),
                      ((2.2, 2.0, 0.9), (0.3, 1.4, 3.45)),
                      ((2.2, 2.0, 0.9), (-0.2, -1.4, 3.4))):
        lib.blob("leaves", size, (loc[0], loc[1], loc[2] + 0.3), mat="leaf_dark", segments=8, rings=5)
    for loc in ((0.0, 0.0, 4.15), (1.4, 0.4, 3.85), (-1.5, 0.1, 3.8), (0.4, 1.3, 3.95), (-0.3, -1.3, 3.9),
                (2.4, 0.1, 3.55), (-2.4, 0.4, 3.5), (0.9, -0.8, 4.0), (-0.9, 0.9, 4.05), (0.8, 2.0, 3.6)):
        lib.blob("blossom", (0.85, 0.8, 0.55), (loc[0], loc[1], loc[2] + 0.3), mat="flower_red", segments=6, rings=4)
    lib.join(static(root), "body")
    lib.collider_box("trunk", (0.45, 0.45, 2.6), (0, 0, -0.6))
    return []


def bush(root):
    lib.blob("ball", (1.1, 1.1, 1.0), (0, 0, -0.2), mat="leaf_dark", segments=12, rings=8)
    # lighter clipped lumps half sunk into the upper shoulder, so the top catches the light
    for loc in ((-0.18, -0.2, 0.5), (0.22, -0.05, 0.52), (-0.05, 0.22, 0.54)):
        lib.blob("tuft", (0.55, 0.55, 0.36), loc, mat="leaf_light", segments=6, rings=4)
    lib.join(static(root), "body")
    return []


# ---------------------------------------------------------------- flowerbed

def flowerbed(root):
    W, D = 2.4, 1.0
    lib.box("soil", (W - 0.1, D - 0.1, 0.16), (0, 0, -0.1), bevel=0.03, mat="wood_dark")
    # tilted bricks round the edge, alternating white and red
    k = 0
    for side, length, n in (("x", W, 20), ("y", D, 8)):
        for s in (-1, 1):
            for i in range(n):
                t = -length / 2 + (length - 0.1) * (i + 0.5) / n  # lean toward +, stay inside
                if side == "x":
                    loc, rot = (t, s * (D / 2 - 0.03 + 0.01 * (k % 2)), -0.08), (0, 40, 0)
                else:
                    loc, rot = (s * (W / 2 - 0.03 + 0.01 * (k % 2)), t, -0.08), (-40, 0, 0)
                lib.box("brick", (0.1, 0.06, 0.16) if side == "x" else (0.06, 0.1, 0.16), loc, bevel=0,
                        rot=rot, mat="cream" if k % 2 else "cloth_red")
                k += 1
    # marigolds: leafy bases with orange and yellow heads
    for i, (x, y) in enumerate(((-0.95, -0.25), (-0.65, 0.2), (-0.35, -0.2), (0.0, 0.22), (0.3, -0.18),
                                (-0.95, 0.25), (0.35, 0.25), (-0.1, -0.25))):
        lib.blob("mg_leaf", (0.3, 0.3, 0.2), (x, y, 0.02), mat="leaf_light", segments=8, rings=4)
        lib.blob("mg_head", (0.15, 0.15, 0.11), (x + 0.04, y - 0.03, 0.16), mat="wall_ochre" if i % 2 else
                 "auto_yellow", segments=8, rings=5)
        lib.blob("mg_head", (0.13, 0.13, 0.1), (x - 0.07, y + 0.05, 0.13), mat="auto_yellow" if i % 2 else
                 "wall_ochre", segments=8, rings=5)
    # rose bush at the right end
    lib.blob("rose_bush", (0.6, 0.55, 0.55), (0.82, 0, 0.0), mat="leaf_dark", segments=10, rings=6)
    for x, y, z in ((0.7, -0.2, 0.42), (0.95, -0.1, 0.48), (0.8, 0.15, 0.5), (1.0, 0.18, 0.38), (0.62, 0.05, 0.47)):
        lib.blob("rose", (0.11, 0.11, 0.1), (x, y, z), mat="cloth_red", segments=8, rings=5)
    lib.join(static(root), "body")
    return [("edge", ((0.9, -0.3, 0.1), 0.5))]


# ---------------------------------------------------------------- build

BUILDERS = {"fountain": fountain, "park_gate": park_gate, "fence": fence, "chhatri": chhatri,
            "tree_a": tree_a, "tree_b": tree_b, "bush": bush, "flowerbed": flowerbed}


def build(name):
    lib.reset()
    root = lib.asset(name, kind="prop")
    closeups = BUILDERS[name](root)
    for tag, focus in closeups:
        lib.render_preview(f"{PREV}{name}_{tag}", views=("iso",), focus=focus)
    lib.render_preview(PREV + name, views=("iso", "front", "top"))
    lib.finish(name, previews=False)


def garden():
    """A small garden laid out with all eight, to judge them together."""
    lib.reset()
    place = [("park_gate", (0, -7.5, 0), 0), ("fountain", (0, 0, 0), 0), ("chhatri", (6.0, 3.5, 0), 0),
             ("tree_a", (-5.5, 3.5, 0), 0), ("tree_b", (5.5, -3.5, 0), 0), ("tree_a", (-6.5, -3.0, 0), 140),
             ("bush", (-1.6, -5.5, 0), 0), ("bush", (1.6, -5.5, 0), 0), ("bush", (-3.0, 0.5, 0), 0),
             ("flowerbed", (0, -3.6, 0), 0), ("flowerbed", (0, 3.6, 0), 0)]
    for x0 in (-3.8, -6.8):  # fence runs either side of the gate
        place.append(("fence", (x0, -7.5, 0), 0))
        place.append(("fence", (-x0, -7.5, 0), 0))
    loaded = {}
    for name, loc, rz in place:
        if name not in loaded:
            with bpy.data.libraries.load(lib._path(f"tools/blender/out/{name}.blend")) as (src, dst):
                dst.objects = list(src.objects)
            loaded[name] = dst.objects
            objs = dst.objects
        else:
            objs = []
            mapping = {}
            for o in loaded[name]:
                c = o.copy()
                mapping[o] = c
                objs.append(c)
            for c in objs:
                if c.parent in mapping:
                    c.parent = mapping[c.parent]
        for o in objs:
            bpy.context.scene.collection.objects.link(o)
            if o.parent is None:
                o.location = loc
                o.rotation_euler.z = math.radians(rz)
    lib.render_preview(PREV + "garden", views=("iso", "top"), size=(1600, 1000))


def main():
    args = lib.argv()
    names = [a for a in args if a in BUILDERS] or ([] if args else list(BUILDERS))
    for n in names:
        build(n)
    if not args or "garden" in args:
        garden()


lib.run(main)
