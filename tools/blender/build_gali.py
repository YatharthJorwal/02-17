"""What makes a lane a gali: a street dog, washing lines, lane paving, a leaning lamp, a charpai, and a mandi stall
and a thela shut for the night under tied tarpaulins. Spec: the "gali" section of docs/progress/_wave3.md.
Blender frame: front -Y, origin on the ground at the centre of the footprint, Z up.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_gali.py -- [dog clothesline ...] [lane]
No argument builds every asset and the lane mock-up. `lane` alone re-renders the mock-up from the saved .blend files.
Writes public/models/<asset>.glb, tools/blender/out/<asset>.blend, tools/blender/out/previews/<asset>_*.png.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh  # noqa: E402
import bpy  # noqa: E402
import lib  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

lib.PALETTE.update({
    # extra colours (six at most)
    "jute": "#c4a56a",        # rope, charpai weave
    "bulb_warm": "#ffd9a0",   # the bare bulb
    "brick": "#9c5038",       # brick patches in the paving
    "rust": "#7a4a32",        # old iron: lamp pole, drain cover
    "puddle": "#1c2434",      # dark water
    "flag_stone": "#8c8a82",  # old flagstones
    # role keys (CONTRACT 8.2; repaintable per placement)
    "d_coat": "#c98d52", "d_patch": "#f0e2c6", "d_dark": "#1c1614",
    "cloth_1": "#e2a23a", "cloth_2": "#c23a7a", "cloth_3": "#8fc3e0", "cloth_4": "#2f7d6f",
    "paint_cloth": "#2f6fc0",
})
PREV = "tools/blender/out/previews/"
lib.VIEWS["iso_l"] = (-1.0, -1.0, 0.75)


# ---------------------------------------------------------------- shared helpers

def seg(name, a, b, r, mat, segments=6, rings=5):
    """Clay sausage from a to b in the YZ plane (x of a), ends rounded past both points."""
    a, b = Vector(a), Vector(b)
    d = b - a
    th = -math.degrees(math.atan2(d.y, d.z))  # rotate +Z onto d
    return lib.blob(name, (2 * r, 2 * r, d.length + 2 * r), tuple((a + b) / 2), mat=mat, rot=(th, 0, 0),
                    anchor="center", segments=segments, rings=rings)


def part(name, pieces, pivot):
    """Join pieces into one node named `name` whose origin sits at `pivot` (world)."""
    obj = lib.join(pieces, name)
    obj.data.transform(Matrix.Translation(-Vector(pivot)))
    obj.location = pivot
    return obj


def tris(root):
    n = 0
    for o in [root, *root.children_recursive]:
        if o.type == "MESH" and not o.name.startswith(("col_", "zone_")):
            o.data.calc_loop_triangles()
            n += len(o.data.loop_triangles)
    return n


def done(name, root, budget, focus=None, views=("iso", "front", "side", "top")):
    n = tris(root)
    print(f"[gali] {name}: {n} triangles")
    if n > budget:
        raise ValueError(f"{name}: {n} triangles, budget {budget}")
    lib.render_preview(PREV + name, views=views)
    if focus:
        lib.render_preview(PREV + name + "_close", views=("iso",), focus=focus)
    lib.export_glb(f"public/models/{name}.glb")
    lib.save_blend(f"tools/blender/out/{name}.blend")


def statics(root):
    return [o for o in root.children if o.type == "MESH" and not o.name.startswith(lib.PREFIXES)]


def grid_shell(name, outline, height, hem, ns, nk, mat, fold=None, thick=0.025, nt=32):
    """Cloth draped over a footprint, like the car cover: rings from the middle out follow height(x, y) (ns rings),
    then nk rings drop from the edge to hem(theta, x, y). outline(theta) -> (x, y) on the edge."""
    bm = bmesh.new()
    rings = []
    for i in range(1, ns + nk + 1):
        ring = []
        for j in range(nt):
            th = j * math.tau / nt
            ex, ey = outline(th)
            if i <= ns:
                r = math.sin(i / ns * math.pi / 2)
                x, y = ex * r, ey * r
                z = height(x, y)
            else:
                t = (i - ns) / nk
                ze = height(ex, ey)
                f = 1 + (fold(th, t) if fold else 0.0)
                x, y = ex * f, ey * f
                z = ze + (hem(th, ex, ey) - ze) * t
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    centre = bm.verts.new((0, 0, height(0, 0)))
    for j in range(nt):
        k = (j + 1) % nt
        bm.faces.new((centre, rings[0][j], rings[0][k]))
        for a, b in zip(rings, rings[1:]):
            bm.faces.new((a[j], b[j], b[k], a[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    # shortcut: lib's _mesh finisher is private; fine while lib keeps that signature
    return lib._mesh(name, bm, (0, 0, 0), (0, 0, 0), None, 0, mat, None, {}, hard_angle=180)


def rrect(w, d, p=0.25):
    """Rounded-rectangle outline (half sizes w, d) for grid_shell."""
    def f(th):
        c, s = math.cos(th), math.sin(th)
        return (w * math.copysign(abs(c) ** p, c), d * math.copysign(abs(s) ** p, s))
    return f


# ---------------------------------------------------------------- dog

def build_dog():
    name = "dog"
    lib.reset()
    root = lib.asset("dog_root", kind="prop")
    C, P, K = "d_coat", "d_patch", "d_dark"

    body_c = (0, 0.02, 0.41)
    body = part("body", [
        lib.blob("p", (0.16, 0.46, 0.165), (0, 0.04, 0.42), mat=C, anchor="center", segments=10, rings=7),
        lib.blob("p", (0.17, 0.2, 0.23), (0, -0.15, 0.41), mat=C, anchor="center", segments=8, rings=6),
        lib.blob("p", (0.11, 0.1, 0.17), (0, -0.22, 0.38), mat=P, anchor="center", segments=8, rings=6),
        lib.blob("p", (0.15, 0.2, 0.17), (0, 0.17, 0.42), mat=C, anchor="center", segments=8, rings=6),
    ], body_c)

    legs = {}
    for side, x in (("l", -1), ("r", 1)):
        fx, bx = 0.052 * x, 0.06 * x
        top = (fx, -0.16, 0.4)
        legs["f" + side] = part("leg_f" + side, [
            seg("p", top, (fx, -0.18, 0.06), 0.03, C),
            lib.blob("p", (0.055, 0.085, 0.045), (fx, -0.2, 0.0), mat=P, segments=8, rings=5),
        ], top)
        top = (bx, 0.18, 0.42)
        legs["b" + side] = part("leg_b" + side, [
            lib.blob("p", (0.075, 0.16, 0.19), (bx, 0.19, 0.36), mat=C, anchor="center", segments=8, rings=6),
            seg("p", (bx, 0.2, 0.3), (bx, 0.25, 0.15), 0.028, C),
            seg("p", (bx, 0.25, 0.15), (bx, 0.22, 0.05), 0.024, C),
            lib.blob("p", (0.055, 0.08, 0.045), (bx, 0.2, 0.0), mat=P, segments=8, rings=5),
        ], top)

    neck = (0, -0.21, 0.47)
    head = part("head", [
        seg("p", (0, -0.2, 0.44), (0, -0.28, 0.58), 0.058, C),
        lib.blob("p", (0.14, 0.15, 0.13), (0, -0.3, 0.615), mat=C, anchor="center", segments=10, rings=7),
        lib.blob("p", (0.08, 0.08, 0.05), (0, -0.34, 0.575), mat=P, anchor="center", segments=8, rings=5),
    ], neck)
    snout_p = (0, -0.35, 0.6)
    snout = part("snout", [
        lib.blob("p", (0.075, 0.15, 0.068), (0, -0.41, 0.59), rot=(8, 0, 0), mat=C, anchor="center",
                 segments=8, rings=6),
        lib.blob("p", (0.06, 0.1, 0.035), (0, -0.42, 0.56), mat=P, anchor="center", segments=6, rings=4),
        lib.blob("p", (0.038, 0.032, 0.028), (0, -0.485, 0.605), mat=K, anchor="center", segments=6, rings=4),
    ], snout_p)
    eyes = {}
    for side, x in (("l", -1), ("r", 1)):
        p = (0.04 * x, -0.36, 0.64)
        eyes[side] = part("eye_" + side, [lib.blob("p", (0.026, 0.016, 0.026), p, mat=K, anchor="center",
                                                   segments=6, rings=4)], p)
    ears = {}
    for side, x in (("l", -1), ("r", 1)):
        base = (0.045 * x, -0.29, 0.66)
        e = lib.cone("p", 0.045, 0.11, (0, 0, 0), sides=6, bevel=0, mat=C)
        e.data.transform(Matrix.Scale(0.5, 4, (0, 1, 0)))
        inner = lib.cone("p", 0.026, 0.075, (0, -0.012, 0.008), sides=6, bevel=0, mat="wall_pink")
        inner.data.transform(Matrix.Scale(0.3, 4, (0, 1, 0)))
        ear = lib.join([e, inner], "ear_" + side)
        ear.location = base
        ear.rotation_euler = (math.radians(-12), math.radians(14 * x), 0)
        bpy.context.view_layer.update()
        ear.data.transform(ear.matrix_basis.to_3x3().to_4x4())  # bake the tilt, keep the pivot at the base
        ear.rotation_euler = (0, 0, 0)
        ears[side] = ear

    tail_p = (0, 0.25, 0.47)
    curl = [(0, 0.25, 0.47), (0, 0.32, 0.55), (0, 0.33, 0.65), (0, 0.27, 0.71), (0, 0.2, 0.68),
            (0, 0.18, 0.62)]
    tail = part("tail", [
        lib.tube("p", curl, 0.03, sides=8, mat=C),
        lib.blob("p", (0.065, 0.07, 0.065), curl[-1], mat=P, anchor="center", segments=6, rings=4),
    ], tail_p)

    # hierarchy (no rotations yet, so set_parent's world-keeping is plain subtraction)
    lib.set_parent([head, tail, *legs.values()], body)
    lib.set_parent([snout, *eyes.values(), *ears.values()], head)

    n = tris(root)
    print(f"[gali] dog: {n} triangles", {o.name: len(o.data.loop_triangles) for o in root.children_recursive})
    if n > 1800:
        raise ValueError(f"dog: {n} triangles, budget 1800")
    lib.render_preview(PREV + name, views=("iso", "front", "side"))
    lib.render_preview(PREV + name + "_face", views=("iso",), focus=((0, -0.36, 0.6), 0.16))
    sleep_pose(body, head, snout, tail, legs, eyes, ears)
    lib.render_preview(PREV + name + "_sleep", views=("iso", "side", "top"))
    for o in root.children_recursive:
        o.rotation_euler = (0, 0, 0)
        o.scale = (1, 1, 1)
    body.location = body_c
    lib.export_glb(f"public/models/{name}.glb")
    lib.save_blend(f"tools/blender/out/{name}.blend")


def sleep_pose(body, head, snout, tail, legs, eyes, ears):
    """Curled up asleep, from joint angles only (what the engine will do)."""
    r = math.radians
    body.location.z -= 0.3
    body.rotation_euler = (0, r(6), 0)
    for k in ("fl", "fr"):
        legs[k].rotation_euler = (r(-88), 0, r(10))
    for k in ("bl", "br"):
        legs[k].rotation_euler = (r(-95), 0, r(15 if k == "bl" else -15))
    head.rotation_euler = (r(55), 0, r(40))
    snout.rotation_euler = (r(10), 0, 0)
    tail.rotation_euler = (r(-95), 0, r(-125))
    for e in ears.values():
        e.rotation_euler = (r(25), 0, 0)
    for e in eyes.values():
        e.scale = (1, 1, 0.15)


# ---------------------------------------------------------------- washing lines

SHAPES = {  # outlines seen from the front, top edge at z = 0, hanging down
    "kurta": [(-0.32, 0), (0.32, 0), (0.33, -0.2), (0.19, -0.19), (0.22, -0.62), (0.03, -0.6), (-0.03, -0.63),
              (-0.22, -0.61), (-0.19, -0.19), (-0.33, -0.21)],
    "shirt": [(-0.27, 0), (0.27, 0), (0.28, -0.16), (0.17, -0.15), (0.18, -0.47), (-0.18, -0.47), (-0.17, -0.15),
              (-0.28, -0.17)],
    "vest": [(-0.17, 0), (-0.1, 0), (-0.06, -0.08), (0.06, -0.08), (0.1, 0), (0.17, 0), (0.19, -0.12),
             (0.17, -0.44), (-0.17, -0.45), (-0.19, -0.12)],
    "towel": [(-0.21, 0), (0.21, 0), (0.2, -0.52), (-0.21, -0.5)],
    "gamchha": [(-0.15, 0), (0.15, 0), (0.16, -0.5), (0.05, -0.53), (-0.06, -0.5), (-0.15, -0.52)],
    "salwar": [(-0.2, 0), (0.2, 0), (0.23, -0.58), (0.05, -0.6), (0.0, -0.22), (-0.05, -0.59), (-0.23, -0.57)],
}
THICK = 0.025


def wavy(w, z, n=8, amp=0.03):
    """A hem from x = +w to -w at height z, wavy."""
    return [(w - 2 * w * i / n, z - amp * (0.5 + 0.5 * math.sin(i * 2.1))) for i in range(n + 1)]


def garment(kind, x, zline, slope, mat, tilt=0.0):
    """One piece of washing pegged on the line at (x, 0, zline). Returns its pieces (world space)."""
    top = zline - 0.012
    rot = (tilt, -math.degrees(math.atan(slope)), 0)
    p = []
    if kind == "saree":  # a length folded over the line: front panel, back panel, a border near each hem
        w = 0.36
        front = [(-w, 0), (w, 0)] + wavy(w, -0.5)
        back = [(-w, 0), (w, 0)] + wavy(w, -0.36, amp=0.02)
        p.append(lib.extrude("p", front, THICK, (x, -0.02, top), plane="xz", bevel=0, mat=mat, rot=rot))
        p.append(lib.extrude("p", back, THICK, (x, 0.02, top), plane="xz", bevel=0, mat=mat, rot=rot))
        for y, z in ((-0.036, -0.44), (0.036, -0.3)):
            band = [(-w + 0.005, z), (w - 0.005, z), (w - 0.005, z - 0.05), (-w + 0.005, z - 0.05)]
            p.append(lib.extrude("p", band, 0.012, (x, y, top), plane="xz", bevel=0, mat="cloth_1", rot=rot))
    else:
        p.append(lib.extrude("p", SHAPES[kind], THICK, (x, 0, top), plane="xz", bevel=0, mat=mat, rot=rot))
        trim = {"towel": [(-0.205, -0.08), (-0.205, -0.42)], "gamchha": [(-0.15, -0.12), (-0.15, -0.3)],
                "shirt": [], "kurta": [], "vest": [], "salwar": []}[kind]
        for zz in [t[1] for t in trim]:  # woven stripes
            w = abs(trim[0][0]) - 0.012
            s = [(-w, zz), (w, zz), (w, zz - 0.04), (-w, zz - 0.04)]
            p.append(lib.extrude("p", s, THICK + 0.01, (x, 0, top), plane="xz", bevel=0,
                                 mat="fur_white" if kind == "towel" else "cloth_2", rot=rot))
        if kind == "gamchha":
            for xx in (-0.07, 0.07):
                s = [(xx - 0.018, -0.02), (xx + 0.018, -0.02), (xx + 0.018, -0.48), (xx - 0.018, -0.48)]
                p.append(lib.extrude("p", s, THICK + 0.01, (x, 0, top), plane="xz", bevel=0, mat="cloth_2",
                                     rot=rot))
        if kind in ("shirt", "kurta"):  # collar or placket, and a pocket on the shirt
            p.append(lib.extrude("p", [(-0.09, -0.015), (0.09, -0.015), (0.0, -0.1)], THICK + 0.012, (x, 0, top),
                                 plane="xz", bevel=0, mat="fur_white" if kind == "shirt" else "cloth_4", rot=rot))
            if kind == "shirt":
                p.append(lib.extrude("p", [(0.05, -0.12), (0.14, -0.12), (0.14, -0.22), (0.05, -0.22)],
                                     THICK + 0.012, (x, 0, top), plane="xz", bevel=0, mat="cloth_3", rot=rot))
    half = {"saree": 0.36, "kurta": 0.3, "shirt": 0.25, "vest": 0.13, "towel": 0.19, "gamchha": 0.13,
            "salwar": 0.18}[kind]
    for dx in (-half, half):  # wooden pegs
        p.append(lib.box("p", (0.03, 0.05, 0.075), (x + dx, 0, zline - 0.045), bevel=0, mat="wood_light"))
    return p


def bamboo_pole(x, z0, z1, r=0.045):
    p = [lib.cyl("p", r, z1 - z0, (x, 0, z0), sides=8, bevel=0, mat="wood_light")]
    for k in range(1, 4):
        p.append(lib.cyl("p", r + 0.008, 0.035, (x, 0, z0 + 0.3 + (z1 - z0 - 0.3) * k / 4), sides=8, bevel=0,
                         mat="wood_light"))
    return p


def washing(name, a, b, drop, hung, pole_x, hook_x=None):
    """A line from a to b (x of each end) tied at z_tie, sagging by drop; hung = [(kind, x, mat, tilt)]."""
    lib.reset()
    root = lib.asset(name, kind="prop")
    z_tie = 2.55

    def zline(x):
        t = (x - a) / (b - a)
        return z_tie - drop * 4 * t * (1 - t)

    def slope(x):
        t = (x - a) / (b - a)
        return -drop * 4 * (1 - 2 * t) / (b - a)

    static = []
    for x in pole_x:  # bamboo pole in a concrete-filled tin, sunk, a jute lashing where the line is tied
        static += bamboo_pole(x, -0.3, 2.7)
        static.append(lib.cyl("p", 0.13, 0.3, (x, 0, -0.08), radius_top=0.14, sides=10, bevel=0, mat="tin"))
        static.append(lib.cyl("p", 0.125, 0.02, (x, 0, 0.21), sides=10, bevel=0, mat="concrete"))
        static.append(lib.cyl("p", 0.055, 0.08, (x, 0, z_tie - 0.04), sides=8, bevel=0, mat="jute"))
        lib.collider_box("pole_" + ("l" if x < 0 else "r"), (0.2, 0.2, 3.0), (x, 0, -0.3))
    if hook_x is not None:  # an iron hook screwed into the wall the line starts from
        static.append(lib.box("p", (0.03, 0.12, 0.14), (hook_x - 0.015, 0, z_tie - 0.07), bevel=0, mat="rust"))
        static.append(lib.tube("p", [(hook_x, 0, z_tie - 0.02), (hook_x + 0.06, 0, z_tie - 0.02),
                                     (hook_x + 0.07, 0, z_tie + 0.04)], 0.012, sides=4, mat="rust"))
    pts = [(x, 0, zline(x)) for x in [a + (b - a) * i / 12 for i in range(13)]]
    static.append(lib.tube("p", pts, 0.012, sides=4, mat="jute"))
    lib.join(static, "line")

    pieces = []
    for kind, x, m, tilt in hung:
        pieces += garment(kind, x, zline(x), slope(x), m, tilt)
    mid = (a + b) / 2
    clothes = part("clothes", pieces, (mid, 0, zline(mid)))
    bpy.context.view_layer.update()
    low = min((clothes.matrix_world @ v.co).z for v in clothes.data.vertices)
    print(f"[gali] {name}: lowest hem {low:.2f}")
    if low < 1.75:
        raise ValueError(f"{name}: lowest hem {low:.2f} < 1.75")
    done(name, root, 2500, views=("iso", "front", "side"))


def build_clothesline():
    washing("clothesline", -1.6, 1.6, 0.1, [
        ("towel", -1.27, "cloth_4", 3), ("kurta", -0.68, "cloth_1", -2), ("saree", 0.05, "cloth_2", 0),
        ("shirt", 0.7, "cloth_3", 4), ("vest", 1.1, "fur_white", -3), ("gamchha", 1.4, "cloth_1", 2),
    ], (-1.6, 1.6))


def build_clothesline_b():
    washing("clothesline_b", -1.1, 1.1, 0.08, [
        ("shirt", -0.62, "cloth_3", 3), ("towel", -0.05, "cloth_4", -2), ("salwar", 0.55, "cloth_2", 2),
    ], (1.1,), hook_x=-1.1)


# ---------------------------------------------------------------- lane paving

PX0, PX1, PY = -1.3, 1.3, 1.5   # patch extent (x across the lane, y along it)
DX = 0.95                        # the open drain runs along +X from here to PX1


def paving(name, seed, cover=None, hump=None, puddle=None, bricks=()):
    """Mismatched flagstones and brick patches at 0.02..0.07, an open drain along +X with a slab across it.
    cover = (x, y) raised iron drain cover; hump = y of a concrete speed hump across; puddle = (x, y)."""
    lib.reset()
    root = lib.asset(name, kind="prop")
    rng = random.Random(seed)
    old_seg, lib.BEVEL_SEGMENTS = lib.BEVEL_SEGMENTS, 1  # chamfered stones: a third of the triangles
    p = []
    # skirt: the bed the stones lie in, 0.3 down so the patch never floats on the curve; the drain floor is lower
    p.append(lib.box("p", (DX - PX0, 2 * PY, 0.3), ((PX0 + DX) / 2, 0, -0.3), bevel=0, mat="pavement"))
    p.append(lib.box("p", (PX1 - DX, 2 * PY, 0.24), ((DX + PX1) / 2, 0, -0.3), bevel=0, mat="asphalt"))

    def free(x, y, r):
        if cover and math.hypot(x - cover[0], y - cover[1]) < 0.3 + r:
            return False
        return hump is None or abs(y - hump) >= 0.3 + r * 0.6

    def brick_cell(x0, x1, y0, y1):
        """Old bricks laid in courses where a stone was lifted and never put back."""
        z = rng.choice((0.03, 0.045))
        n, yy = 0, y0 + 0.015
        while yy < y1 - 0.06:
            xx = x0 + 0.015 + (0.1 if n % 2 else 0.0)
            if n % 2:
                p.append(lib.box("p", (0.08, 0.08, z + 0.05), (x0 + 0.055, yy + 0.05, -0.05), bevel=0, mat="brick"))
            while xx < x1 - 0.06:
                w = min(0.2, x1 - 0.015 - xx)
                p.append(lib.box("p", (w - 0.02, 0.08, z + 0.05 + rng.uniform(-0.008, 0.008)),
                                 (xx + w / 2, yy + 0.05, -0.05), bevel=0, mat="brick"))
                xx += 0.2
            yy += 0.1
            n += 1

    def low(x, y):
        return puddle and math.hypot(x - puddle[0], y - puddle[1]) < 0.45

    # flagstones in rows along the lane
    y = -PY
    while y < PY - 0.01:
        d = min(rng.uniform(0.42, 0.62), PY - y)
        if PY - (y + d) < 0.3:
            d = PY - y
        x = PX0
        while x < DX - 0.01:
            w = min(rng.uniform(0.38, 0.7), DX - x)
            if DX - (x + w) < 0.25:
                w = DX - x
            cx, cy = x + w / 2, y + d / 2
            if any(bx0 < cx < bx1 and by0 < cy < by1 for bx0, bx1, by0, by1 in bricks):
                brick_cell(x, x + w, y, y + d)
            elif free(cx, cy, 0.05):
                top = 0.02 if low(cx, cy) else rng.choice((0.03, 0.04, 0.05, 0.06, 0.07))
                m = rng.choice(("flag_stone", "flag_stone", "concrete", "pavement"))
                p.append(lib.box("p", (w - 0.035, d - 0.035, top + 0.06), (cx, cy, -0.06), bevel=0.015,
                                 rot=(0, 0, rng.uniform(-2.5, 2.5)), mat=m))
            x += w
        y += d
    # the drain: a concrete kerb on the lane side, a brick lip at the wall side, dark water in the channel
    p.append(lib.box("p", (0.08, 2 * PY, 0.11), (DX + 0.04, 0, -0.06), bevel=0.012, mat="concrete"))
    p.append(lib.box("p", (0.06, 2 * PY, 0.1), (PX1 - 0.03, 0, -0.06), bevel=0, mat="brick"))
    p.append(lib.box("p", (PX1 - DX - 0.14, 2 * PY, 0.01), ((DX + PX1) / 2 + 0.01, 0, -0.07), bevel=0,
                     mat="puddle"))
    sy = 0.35 * (1 if seed % 2 else -1)
    p.append(lib.box("p", (PX1 - DX - 0.01, 0.42, 0.05), ((DX + PX1) / 2, sy, 0.02), bevel=0.015,
                     mat="concrete"))
    lib.collider_box("slab", (PX1 - DX, 0.42, 0.07), ((DX + PX1) / 2, sy, 0.0))
    lib.collider_box("drain", (PX1 - DX, 2 * PY, 0.06), ((DX + PX1) / 2, 0, -0.1))
    if cover:  # raised iron drain cover in a concrete collar
        cx, cy = cover
        p.append(lib.cyl("p", 0.42, 0.11, (cx, cy, -0.06), sides=14, bevel=0.015, mat="concrete"))
        p.append(lib.cyl("p", 0.28, 0.04, (cx, cy, 0.04), sides=14, bevel=0.01, mat="rust"))
        for a in (0, 60, 120):
            p.append(lib.box("p", (0.5, 0.035, 0.02), (cx, cy, 0.075), rot=(0, 0, a), bevel=0, mat="plastic_black"))
        p.append(lib.cyl("p", 0.07, 0.022, (cx, cy, 0.075), sides=8, bevel=0, mat="plastic_black"))
        lib.collider_box("cover", (0.6, 0.6, 0.18), (cx, cy, -0.1))
    if hump is not None:  # poured concrete hump across the lane, stopping at the drain kerb
        prof = [(-0.32, -0.05), (0.32, -0.05), (0.32, 0.02), (0.22, 0.05), (0.11, 0.075), (0.0, 0.082),
                (-0.11, 0.075), (-0.22, 0.05), (-0.32, 0.02)]
        h = lib.extrude("p", prof, DX - PX0 - 0.02, ((PX0 + DX) / 2, hump, 0), plane="xz", bevel=0, mat="concrete")
        h.data.transform(Matrix.Rotation(math.pi / 2, 4, "Z"))  # profile along the lane, length across it
        p.append(h)
        lib.collider_box("hump", (DX - PX0, 0.5, 0.18), ((PX0 + DX) / 2, hump, -0.1))
    if puddle:  # a flat dark glossy pool lying over the low stones, a pale glint on it
        px, py = puddle
        out = [(px + 0.42 * math.cos(a) * (1 + 0.18 * math.sin(3 * a + 1)),
                py + 0.32 * math.sin(a) * (1 + 0.15 * math.cos(2 * a))) for a in
               [i * math.tau / 14 for i in range(14)]]
        p.append(lib.extrude("p", out, 0.015, (0, 0, 0.025), bevel=0, mat="puddle"))
        p.append(lib.extrude("p", [(px - 0.2, py + 0.05), (px + 0.05, py + 0.12), (px + 0.08, py + 0.09),
                                   (px - 0.17, py + 0.02)], 0.004, (0, 0, 0.04), bevel=0, mat="glass"))
    lib.BEVEL_SEGMENTS = old_seg
    lib.join(p, "paving")
    # walkable colliders: two halves of the lane, tops at 0.05 and 0.045 (the cat's walk bobs over the seams)
    lib.collider_box("pave_a", (DX - PX0, PY, 0.15), ((PX0 + DX) / 2, -PY / 2, -0.1))
    lib.collider_box("pave_b", (DX - PX0, PY, 0.145), ((PX0 + DX) / 2, PY / 2, -0.1))
    done(name, root, 2500, views=("iso", "top", "side"))


def build_gali_patch():
    paving("gali_patch", 3, cover=(-0.35, 0.75), bricks=((-1.3, -0.5, -1.5, -0.8), (0.1, 0.6, 0.0, 0.6)))


def build_gali_patch_b():
    paving("gali_patch_b", 4, hump=-0.55, puddle=(-0.45, 0.75), bricks=((0.2, 0.95, 0.5, 1.2), (-1.3, -0.8, -1.5, -1.0)))


# ---------------------------------------------------------------- lamp

def build_gali_lamp():
    name = "gali_lamp"
    lib.reset()
    root = lib.asset(name, kind="prop")
    lean = (5.0, -3.0, 0)  # degrees: the top leans out over the lane (-Y) and a little to -X
    pv = lib.empty("lean_pivot", (0, 0, 0), rot=lean)
    w = 0.013  # wire radius
    p = [
        lib.cyl("p", 0.065, 3.6, (0, 0, -0.6), radius_top=0.045, sides=10, bevel=0, mat="slate", parent=pv),
        lib.cyl("p", 0.075, 0.25, (0, 0, 0.55), sides=10, bevel=0, mat="rust", parent=pv),  # a rusted band
        lib.cyl("p", 0.06, 0.06, (0, 0, 3.0), sides=10, bevel=0.015, mat="slate", parent=pv),  # cap
        lib.tube("p", [(0, 0, 2.86), (0, -0.25, 2.95), (0, -0.5, 2.94), (0, -0.62, 2.86)], 0.025, sides=6,
                 smooth=True, mat="slate", parent=pv),
        lib.cone("p", 0.22, 0.13, (0, -0.62, 2.7), sides=10, bevel=0, mat="tin", parent=pv),  # tin shade
        lib.cyl("p", 0.03, 0.08, (0, -0.62, 2.63), sides=8, bevel=0, mat="plastic_black", parent=pv),
        # junction box with a dangling loop, and a tangle of wires round the top
        lib.box("p", (0.16, 0.1, 0.22), (0, 0.11, 2.1), bevel=0.015, mat="tin", parent=pv),
        lib.tube("p", [(0.04, 0.16, 2.1), (0.12, 0.2, 1.75), (0.02, 0.18, 1.6), (-0.05, 0.16, 1.8),
                       (-0.03, 0.16, 2.1)], w, sides=4, smooth=True, mat="plastic_black", parent=pv),
        lib.tube("p", [(0.065 * math.cos(a), 0.065 * math.sin(a), 2.25 + 0.6 * a / (4 * math.tau))
                       for a in [i * math.tau / 8 for i in range(33)]], w, sides=4, mat="plastic_black",
                 parent=pv),
    ]
    for (dx, dy, low) in ((0.7, 0.1, 2.45), (-0.6, 0.25, 2.55), (0.25, 0.6, 2.35), (-0.3, -0.45, 2.6)):
        p.append(lib.tube("p", [(0.03, 0.0, 2.93), (dx * 0.6, dy * 0.6, low), (dx, dy, low + 0.05),
                                (dx * 0.5, dy * 0.5, low + 0.18), (0.0, 0.04, 2.8)], w, sides=4, smooth=True,
                          mat="plastic_black", parent=pv))
    p.append(lib.tube("p", [(0.0, 0.07, 2.12), (0.0, 0.06, 2.9)], w, sides=4, mat="plastic_black", parent=pv))
    bulb = lib.blob("glow_bulb", (0.13, 0.13, 0.17), (0, -0.62, 2.49), mat=lib.emit("bulb_warm", 3.0),
                    segments=10, rings=6, parent=pv)
    pole = lib.join(p, "lamp_pole")
    lib.set_parent([pole, bulb], root)
    bpy.data.objects.remove(pv)
    bpy.context.view_layer.update()
    # the concrete collar it was set in stays upright
    lib.cyl("collar", 0.16, 0.22, (0, 0, -0.12), radius_top=0.13, sides=10, bevel=0.015, mat="concrete")
    lib.join([o for o in statics(root) if o.name in ("lamp_pole", "collar")], "lamp")
    tip = Matrix.Rotation(math.radians(lean[1]), 4, "Y") @ Matrix.Rotation(math.radians(lean[0]), 4, "X")
    at = tip @ Vector((0, -0.62, 2.5))
    lib.light("bulb", tuple(at), "#ffd9a0", radius=3.5, intensity=1.0, flicker=1)
    lib.point("lamp", (0, -0.22, 0.8), "lamp", "Light", 1.4)
    base = tip @ Vector((0, 0, -0.6))
    lib.collider_box("pole", (0.16, 0.16, 3.6), tuple(base), rot=lean)
    done(name, root, 2500, views=("iso", "front", "side"), focus=((0, -0.4, 2.55), 0.6))


# ---------------------------------------------------------------- charpai

def build_charpai():
    name = "charpai"
    lib.reset()
    root = lib.asset(name, kind="prop")
    L, D, H = 1.9, 0.9, 0.45
    p = []
    for x in (-0.89, 0.89):
        for y in (-0.39, 0.39):
            p.append(lib.cyl("p", 0.05, 0.5, (x, y, -0.05), radius_top=0.045, sides=8, bevel=0, mat="wood_dark"))
            p.append(lib.blob("p", (0.12, 0.12, 0.13), (x, y, 0.1), mat="cloth_red", segments=8, rings=5))
            p.append(lib.cyl("p", 0.062, 0.03, (x, y, 0.23), sides=8, bevel=0, mat="auto_yellow"))
            p.append(lib.blob("p", (0.08, 0.08, 0.07), (x, y, 0.45), mat="wood_dark", segments=8, rings=4))
    for y in (-0.405, 0.405):
        p.append(lib.box("p", (L - 0.06, 0.08, 0.08), (0, y, 0.34), bevel=0.02, mat="wood_light"))
    for x in (-0.905, 0.905):
        p.append(lib.box("p", (0.08, D - 0.06, 0.08), (x, 0, 0.34), bevel=0.02, mat="wood_light"))
    # the rope bed: a sagging mat, diagonal ropes over it, a pillow at +X and a rolled quilt at the foot
    x0, x1, y0, y1 = -0.87, 0.87, -0.37, 0.37

    def bed(x, y, lift=0.0):
        return 0.415 - 0.045 * math.cos(math.pi * x / 1.74) * math.cos(math.pi * y / 0.74) + lift

    from_sheet = bmesh.new()
    nx, ny = 8, 4
    vs = [[from_sheet.verts.new((x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny,
                                 bed(x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny))) for i in range(nx + 1)]
          for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            from_sheet.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
    geom = bmesh.ops.extrude_face_region(from_sheet, geom=list(from_sheet.faces))["geom"]
    bmesh.ops.translate(from_sheet, vec=(0, 0, -0.025),
                        verts=[g for g in geom if isinstance(g, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(from_sheet, faces=from_sheet.faces)
    p.append(lib._mesh("p", from_sheet, (0, 0, 0), (0, 0, 0), None, 0, "jute", None, {}, hard_angle=180))
    step = 0.16
    for sgn in (1, -1):
        c = -1.3
        while c < 1.3:  # diagonal x - sgn*y = c, clipped to the bed
            ya, yb = y0, y1
            xa, xb = c + sgn * ya, c + sgn * yb
            pts = []
            for t in (0, 0.5, 1):
                x = xa + (xb - xa) * t
                y = ya + (yb - ya) * t
                if x0 <= x <= x1:
                    pts.append((x, y, bed(x, y, 0.012)))
            if len(pts) >= 2:
                p.append(lib.tube("p", pts, 0.012, sides=4, mat="cream"))
            c += step
    p.append(lib.blob("p", (0.32, 0.56, 0.15), (0.68, 0, 0.38), mat="cloth_3", segments=10, rings=5))
    p.append(lib.cyl("p", 0.09, 0.78, (-0.66, 0, 0.47), rot=(90, 0, 0), sides=10, bevel=0.03, anchor="center",
                     mat="cloth_2"))
    p.append(lib.cyl("p", 0.093, 0.06, (-0.66, 0.2, 0.47), rot=(90, 0, 0), sides=10, bevel=0, anchor="center",
                     mat="cloth_1"))
    lib.join(p, "charpai_body")
    lib.collider_box("bed", (L, D, H))
    lib.point("perch", (0.15, -0.6, 0.5), "perch", "Sit", 1.2)
    lib.empty("spawn_perch", (0.15, -0.12, 0.42))
    lib.empty("spawn_sleep", (0, 0, 0.42), rot=(0, 0, 90))  # forward runs from the feet to the pillow (+X)
    done(name, root, 2500, views=("iso", "front", "top"))


# ---------------------------------------------------------------- shut for the night

def smooth(e0, e1, v):
    t = min(1.0, max(0.0, (v - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def rope(h, a, b, hem_a, hem_b, out=0.07, n=8, dx0=0.0):
    """A rope over a tarp, parcel-style: up one side from the hem at a, across the top along h, down to b."""
    (ax, ay), (bx, by) = a, b
    ln = math.hypot(bx - ax, by - ay)
    ux, uy = (bx - ax) / ln, (by - ay) / ln
    pts = [(ax - ux * out * 0.6 + dx0, ay - uy * out * 0.6, hem_a + 0.03),
           (ax - ux * out + dx0, ay - uy * out, (hem_a + h(ax, ay)) / 2)]
    for i in range(n + 1):
        x, y = ax + (bx - ax) * i / n, ay + (by - ay) * i / n
        pts.append((x + dx0, y, h(x, y) + 0.025))
    pts += [(bx + ux * out + dx0, by + uy * out, (hem_b + h(bx, by)) / 2),
            (bx + ux * out * 0.6 + dx0, by + uy * out * 0.6, hem_b + 0.03)]
    return lib.tube("p", pts, 0.017, sides=4, mat="jute")


def tyre_on_top(x, y, z, r=0.26):
    """An old scooter tyre laid on the tarp to hold it down."""
    ring = [(x + r * math.cos(a), y + r * math.sin(a), z) for a in [i * math.tau / 14 for i in range(15)]]
    return lib.tube("p", ring, 0.055, sides=4, mat="plastic_black")


def build_stall_covered():
    name = "stall_covered"
    lib.reset()
    root = lib.asset(name, kind="prop")
    W, D = 1.4, 1.1
    POLES = [(-1.25, -0.95), (-1.25, 0.95), (0.62, -0.95), (0.62, 0.95)]

    def h(x, y):
        hi = 1.8 - 0.07 * math.sin(math.pi * (x + 1.25) / 1.87) * math.cos(math.pi * y / 2.0) \
            + 0.04 * math.sin(4.0 * x + 1.0) * math.sin(3.0 * y + 0.5)
        lo = 0.98 + 0.06 * math.sin(7 * y) * math.cos(5 * x)
        z = hi + (lo - hi) * smooth(0.55, 0.95, x)
        for px, py in POLES:  # the pole tops tent the cloth
            z += 0.08 * math.exp(-((x - px) ** 2 + (y - py) ** 2) / 0.02) * (1 - smooth(0.55, 0.95, x))
        return z

    def hem(th, ex, ey):
        return (0.38 + 0.04 * math.sin(9 * th)) * (1 - smooth(0.6, 0.85, ex)) - 0.12 * smooth(0.6, 0.85, ex)

    def fold(th, t):
        return (0.03 + 0.02 * math.sin(13 * th)) * math.sin(t * math.pi)

    p = [grid_shell("p", rrect(W, D, 0.22), h, hem, 7, 3, "paint_cloth", fold, nt=32)]
    for x, y in POLES:  # the bamboo frame shows below the hem
        p.append(lib.cyl("p", 0.045, 1.75, (x, y, -0.5), sides=8, bevel=0,  # hidden under the cloth above the hem
                            mat="wood_light"))
        p.append(lib.cyl("p", 0.053, 0.035, (x, y, 0.2), sides=8, bevel=0, mat="wood_light"))
    # under the low end: sacks; under the front: a crate corner poking out
    for (x, y, s) in ((1.05, -0.6, 0.5), (1.05, 0.05, 0.55), (1.08, 0.65, 0.5)):
        p.append(lib.blob("p", (0.5, s, 0.4), (x, y, -0.16), mat="jute", segments=8, rings=5))
    p.append(lib.box("p", (0.5, 0.36, 0.32), (-0.55, -1.0, 0.0), bevel=0.015, rot=(0, 0, 6), mat="wood_light"))
    p.append(lib.box("p", (0.46, 0.33, 0.05), (-0.55, -1.0, 0.29), bevel=0, rot=(0, 0, 6), mat="wood_dark"))
    # ropes round it like a parcel, a tyre and a brick on top to hold the cloth down
    for y in (-0.5, 0.45):
        p.append(rope(h, (-W * 0.99, y), (W * 0.99, y), 0.4, -0.06))
    for x in (-0.6, 0.1, 1.05):
        hb = -0.06 if x > 0.8 else 0.4
        p.append(rope(h, (x, -D * 0.98), (x, D * 0.98), hb, hb))
    p.append(tyre_on_top(-0.35, 0.1, h(-0.35, 0.1) + 0.04))
    p.append(lib.box("p", (0.22, 0.11, 0.08), (0.25, -0.35, h(0.25, -0.35) - 0.01), rot=(0, 0, 25), bevel=0,
                     mat="brick"))
    lib.join(p, "stall")
    lib.collider_box("body", (2.07, 2.2, 1.8), (-0.335, 0, 0))
    lib.collider_box("step", (0.73, 2.1, 1.0), (1.035, 0, 0))
    done(name, root, 2500, views=("iso", "iso_l", "front", "side"))


def build_thela_covered():
    name = "thela_covered"
    lib.reset()
    root = lib.asset(name, kind="prop")
    BED, CX = 0.72, 0.22   # bed top, middle of the bed along x
    p = [lib.box("p", (1.6, 1.0, 0.07), (CX, 0, BED - 0.07), bevel=0.02, mat="wood_light")]
    for y in (-0.36, 0.36):
        p.append(lib.box("p", (1.7, 0.09, 0.1), (CX + 0.05, y, BED - 0.17), bevel=0, mat="wood_dark"))
        p.append(lib.tube("p", [(CX - 0.8, y, BED - 0.12), (-1.0, y, BED - 0.02)], 0.03, sides=6, mat="wood_dark"))
        p.append(lib.box("p", (0.07, 0.07, BED - 0.17 + 0.3), (CX - 0.72, y, -0.3), bevel=0, mat="wood_dark"))
    p.append(lib.cyl("p", 0.032, 0.8, (-1.0, 0, BED - 0.02), rot=(90, 0, 0), sides=8, anchor="center", bevel=0,
                     mat="wood_dark"))
    for x in (-0.25, 0.72):
        p.append(lib.cyl("p", 0.025, 1.06, (x, 0, 0.25), rot=(90, 0, 0), sides=6, bevel=0, anchor="center",
                         mat="steel"))
        for y in (-0.5, 0.5):
            ring = [(x + 0.25 * math.cos(a), y, 0.25 + 0.25 * math.sin(a)) for a in
                    [i * math.tau / 14 for i in range(15)]]
            p.append(lib.tube("p", ring, 0.045, sides=4, mat="plastic_black"))
            for a in (0.4, 0.4 + math.pi / 2):
                c, s_ = 0.21 * math.cos(a), 0.21 * math.sin(a)
                p.append(lib.tube("p", [(x - c, y, 0.25 - s_), (x + c, y, 0.25 + s_)], 0.014, sides=4, mat="steel"))
            p.append(lib.cyl("p", 0.06, 0.12, (x, y, 0.25), rot=(90, 0, 0), sides=8, bevel=0, anchor="center",
                             mat="steel"))

    def h(x, y):
        x -= CX
        return 1.22 - 0.08 * (abs(x) / 0.8) ** 2 + 0.05 * math.sin(5 * x + 0.7) * math.cos(4 * y) \
            - 0.04 * (abs(y) / 0.5) ** 2

    def hl(x, y):
        return h(x + CX, y)

    def hem(th, ex, ey):
        return BED - 0.06 + 0.03 * math.sin(11 * th)

    def fold(th, t):
        return (0.04 + 0.025 * math.sin(9 * th)) * math.sin(t * math.pi)

    tarp = grid_shell("p", rrect(0.84, 0.53, 0.25), hl, hem, 5, 3, "paint_cloth", fold, nt=28)
    tarp.location.x = CX
    p.append(tarp)
    for x in (CX - 0.45, CX + 0.4):
        p.append(rope(h, (x, -0.52), (x, 0.52), BED - 0.06, BED - 0.06, out=0.06))
    p.append(rope(h, (CX - 0.83, 0.0), (CX + 0.83, 0.0), BED - 0.06, BED - 0.06, out=0.06))
    # a folded steel weighing scale and a lantern hung on the handle bar
    p.append(lib.tube("p", [(-0.95, -0.25, BED - 0.02), (-0.95, -0.25, BED - 0.2)], 0.008 + 0.004, sides=4,
                      mat="jute"))
    p.append(lib.cyl("p", 0.08, 0.035, (-0.95, -0.25, BED - 0.25), sides=10, bevel=0, mat="steel"))
    lib.join(p, "thela")
    lib.collider_box("load", (1.55, 0.95, 1.2), (CX, 0, 0))
    lib.collider_box("handles", (0.42, 0.85, 0.12), (-0.8, 0, BED - 0.12))
    done(name, root, 2500, views=("iso", "iso_l", "front", "side"))


# ---------------------------------------------------------------- main

BUILDERS = {
    "dog": build_dog,
    "clothesline": build_clothesline,
    "clothesline_b": build_clothesline_b,
    "gali_patch": build_gali_patch,
    "gali_patch_b": build_gali_patch_b,
    "gali_lamp": build_gali_lamp,
    "charpai": build_charpai,
    "stall_covered": build_stall_covered,
    "thela_covered": build_thela_covered,
}


def main():
    args = lib.argv()
    keys = [a for a in args if a in BUILDERS] or ([] if args else list(BUILDERS))
    for k in keys:
        BUILDERS[k]()
    if (not args or "lane" in args) and "lane" in BUILDERS_EXTRA:
        BUILDERS_EXTRA["lane"]()


def lane():
    """The acceptance mock-up: two grey walls 3 m apart, the two patches end to end, washing overhead, the lamp,
    the charpai, the dog asleep and a parked cycle."""
    lib.reset()
    placed = [("dog", (0.25, -2.3), 200), ("gali_patch", (0, -1.5), 0), ("gali_patch_b", (0, 1.5), 0),
              ("clothesline", (0, 0.4), 0), ("gali_lamp", (-1.2, 2.3), 90), ("charpai", (-0.8, -1.7), 90),
              ("cycle", (0.45, -0.3), 160)]
    for name, (x, y), rz in placed:
        with bpy.data.libraries.load(lib._path(f"tools/blender/out/{name}.blend")) as (src, dst):
            dst.objects = list(src.objects)
        for o in dst.objects:
            bpy.context.scene.collection.objects.link(o)
            if o.parent is None:
                o.location = (x, y, 0)
                o.rotation_euler = (0, 0, math.radians(rz))
    ob = bpy.data.objects
    legs = {k: ob["leg_" + k] for k in ("fl", "fr", "bl", "br")}
    sleep_pose(ob["body"], ob["head"], ob["snout"], ob["tail"], legs, {k: ob["eye_" + k] for k in "lr"},
               {k: ob["ear_" + k] for k in "lr"})
    for x in (-1.6, 1.6):
        lib.box("wall", (0.2, 6.0, 3.2), (x, 0, -0.3), bevel=0, mat="concrete")
    lib.VIEWS["lane"] = (0.3, -1.0, 0.45)
    lib.render_preview(PREV + "gali_lane", views=("iso", "lane", "top"), size=(1200, 900))


BUILDERS_EXTRA = {"lane": lane}

lib.run(main)
