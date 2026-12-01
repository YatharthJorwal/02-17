"""The player's cat: a puppet of rigid clay parts the engine rotates (docs/CONTRACT.md 4.3).

Ginger with cream chest, muzzle, paws and tail tip, darker ginger stripes, heavy half-closed lids.
Each named part's origin is its joint; every part has rotation 0 and scale 1 at rest.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_cat.py
Writes public/models/cat.glb, tools/blender/out/cat.blend, tools/blender/out/previews/cat*_*.png.
"""
import math
import os
import sys

from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402

NAME = "cat"
lib.PALETTE.update({"fur_stripe": "#b5622a", "cat_eye": "#c9d63a"})

# joints in world space (Blender, front = -Y)
BODY = (0, 0.025, 0.158)
HEAD_SHIFT = (0, 0.012, -0.022)  # head block below is laid out in its own numbers, then moved as a whole
NECK = (0, -0.09, 0.225)
EARS = {"l": (-0.062, -0.145, 0.305), "r": (0.062, -0.145, 0.305)}
EYES = {"l": (-0.044, -0.226, 0.262), "r": (0.044, -0.226, 0.262)}
NOSE = (0, -0.252, 0.236)
WHISK = (0, -0.235, 0.218)
LEGS = {"fl": (-0.05, -0.06, 0.13), "fr": (0.05, -0.06, 0.13),
        "bl": (-0.055, 0.09, 0.14), "br": (0.055, 0.09, 0.14)}
TAIL_BASE = (0, 0.13, 0.185)
TAIL_SEG = 0.068
TAIL_ANGLES = (100, 68, 40, 12)  # degrees from straight up, leaning back (+Y)
TAIL_R = (0.03, 0.027, 0.024, 0.022)


def seg(name, a, b, r, mat):
    """Clay sausage from a to b (radius r), ends rounded past both points so neighbours overlap like beads."""
    a, b = Vector(a), Vector(b)
    d = b - a
    th = -math.degrees(math.atan2(d.y, d.z))  # rotate +Z onto d (d lies in the YZ plane)
    return lib.blob(name, (2 * r, 2 * r, d.length + 2 * r), tuple((a + b) / 2), mat=mat, rot=(th, 0, 0),
                    anchor="center", segments=10, rings=8)


BODY_SIZE = (0.172, 0.26, 0.155)


def band(y, w):
    """A tabby stripe: a thin slice of the body ellipsoid at y, a little proud of it and lifted so it
    shows on the back and flanks and sinks under the belly."""
    f = math.sqrt(max(0.0, 1 - ((y - BODY[1]) / (BODY_SIZE[1] / 2)) ** 2))
    # poles turned along Y so the ring edge is the smooth equator, not two spiky poles
    return lib.blob("p", (BODY_SIZE[0] * f * 1.05, BODY_SIZE[2] * f * 1.04, w), (BODY[0], y, BODY[2] + 0.008),
                    mat="fur_stripe", rot=(90, 0, 0), anchor="center", segments=16, rings=6)


def part(name, pieces, pivot):
    """Join pieces into one node named `name` whose origin sits at `pivot` (world)."""
    obj = lib.join(pieces, name)
    obj.data.transform(Matrix.Translation(-Vector(pivot)))
    obj.location = pivot
    return obj


def main():
    lib.reset()
    root = lib.asset(NAME, kind="prop")
    root.name = "cat_root"
    B = lib.blob

    # ---- body: round loaf, cream chest bib, three back stripes
    body = part("body", [
        B("p", BODY_SIZE, BODY, mat="fur_ginger", anchor="center", segments=16, rings=10),
        B("p", (0.12, 0.08, 0.125), (0, -0.075, 0.145), mat="fur_cream", anchor="center"),
        B("p", (0.1, 0.15, 0.05), (0, 0.01, 0.085), mat="fur_cream", anchor="center"),
        *[band(y, 0.032) for y in (-0.005, 0.045, 0.095)],
    ], BODY)

    # ---- head: wide skull, fluffy cheeks, cream muzzle and chin, heavy lids, forehead stripes
    head = part("head", [
        B("p", (0.19, 0.155, 0.15), (0, -0.16, 0.255), mat="fur_ginger", anchor="center", segments=16, rings=10),
        *[B("p", (0.085, 0.09, 0.075), (s * 0.058, -0.18, 0.218), mat="fur_ginger", anchor="center")
          for s in (-1, 1)],
        *[B("p", (0.052, 0.045, 0.042), (s * 0.02, -0.232, 0.214), mat="fur_cream", anchor="center")
          for s in (-1, 1)],
        B("p", (0.04, 0.03, 0.03), (0, -0.222, 0.192), mat="fur_cream", anchor="center"),
        # half-closed lids: the judgemental look
        *[B("p", (0.066, 0.02, 0.04), (s * 0.044, -0.229, 0.284), mat="fur_ginger", rot=(0, s * 6, 0),
            anchor="center") for s in (-1, 1)],
        *[B("p", (0.014, 0.03, 0.045), (x, -0.205, 0.315), mat="fur_stripe", rot=(-50, 0, x * 300),
            anchor="center", segments=8, rings=6) for x in (-0.025, 0, 0.025)],
        B("p", (0.085, 0.09, 0.085), (0, -0.105, 0.24), mat="fur_ginger", anchor="center"),  # neck plug
    ], NECK)

    ears = {}
    for k, (x, y, z) in EARS.items():
        s = -1 if k == "l" else 1
        outer = lib.extrude("p", [(-0.032, 0), (0.032, 0), (0.004, 0.068)], 0.028, (x, y, z - 0.012),
                            plane="xz", rot=(-10, s * 18, 0), bevel=0.009, mat="fur_ginger")
        inner = lib.extrude("p", [(-0.019, 0.004), (0.019, 0.004), (0.003, 0.048)], 0.01,
                            (x, y - 0.013, z - 0.006), plane="xz", rot=(-10, s * 18, 0), bevel=0.003,
                            mat="wall_pink")
        ears[k] = part(f"ear_{k}", [outer, inner], (x, y, z))

    eyes = {}
    for k, c in EYES.items():
        ball = B("p", (0.046, 0.022, 0.044), c, mat="cat_eye", anchor="center")
        pupil = B("p", (0.012, 0.012, 0.036), (c[0], c[1] - 0.007, c[2]), mat="plastic_black", anchor="center",
                  segments=8, rings=6)
        eyes[k] = part(f"eye_{k}", [ball, pupil], c)

    nose = part("nose", [lib.extrude("p", [(-0.016, 0.008), (0.016, 0.008), (0, -0.01)], 0.016,
                                     NOSE, plane="xz", bevel=0.006, mat="wall_pink")], NOSE)

    whisk = []
    for s in (-1, 1):
        for i, dz in enumerate((0.012, 0.0, -0.012)):
            x0 = s * 0.035
            whisk.append(lib.tube("p", [(x0, -0.232, 0.218 + dz * 0.5),
                                        (x0 + s * 0.04, -0.226, 0.22 + dz * 1.3),
                                        (x0 + s * 0.075, -0.212, 0.215 + dz * 2.2)],
                                  0.0045, sides=4, smooth=True, mat="fur_white"))
    whiskers = part("whiskers", whisk, WHISK)

    # ---- legs: a ball joint buried in the body, a stubby column, a cream paw; back legs get haunches
    legs = {}
    for k, (x, y, z) in LEGS.items():
        back = k[0] == "b"
        pcs = [B("p", (0.076, 0.078, 0.078), (x, y, z), mat="fur_ginger", anchor="center"),
               lib.cyl("p", 0.033, z - 0.02, (x, y, 0.02), radius_top=0.036, sides=10, bevel=0.008,
                       mat="fur_ginger"),
               B("p", (0.06, 0.072, 0.04), (x, y - 0.012, 0), mat="fur_cream", segments=10, rings=6)]
        if back:
            pcs.append(B("p", (0.07, 0.11, 0.11), (x * 1.08, y + 0.01, z - 0.035), mat="fur_ginger",
                         anchor="center"))
        legs[k] = part(f"leg_{k}", pcs, (x, y, z))

    # ---- tail: four overlapping beads, a stripe ring on the middle two, cream tip
    tail, a = [], Vector(TAIL_BASE)
    for i, (ang, r) in enumerate(zip(TAIL_ANGLES, TAIL_R)):
        t = math.radians(ang)
        b = a + Vector((0, math.sin(t), math.cos(t))) * TAIL_SEG
        pcs = [seg("p", a, b, r, "fur_ginger")]
        if i in (1, 2):
            mid = (a + b) / 2
            pcs.append(seg("p", mid - (b - a) * 0.12, mid + (b - a) * 0.12, r + 0.003, "fur_stripe"))
        if i == 3:
            pcs.append(seg("p", a + (b - a) * 0.55, b, r + 0.002, "fur_cream"))
        tail.append(part(f"tail_{i + 1}", pcs, tuple(a)))
        a = b

    for o in [head, *ears.values(), *eyes.values(), nose, whiskers]:
        o.location += Vector(HEAD_SHIFT)

    # ---- hierarchy: obj.location is local to the parent (all rotations are 0, so a plain subtraction)
    def hang(child, parent):
        w = child.location.copy() if child.parent is root else child.matrix_world.translation.copy()
        pw = Vector((0, 0, 0)) if parent is root else Vector(parent["_w"])
        child["_w"] = tuple(w)
        child.parent = parent
        child.location = w - pw

    body["_w"] = tuple(body.location)
    for o in [head, *legs.values(), tail[0]]:
        hang(o, body)
    for o in [*ears.values(), *eyes.values(), nose, whiskers]:
        hang(o, head)
    for prev, nxt in zip(tail, tail[1:]):
        hang(nxt, prev)
    for o in root.children_recursive:
        if "_w" in o:
            del o["_w"]

    prefix = f"tools/blender/out/previews/{NAME}"
    lib.render_preview(prefix + "_face", views=("front", "iso"), focus=((0, -0.18, 0.26), 0.13))

    # joint test: swing the legs, curl the tail, render, put everything back to rest
    for k, o in legs.items():
        o.rotation_euler.x = math.radians(30 if k in ("fl", "br") else -30)
    for o, deg in zip(tail, (15, 25, 30, 30)):
        o.rotation_euler.x = math.radians(deg)
    head.rotation_euler = (math.radians(-12), 0, math.radians(15))
    ears["l"].rotation_euler.y = math.radians(-25)
    eyes["r"].scale.z = 0.15
    lib.render_preview(prefix + "_pose", views=("iso", "side"))
    for o in root.children_recursive:
        o.rotation_euler = (0, 0, 0)
        o.scale = (1, 1, 1)

    lib.finish(NAME)


lib.run(main)
