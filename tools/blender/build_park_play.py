"""Children's park in a Delhi colony: painted iron pipe in primary colours, chipped.
bench, swing, slide, seesaw, roundabout, bin_penguin, park_lamp, football (docs/progress/_wave2.md, park_play).
Front = Blender -Y, long side along X (the slide's chute runs down toward -Y). Static legs go down to z = -0.25.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_park_play.py -- [bench swing ... park]
No argument builds all eight and the playground preview ("park").
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402

lib.PALETTE.update({"rust": "#8a4a2e", "beak_orange": "#e8862c", "globe_warm": "#fff1c9"})
G = -0.25  # foot of every static leg
PREV = "tools/blender/out/previews/"


# ---------------------------------------------------------------- helpers

def rot_along(a, b):
    """Euler degrees turning local +Y onto the direction a -> b (local +Z stays as close to up as it can)."""
    q = (Vector(b) - Vector(a)).to_track_quat("Y", "Z")
    return [math.degrees(x) for x in q.to_euler()]


def bar_box(name, a, b, w, t):
    """col_<name>: a box from a to b (length along it), w wide, t thick."""
    a, b = Vector(a), Vector(b)
    return lib.collider_box(name, (w, (b - a).length, t), tuple((a + b) / 2), rot=rot_along(a, b), anchor="center")


def repivot(obj, p):
    """Move a mesh object's origin to p (parent space) without moving the mesh."""
    p = Vector(p)
    obj.data.transform(Matrix.Translation(-p))
    obj.location = obj.location + p
    return obj


def pipe(points, r=0.04, m="tarp_blue", smooth=False):
    return lib.tube("pipe", points, r, sides=8, smooth=smooth, mat=m)


def chip(p, s=0.06):
    """A chipped, rusty spot of paint: a flat blob stuck on a pipe."""
    return lib.blob("chip", (s, s, s * 0.7), p, mat="rust", anchor="center", segments=8, rings=4)


def foot(p, s=0.24):
    """Concrete poured round a leg, sunk into the ground, its top just showing."""
    return lib.box("footing", (s, s, 0.3), (p[0], p[1], G), bevel=0.06, mat="concrete")


def statics(root, keep=()):
    """Join every plain visible mesh under root into 'body'."""
    parts = [o for o in root.children if o.type == "MESH" and o not in keep and not o.name.startswith(lib.PREFIXES)]
    return lib.join(parts, "body")


def ring(c, r, n=10, plane="xz"):
    out = []
    for i in range(n + 1):
        a = i * math.tau / n
        u, v = r * math.cos(a), r * math.sin(a)
        out.append((c[0] + u, c[1], c[2] + v) if plane == "xz" else (c[0] + u, c[1] + v, c[2]))
    return out


# ---------------------------------------------------------------- assets

def build_bench(root):
    seat = 0.44
    for y in (-0.165, -0.055, 0.055, 0.165):
        lib.box("slat", (1.6, 0.095, 0.045), (0, y, seat - 0.045), bevel=0.015, mat="wood_light")
    for i, z in enumerate((0.55, 0.67, 0.79)):
        y = 0.25 + (z - 0.5) * 0.27
        lib.box("back_slat", (1.6, 0.045, 0.1), (0, y, z - 0.05), rot=(-15, 0, 0), bevel=0.015,
                mat="wood_light" if i != 1 else "wood_dark")
    for sx in (-1, 1):
        x = sx * 0.68
        pipe([(x, -0.2, G), (x, -0.2, seat - 0.05)], 0.035, "cloth_red")
        pipe([(x, 0.2, G), (x, 0.23, seat - 0.05), (x, 0.36, 0.88)], 0.035, "cloth_red")
        pipe([(x, -0.25, seat - 0.06), (x, 0.24, seat - 0.06)], 0.03, "cloth_red")
        pipe([(x, 0.31, 0.67), (x, 0.05, 0.66), (x, -0.24, 0.62), (x, -0.26, 0.5), (x, -0.2, seat - 0.05)],
             0.032, "cloth_red", smooth=True)
        lib.blob("arm_end", (0.09, 0.09, 0.07), (x, -0.25, 0.6), mat="cloth_red", anchor="center")
        lib.blob("head", (0.08, 0.08, 0.08), (x, 0.36, 0.89), mat="cloth_red", anchor="center")
        chip((x + sx * 0.03, -0.2, 0.15))
    pipe([(-0.68, 0.0, 0.14), (0.68, 0.0, 0.14)], 0.025, "cloth_red")
    pipe([(-0.68, 0.0, 0.14), (-0.68, -0.2, 0.14)], 0.025, "cloth_red")
    pipe([(0.68, 0.0, 0.14), (0.68, 0.2, 0.14)], 0.025, "cloth_red")
    # a kulhad of chai somebody left behind
    lib.cyl("kulhad", 0.04, 0.08, (0.55, -0.1, seat), radius_top=0.05, sides=10, mat="terracotta")
    statics(root)
    lib.collider_box("bench_seat", (1.62, 0.5, 0.09), (0, 0, seat - 0.09))
    bar_box("bench_back", (0, 0.29, 0.48), (0, 0.36, 0.86), 1.62, 0.07)
    lib.empty("spawn_sit", (0, 0, seat))
    # the cat's perch at the end away from the kulhad, looking out the way the bench faces
    lib.point("perch", (-0.5, -0.1, seat + 0.18), "perch", "Sit", 1.2)
    lib.empty("spawn_perch", (-0.5, -0.02, seat))


def build_swing(root):
    top = 2.3
    for sx in (-1, 1):
        x = sx * 1.5
        for sy in (-1, 1):
            pipe([(x, sy * 0.8, G), (x, 0, top)], 0.05, "tarp_blue")
            foot((x, sy * 0.8))
            chip((x + 0.04, sy * 0.55, 0.85))
        pipe([(x, -0.52, 0.85), (x, 0.52, 0.85)], 0.035, "cloth_red")
        lib.blob("bar_end", (0.16, 0.16, 0.16), (sx * 1.56, 0, top), mat="cloth_red", anchor="center")
        bar_box(f"leg_{'l' if sx < 0 else 'r'}f", (x, -0.8, G), (x, 0, top), 0.11, 0.11)
        bar_box(f"leg_{'l' if sx < 0 else 'r'}b", (x, 0.8, G), (x, 0, top), 0.11, 0.11)
    pipe([(-1.56, 0, top), (1.56, 0, top)], 0.06, "auto_yellow")
    chip((0.2, -0.05, top + 0.03), 0.07)
    body = statics(root)
    for name, x in (("seat_l", -0.65), ("seat_r", 0.65)):
        parts = []
        for dx in (-0.2, 0.2):
            parts.append(lib.cyl("hanger", 0.075, 0.05, (x + dx, 0, top), rot=(0, 90, 0), anchor="center",
                                 sides=10, bevel=0.01, mat="steel"))
            parts.append(lib.tube("chain", [(x + dx, 0, top - 0.05), (x + dx, 0, 0.47)], 0.016, sides=4,
                                  mat="steel"))
            for z in (0.8, 1.3, 1.8):  # a few fat links so it reads as chain
                parts.append(lib.blob("link", (0.035, 0.035, 0.08), (x + dx, 0, z), mat="steel", anchor="center",
                                      segments=6, rings=4))
        parts.append(lib.box("seat", (0.5, 0.2, 0.05), (x, 0, 0.45), bevel=0.018,
                             mat="cloth_red" if x < 0 else "auto_yellow"))
        repivot(lib.join(parts, name), (x, 0, top))
    return body


def chute_z(y):
    """Height of the chute bed at y: flat at the top lip and at the run-out, steepest in the middle."""
    s = min(1.0, max(0.0, (y + 1.75) / 2.45))
    return 0.3 + 1.15 * s * s * (3 - 2 * s)


def build_slide(root):
    plat = 1.45
    ys = [-1.75 + 2.45 * i / 14 for i in range(15)]
    bed = [(y, chute_z(y)) for y in ys] + [(y, chute_z(y) - 0.05) for y in reversed(ys)]
    # extrude in "xz" with (y, z) points, then turn 90 about Z so the profile lies along Y
    lib.extrude("chute_bed", bed, 0.56, plane="xz", bevel=0.01, rot=(0, 0, 90), mat="steel")
    wall = [(y, chute_z(y) + 0.15) for y in ys] + [(y, chute_z(y) - 0.04) for y in reversed(ys)]
    for sx in (-1, 1):
        lib.extrude("chute_wall", wall, 0.05, (sx * 0.3, 0, 0), plane="xz", bevel=0.012, rot=(0, 0, 90), mat="cloth_red")
        # chute legs and platform posts
        pipe([(sx * 0.25, -0.7, G), (sx * 0.25, -0.7, chute_z(-0.7) - 0.05)], 0.04, "tarp_blue")
        for y in (0.72, 1.18):
            pipe([(sx * 0.33, y, G), (sx * 0.33, y, plat - 0.03)], 0.045, "tarp_blue")
            foot((sx * 0.33, y), 0.2)
        foot((sx * 0.25, -0.7), 0.18)
        # guard hoops round the platform
        pipe([(sx * 0.36, 1.18, plat), (sx * 0.36, 1.12, 1.84), (sx * 0.36, 0.8, 1.86), (sx * 0.36, 0.62, 1.52)],
             0.035, "auto_yellow", smooth=True)
        # ladder rails, from the ground up to the platform edge
        pipe([(sx * 0.28, 1.65, G), (sx * 0.28, 1.2, plat + 0.05)], 0.035, "tarp_blue")
        chip((sx * 0.37, 0.72, 0.7))
    for i in range(1, 6):
        t = (i * 0.3 - G) / (plat + 0.05 - G)
        y, z = 1.65 - 0.45 * t, G + (plat + 0.05 - G) * t
        pipe([(-0.28, y, z), (0.28, y, z)], 0.03, "auto_yellow")
    lib.box("platform", (0.72, 0.54, 0.07), (0, 0.95, plat - 0.07), bevel=0.02, mat="steel")
    pipe([(-0.33, 0.72, 0.6), (0.33, 0.72, 0.6)], 0.03, "cloth_red")
    pipe([(-0.33, 1.18, 0.6), (0.33, 1.18, 0.6)], 0.03, "cloth_red")
    statics(root)
    y0, y1 = -1.3825, 0.3325
    bar_box("chute", (0, y0, chute_z(y0) - 0.03), (0, y1, chute_z(y1) - 0.03), 0.62, 0.06)
    lib.collider_box("runout", (0.62, 0.4, 0.35), (0, -1.57, chute_z(-1.75) - 0.35))
    lib.collider_box("platform", (0.74, 0.9, 0.1), (0, 0.77, plat - 0.1))
    bar_box("ladder", (0, 1.67, 0.0), (0, 1.22, plat), 0.6, 0.08)


def build_seesaw(root):
    piv = Vector((0, 0, 0.55))
    tilt = 14.0  # rest: the +X end down on its tyre
    lib.box("base", (0.4, 0.6, 0.35), (0, 0, G), bevel=0.06, mat="concrete")
    for sy in (-1, 1):
        lib.box("post", (0.12, 0.06, 0.7), (0, sy * 0.2, 0.0), bevel=0.02, mat="tarp_blue")
        lib.cyl("post_cap", 0.07, 0.07, (0, sy * 0.2, piv.z), rot=(90, 0, 0), anchor="center", mat="auto_yellow")
    lib.cyl("axle", 0.035, 0.5, piv, rot=(90, 0, 0), anchor="center", mat="steel")
    chip((0.06, -0.22, 0.3))
    for sx in (-1, 1):  # old tyres half sunk under each end
        lib.tube("tyre", ring((sx * 1.4, 0, -0.05), 0.17, 12), 0.05, sides=8, smooth=True, mat="plastic_black")
    statics(root)
    parts = [lib.box("board", (3.0, 0.26, 0.07), (0, 0, 0.57), bevel=0.02, mat="auto_yellow"),
             lib.box("clamp", (0.2, 0.3, 0.1), (0, 0, 0.51), bevel=0.02, mat="steel")]
    for sx in (-1, 1):
        x = sx * 1.12
        parts.append(pipe([(x, 0, 0.64), (x, 0, 0.9)], 0.03, "cloth_red"))
        parts.append(pipe([(x, -0.15, 0.9), (x, 0.15, 0.9)], 0.03, "cloth_red"))
        parts.append(lib.box("pad", (0.36, 0.28, 0.04), (sx * 1.34, 0, 0.64), bevel=0.015, mat="plastic_black"))
        parts.append(lib.box("end_band", (0.1, 0.27, 0.09), (sx * 1.46, 0, 0.567), bevel=0.02, mat="cloth_red"))
    plank = repivot(lib.join(parts, "plank"), piv)
    plank.rotation_euler.y = math.radians(tilt)
    rot = Matrix.Rotation(math.radians(tilt), 3, "Y")
    a, b = (piv + rot @ Vector((sx * 1.5, 0, 0.055)) for sx in (-1, 1))
    bar_box("plank", a, b, 0.28, 0.08)
    lib.collider_box("stand", (0.16, 0.56, piv.z + 0.05 - G), (0, 0, G))


def build_roundabout(root):
    lib.cyl("hub_base", 0.55, 0.37, (0, 0, G), sides=14, bevel=0.05, mat="concrete")
    lib.cyl("bearing", 0.12, 0.1, (0, 0, 0.1), sides=12, mat="steel")
    statics(root)
    parts = []
    cols = ("cloth_red", "auto_yellow", "tarp_blue", "auto_green")
    for k, m in enumerate(cols):
        a0 = k * math.pi / 2
        pts = [(0, 0)] + [(0.97 * math.cos(a0 + j * math.pi / 2 / 6), 0.97 * math.sin(a0 + j * math.pi / 2 / 6))
                          for j in range(7)]
        parts.append(lib.extrude("deck", pts, 0.07, (0, 0, 0.21), bevel=0.012, mat=m))
    parts.append(lib.cyl("deck_under", 1.0, 0.04, (0, 0, 0.18), sides=24, bevel=0.01, mat="steel"))
    parts.append(lib.tube("rim", ring((0, 0, 0.27), 0.98, 24, "xy"), 0.025, sides=6, mat="steel"))
    parts.append(lib.cyl("mast", 0.06, 0.7, (0, 0, 0.28), sides=10, mat="steel"))
    parts.append(lib.blob("mast_cap", (0.16, 0.16, 0.14), (0, 0, 0.98), mat="cloth_red", anchor="center"))
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        c, s = math.cos(a), math.sin(a)
        parts.append(pipe([(0.05 * c, 0.05 * s, 0.86), (0.55 * c, 0.55 * s, 0.84), (0.82 * c, 0.82 * s, 0.62),
                           (0.86 * c, 0.86 * s, 0.28)], 0.032, "auto_yellow", smooth=True))
    parts.append(lib.tube("grab_ring", ring((0, 0, 0.8), 0.62, 16, "xy"), 0.028, sides=6, mat="tarp_blue"))
    parts.append(chip((0.6, 0.15, 0.82)))
    lib.join(parts, "spinner")  # origin at the asset origin: on the axis
    lib.collider(lib.cyl("col_roundabout", 1.0, 0.3 - G, (0, 0, G), sides=8, bevel=0, mat=None), "hull")


def build_bin_penguin(root):
    p = [lib.cyl("base", 0.2, 0.06, (0, 0, 0), sides=12, bevel=0.015, mat="plastic_black"),
         lib.blob("body", (0.56, 0.5, 0.84), (0, 0.02, 0.04), mat="plastic_black"),
         lib.blob("belly", (0.44, 0.3, 0.62), (0, -0.12, 0.08), mat="fur_white"),
         # the open beak is the bin's mouth
         lib.blob("mouth", (0.26, 0.12, 0.17), (0, -0.25, 0.58), mat="navy", anchor="center"),
         lib.blob("beak_up", (0.32, 0.26, 0.08), (0, -0.3, 0.69), rot=(-12, 0, 0), mat="beak_orange",
                  anchor="center"),
         lib.blob("beak_lo", (0.28, 0.22, 0.07), (0, -0.28, 0.48), rot=(14, 0, 0), mat="beak_orange",
                  anchor="center")]
    for sx in (-1, 1):
        p += [lib.blob("eye", (0.1, 0.05, 0.11), (sx * 0.1, -0.2, 0.78), mat="fur_white", anchor="center"),
              lib.blob("pupil", (0.045, 0.03, 0.055), (sx * 0.1, -0.225, 0.78), mat="plastic_black",
                       anchor="center"),
              lib.blob("flipper", (0.08, 0.2, 0.38), (sx * 0.28, 0.0, 0.42), rot=(10, sx * -14, 0),
                       mat="plastic_black", anchor="center"),
              lib.blob("foot", (0.15, 0.2, 0.06), (sx * 0.12, -0.15, 0.0), mat="beak_orange")]
    lib.dyn(lib.join(p, "dyn_bin_penguin"), 45)  # the owner: it must stay put


def build_park_lamp(root):
    lib.cyl("footing", 0.2, 0.33, (0, 0, G), sides=12, bevel=0.05, mat="concrete")
    lib.cyl("foot", 0.14, 0.45, (0, 0, 0.05), radius_top=0.07, sides=12, mat="auto_green")
    lib.cyl("collar_low", 0.09, 0.06, (0, 0, 0.48), sides=12, mat="auto_yellow")
    lib.cyl("post", 0.05, 1.7, (0, 0, 0.5), sides=10, mat="auto_green")
    lib.cyl("collar_top", 0.085, 0.07, (0, 0, 2.18), sides=12, mat="auto_yellow")
    lib.cyl("cup", 0.07, 0.07, (0, 0, 2.24), radius_top=0.12, sides=12, mat="auto_green")
    chip((0.05, -0.02, 1.2), 0.05)
    globe = lib.blob("glow_globe", (0.36, 0.36, 0.34), (0, 0, 2.27), mat=lib.emit("globe_warm", 2.5), segments=14,
                     rings=10)
    statics(root, keep=(globe,))
    lib.light("globe", (0, 0, 2.44), "#fff1c9", radius=4.0, intensity=1.0)
    lib.point("lamp", (0, -0.25, 0.8), "lamp", "Lamp", 1.4)
    lib.collider_box("post", (0.28, 0.28, 2.6 - G), (0, 0, G))


def build_football(root):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=0.13)
    for f in bm.faces:  # the 12 corners of the icosahedron become the dark patches
        f.material_index = int(any(len(v.link_edges) == 5 for v in f.verts))
    # tip it so a patch does not sit dead centre in every view
    bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(0.5, 3, "X") @ Matrix.Rotation(0.3, 3, "Y"))
    # lib has no two-colour primitive: use its internal _mesh and add the second slot
    ball = lib._mesh("dyn_football", bm, (0, 0, 0), (0, 0, 0), "base", 0, "fur_white", None, {}, hard_angle=180)
    ball.data.materials.append(lib.mat("plastic_black"))
    lib.dyn(ball, 0.4, shape="ball")


BUILDERS = {"bench": build_bench, "swing": build_swing, "slide": build_slide, "seesaw": build_seesaw,
            "roundabout": build_roundabout, "bin_penguin": build_bin_penguin, "park_lamp": build_park_lamp,
            "football": build_football}
CLOSE = {"bench": ((0.6, -0.1, 0.5), 0.6), "bin_penguin": ((0, -0.1, 0.6), 0.35)}


def build(name):
    lib.reset()
    root = lib.asset(name, kind="prop")
    BUILDERS[name](root)
    lib.render_preview(PREV + name, views=("iso", "front", "side"))
    if name in CLOSE:
        lib.render_preview(PREV + name + "_close", views=("iso",), focus=CLOSE[name])
    lib.finish(name, previews=False)


def park():
    """All eight laid out as a playground with two trees, on a patch of grass."""
    lib.reset()
    spots = [("swing", (-3.2, 2.2), 0), ("slide", (2.6, 2.4), -90), ("seesaw", (-2.4, -2.6), 0),
             ("roundabout", (1.0, -1.2), 0), ("bench", (5.2, -1.0), 90), ("bin_penguin", (4.8, 1.0), 60),
             ("park_lamp", (5.4, -3.0), 0), ("football", (-0.4, 0.9), 0), ("tree", (-7.0, 1.0), 0),
             ("tree", (7.0, 3.5), 40)]
    for name, (x, y), h in spots:
        with bpy.data.libraries.load(lib._path(f"tools/blender/out/{name}.blend")) as (src, dst):
            dst.objects = list(src.objects)
        for o in dst.objects:
            bpy.context.scene.collection.objects.link(o)
            if o.parent is None:
                o.location = (x, y, 0)
                o.rotation_euler.z = math.radians(h)
    lib.plane("grass", (17, 10.5), (0.3, 0.2, 0), mat="leaf_dark", facing="up")
    lib.render_preview(PREV + "park_play_layout", views=("iso", "top"), size=(1600, 1000))


def main():
    args = lib.argv()
    names = [a for a in args if a in BUILDERS] or ([] if args else list(BUILDERS))
    for n in names:
        build(n)
    if not args or "park" in args:
        park()


lib.run(main)
