"""Every person on the planet: one clay puppet of rigid parts the engine rotates, repaints and dresses
(docs/CONTRACT.md 8.5).

Neutral base (round head, dot eyes, nose bump, short-sleeved top, trousers, chunky shoes, mitten hands);
the optional parts (hair, headwear, facial hair, glasses, bindi, sleeves, dupatta, apron, shawl, vest, skirt,
skirt_sit, items) are all in the file and visible; the engine hides what a person does not wear.
`skirt_sit` is the skirt as it lies over a sitting lap: the engine shows it instead of `skirt` in `sit` and `sleep`.
Each named part's origin is its joint; every part has rotation 0 and scale 1 at rest.
Left/right are the person's own: `_l` parts sit at +X (the person faces Blender -Y).

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_person.py
Writes public/models/person.glb, tools/blender/out/person.blend, tools/blender/out/previews/person_*.png.
"""
import math
import os
import sys

import bmesh
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402

NAME = "person"
# role keys (CONTRACT 8.2) with neutral defaults; the engine repaints them per person
lib.PALETTE.update({"p_skin": "#b9825e", "p_hair": "#17141a", "p_top": "#3f7a8c", "p_bottom": "#4a4458",
                    "p_shoe": "#3a2a22", "p_accent": "#c8892e", "chai": "#b9773e"})

# joints in world space (Blender, front = -Y, person's left = +X)
HIPS = (0, 0, 0.86)
WAIST = (0, 0, 0.97)
NECK = (0, 0, 1.31)
H = Vector((0, 0, 1.53))          # head centre
HEAD = (0.30, 0.28, 0.34)          # head size: top at 1.70
SHOULDER = {"l": (0.21, 0, 1.25), "r": (-0.21, 0, 1.25)}
ELBOW = {"l": (0.25, 0, 0.99), "r": (-0.25, 0, 0.99)}
WRIST = {"l": (0.262, 0, 0.775), "r": (-0.262, 0, 0.775)}
HAND = {"l": (0.268, -0.008, 0.705), "r": (-0.268, -0.008, 0.705)}
HIP = {"l": (0.10, 0, 0.80), "r": (-0.10, 0, 0.80)}
KNEE = {"l": (0.10, 0, 0.43), "r": (-0.10, 0, 0.43)}
EYES = {"l": (0.066, -0.124, 1.548), "r": (-0.066, -0.124, 1.548)}

B = None  # lib.blob, set in main


def seg(a, b, r, mat, segments=8, rings=6):
    """Clay sausage from a to b (radius r), ends rounded past both points: the round end is the joint ball."""
    a, b = Vector(a), Vector(b)
    d = b - a
    e = Vector((0, 0, 1)).rotation_difference(d).to_euler()
    return lib.blob("p", (2 * r, 2 * r, d.length + 2 * r), tuple((a + b) / 2), mat=mat,
                    rot=tuple(math.degrees(x) for x in e), anchor="center", segments=segments, rings=rings)


def smooth(points, n=3):
    """Catmull-Rom through the points, n steps per span."""
    p = [Vector(x) for x in points]
    p = [p[0]] + p + [p[-1]]
    out = []
    for i in range(1, len(p) - 2):
        p0, p1, p2, p3 = p[i - 1], p[i], p[i + 1], p[i + 2]
        for k in range(n):
            t = k / n
            out.append(0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                              + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(p[-2])
    return out


def ribbon(points, width, thick, mat, axis_z=1.2):
    """A band of cloth along the points: width lies on the body, thickness points away from the body axis."""
    pts = smooth(points, 2)
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        out = p - Vector((0, 0, min(p.z, axis_z)))
        out = (out - t * out.dot(t)).normalized()
        side = t.cross(out).normalized()
        rings.append([bm.verts.new(p + side * sx * width / 2 + out * so * thick / 2)
                      for sx, so in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(4):
            bm.faces.new((r0[k], r0[(k + 1) % 4], r1[(k + 1) % 4], r1[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return lib._mesh("p", bm, (0, 0, 0), (0, 0, 0), None, 0, mat, None, {}, hard_angle=60)


def ring(c, rx, rz, r, mat, n=9):
    """A wire ring in the XZ plane (glasses rims)."""
    pts = [(c[0] + rx * math.cos(2 * math.pi * k / n), c[1], c[2] + rz * math.sin(2 * math.pi * k / n))
           for k in range(n + 1)]
    return lib.tube("p", pts, r, sides=4, mat=mat)


def part(name, pieces, pivot):
    """Join pieces into one node named `name` whose origin sits at `pivot` (world)."""
    obj = lib.join(pieces, name)
    obj.data.transform(Matrix.Translation(-Vector(pivot)))
    obj.location = pivot
    return obj


def lathe(profile, mat, sides=12, phase=0.5):
    """Rings of (rx, ry, z) from the bottom up, closed at both ends: a bell that may be deeper than it is wide.
    phase 0.5 puts a flat side, not a corner, on each axis."""
    bm = bmesh.new()
    rings = [[bm.verts.new((rx * math.cos((k + phase) * math.tau / sides),
                            ry * math.sin((k + phase) * math.tau / sides), z)) for k in range(sides)]
             for rx, ry, z in profile]
    for a, b in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return lib._mesh("p", bm, (0, 0, 0), (0, 0, 0), None, 0, mat, None, {})


def drape(outline, mat, bevel=0.035):
    """Cloth seen from the side: a closed outline of (y, z, half width) points, spanned across X, edges rounded."""
    bm = bmesh.new()
    sides = [[bm.verts.new((sx * w, y, z)) for y, z, w in outline] for sx in (-1, 1)]
    n = len(outline)
    for k in range(n):
        bm.faces.new((sides[0][k], sides[0][(k + 1) % n], sides[1][(k + 1) % n], sides[1][k]))
    bm.faces.new(sides[0][::-1])
    bm.faces.new(sides[1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return lib._mesh("p", bm, (0, 0, 0), (0, 0, 0), None, bevel, mat, None, {})


def build():
    """Returns {name: (object, parent name)} in world placement."""
    P = {}

    def add(name, pieces, pivot, parent):
        P[name] = (part(name, pieces, pivot), parent)

    # ---- hips (pelvis, trousers seat) and torso (chest + belly, a round neutral barrel)
    add("hips", [B("p", (0.37, 0.25, 0.25), HIPS, mat="p_bottom", anchor="center", segments=14, rings=8)],
        HIPS, None)
    add("torso", [B("p", (0.41, 0.26, 0.34), (0, 0, 1.165), mat="p_top", anchor="center", segments=14, rings=8),
                  B("p", (0.375, 0.245, 0.27), (0, 0, 1.01), mat="p_top", anchor="center", segments=14, rings=8)],
        WAIST, "hips")

    # ---- head: big round skull, neck, ears, nose bump (eyes are their own nodes)
    add("head", [lib.blob("p", HEAD, tuple(H), mat="p_skin", anchor="center", segments=14, rings=8),
                 lib.cyl("p", 0.062, 0.14, (0, 0, NECK[2] - 0.04), sides=10, bevel=0, mat="p_skin"),
                 *[B("p", (0.04, 0.05, 0.075), (s * 0.148, 0.005, 1.52), mat="p_skin", anchor="center",
                     segments=6, rings=4) for s in (-1, 1)],
                 B("p", (0.05, 0.045, 0.055), (0, -0.142, 1.497), mat="p_skin", anchor="center",
                   segments=6, rings=4)],
        NECK, "torso")
    for k, c in EYES.items():
        add(f"eye_{k}", [B("p", (0.036, 0.024, 0.048), c, mat="plastic_black", anchor="center",
                           segments=8, rings=4)], c, "head")

    # ---- arms: shoulder ball + upper arm in p_top (half sleeve); forearm, mitten hand and thumb in p_skin
    for k in ("l", "r"):
        s = 1 if k == "l" else -1
        add(f"arm_{k}", [seg(SHOULDER[k], (ELBOW[k][0], 0, 1.03), 0.066, "p_top")],
            SHOULDER[k], "torso")
        hx, hy, hz = HAND[k]
        add(f"fore_{k}", [seg(ELBOW[k], WRIST[k], 0.05, "p_skin"),
                          B("p", (0.085, 0.1, 0.13), HAND[k], mat="p_skin", anchor="center", segments=8, rings=6),
                          B("p", (0.04, 0.045, 0.065), (hx - s * 0.018, hy - 0.045, hz + 0.02), mat="p_skin",
                            rot=(20, 0, 0), anchor="center", segments=6, rings=4)],
            ELBOW[k], f"arm_{k}")
        # optional long sleeve over the forearm
        add(f"sleeve_{k}", [seg(ELBOW[k], (WRIST[k][0], 0, 0.80), 0.058, "p_top"),
                            lib.cyl("p", 0.062, 0.035, (WRIST[k][0], 0, 0.775), sides=10, bevel=0,
                                    mat="p_top")],
            ELBOW[k], f"fore_{k}")

    # ---- legs: thigh (its round top is the hip ball), shin with knee ball and a chunky shoe
    for k in ("l", "r"):
        x = HIP[k][0]
        add(f"leg_{k}", [seg(HIP[k], KNEE[k], 0.085, "p_bottom")], HIP[k], "hips")
        add(f"shin_{k}", [seg(KNEE[k], (x, 0, 0.14), 0.07, "p_bottom"),
                          B("p", (0.15, 0.27, 0.13), (x, -0.05, -0.004), mat="p_shoe", segments=10, rings=6),
                          lib.box("p", (0.11, 0.2, 0.035), (x, -0.05, 0), bevel=0, mat="p_shoe")],
            KNEE[k], f"leg_{k}")

    # ================= optional parts =================
    hc = tuple(H)
    hair_cap = lambda z=1.628, h=0.205: B("p", (0.32, 0.30, h), (0, 0.012, z), mat="p_hair", anchor="center",  # noqa: E731
                                          segments=10, rings=6)
    hair_back = lambda: B("p", (0.295, 0.17, 0.25), (0, 0.07, 1.545), mat="p_hair", anchor="center")  # noqa: E731
    add("hair_short", [hair_cap(), hair_back(),
                       *[B("p", (0.03, 0.05, 0.08), (s * 0.146, -0.04, 1.555), mat="p_hair", anchor="center",
                           segments=6, rings=4) for s in (-1, 1)],
                       B("p", (0.16, 0.07, 0.06), (0.03, -0.12, 1.635), mat="p_hair", rot=(0, -12, 0),
                         anchor="center", segments=10, rings=6)],
        hc, "head")
    add("hair_long", [hair_cap(), B("p", (0.33, 0.15, 0.42), (0, 0.08, 1.44), mat="p_hair", anchor="center"),
                      *[B("p", (0.065, 0.11, 0.30), (s * 0.15, -0.005, 1.46), mat="p_hair", anchor="center",
                          segments=8, rings=6) for s in (-1, 1)]],
        hc, "head")
    add("hair_bun", [hair_cap(1.635, 0.19), hair_back(),
                     B("p", (0.15, 0.15, 0.145), (0, 0.145, 1.665), mat="p_hair", anchor="center")],
        hc, "head")
    arc = [(0.142 * math.cos(math.radians(a)), 0.01 + 0.134 * math.sin(math.radians(a)),
            1.525 + 0.025 * math.sin(math.radians(a))) for a in range(-10, 191, 25)]
    add("hair_bald_ring", [lib.tube("p", arc, 0.034, sides=4, smooth=True, mat="p_hair"),
                           *[B("p", (0.04, 0.07, 0.06), (s * 0.152, -0.025, 1.535), mat="p_hair", anchor="center",
                               segments=6, rings=4) for s in (-1, 1)]],
        hc, "head")

    add("cap", [B("p", (0.325, 0.315, 0.17), (0, 0.008, 1.645), mat="p_accent", anchor="center", segments=14,
                  rings=8),
                B("p", (0.22, 0.13, 0.03), (0, -0.165, 1.62), mat="p_accent", rot=(12, 0, 0), anchor="center",
                  segments=12, rings=6),
                B("p", (0.035, 0.035, 0.025), (0, 0.008, 1.735), mat="p_accent", anchor="center", segments=6,
                  rings=4)],
        hc, "head")
    add("turban", [B("p", (0.40, 0.38, 0.21), (0, 0.012, 1.665), mat="p_accent", anchor="center", segments=14,
                     rings=8),
                   B("p", (0.36, 0.34, 0.18), (0, 0.022, 1.765), mat="p_accent", anchor="center", segments=14,
                     rings=8),
                   B("p", (0.11, 0.06, 0.25), (0.035, -0.172, 1.71), mat="p_accent", rot=(0, 28, 0),
                     anchor="center", segments=8, rings=4),
                   B("p", (0.11, 0.06, 0.23), (-0.04, -0.168, 1.73), mat="p_accent", rot=(0, -32, 0),
                     anchor="center", segments=8, rings=4)],
        hc, "head")
    add("headscarf", [B("p", (0.37, 0.33, 0.40), (0, 0.06, 1.57), mat="p_accent", anchor="center", segments=14,
                        rings=10),
                      B("p", (0.37, 0.17, 0.30), (0, 0.10, 1.37), mat="p_accent", anchor="center")],
        hc, "head")

    add("moustache", [B("p", (0.08, 0.036, 0.032), (s * 0.034, -0.143, 1.471), mat="p_hair", rot=(0, s * 14, 0),
                        anchor="center", segments=8, rings=4) for s in (-1, 1)],
        (0, -0.143, 1.471), "head")
    add("beard", [B("p", (0.26, 0.15, 0.17), (0, -0.07, 1.425), mat="p_hair", anchor="center"),
                  B("p", (0.10, 0.07, 0.08), (0, -0.115, 1.375), mat="p_hair", anchor="center", segments=8,
                    rings=6)],
        (0, -0.08, 1.42), "head")
    gl = [ring((s * 0.066, -0.152, 1.548), 0.042, 0.036, 0.009, "plastic_black") for s in (-1, 1)]
    gl.append(lib.tube("p", [(-0.024, -0.154, 1.555), (0, -0.16, 1.562), (0.024, -0.154, 1.555)], 0.008,
                       sides=4))
    gl += [lib.tube("p", [(s * 0.108, -0.15, 1.553), (s * 0.15, -0.09, 1.555), (s * 0.155, -0.01, 1.54)], 0.008,
                    sides=4) for s in (-1, 1)]
    add("glasses", gl, (0, -0.152, 1.548), "head")
    add("bindi", [B("p", (0.026, 0.014, 0.03), (0, -0.131, 1.598), mat="cloth_red", anchor="center", segments=6,
                    rings=4)], (0, -0.131, 1.598), "head")

    # items in the hands (the hand is part of the forearm)
    lx, ly, lz = HAND["l"]
    add("item_bag", [lib.box("p", (0.08, 0.27, 0.29), (lx + 0.022, 0.0, 0.31), bevel=0.018, mat="p_accent"),
                     lib.tube("p", [(lx + 0.02, -0.1, 0.59), (lx + 0.005, -0.05, 0.70), (lx, 0.04, 0.70),
                                    (lx + 0.02, 0.1, 0.59)], 0.012, sides=6, mat="p_accent")],
        HAND["l"], "fore_l")
    rx, ry, rz = HAND["r"]
    gx, gy = rx + 0.005, ry - 0.075
    add("item_glass", [lib.cyl("p", 0.03, 0.07, (gx, gy, rz - 0.06), radius_top=0.034, sides=8, bevel=0,
                               mat="chai"),
                       lib.cyl("p", 0.036, 0.022, (gx, gy, rz + 0.008), sides=8, bevel=0, mat="glass"),
                       lib.cyl("p", 0.031, 0.012, (gx, gy, rz - 0.068), sides=8, bevel=0, mat="glass")],
        (gx, gy, rz - 0.03), "fore_r")
    add("item_phone", [lib.box("p", (0.08, 0.018, 0.145), (rx, ry - 0.062, rz - 0.075), bevel=0.004,
                               mat="plastic_black"),
                       lib.box("p", (0.066, 0.004, 0.125), (rx, ry - 0.071, rz - 0.065), bevel=0,
                               mat="screen_blue")],
        (rx, ry - 0.062, rz), "fore_r")

    # cloth on the torso
    add("dupatta", [ribbon([(0.13, 0.155, 0.80), (0.15, 0.15, 1.10), (0.15, 0.075, 1.33), (0.12, -0.06, 1.335),
                            (0.05, -0.145, 1.21), (-0.07, -0.142, 1.07), (-0.185, -0.085, 0.95),
                            (-0.21, 0.06, 0.92)], 0.15, 0.03, "p_accent"),
                    ribbon([(-0.13, -0.03, 1.33), (-0.15, 0.08, 1.31), (-0.14, 0.15, 1.12), (-0.12, 0.155, 0.86)],
                           0.13, 0.03, "p_accent")],
        (0, 0, 1.2), "torso")
    apron_bib = lib.extrude("p", [(-0.10, 1.0), (0.10, 1.0), (0.10, 1.235), (-0.10, 1.235)], 0.024,
                            (0, -0.133, 0), plane="xz", bevel=0, mat="p_accent")
    apron_skirt = lib.extrude("p", [(-0.11, 1.02), (0.11, 1.02), (0.20, 0.96), (0.215, 0.5), (-0.215, 0.5),
                                    (-0.20, 0.96)], 0.026, (0, -0.152, 0), plane="xz", bevel=0,
                              mat="p_accent")
    straps = [lib.tube("p", [(s * 0.085, -0.135, 1.23), (s * 0.085, -0.08, 1.33), (s * 0.06, 0.02, 1.38),
                             (0, 0.05, 1.39)], 0.012, sides=4, mat="p_accent") for s in (-1, 1)]
    tie = lib.tube("p", [(0.205 * math.cos(math.radians(a)), 0.13 * math.sin(math.radians(a)), 0.975)
                         for a in range(-10, 191, 25)], 0.014, sides=4, mat="p_accent")
    add("apron", [apron_bib, apron_skirt, *straps, tie], (0, -0.14, 0.9), "torso")
    add("shawl", [B("p", (0.66, 0.38, 0.25), (0, 0.012, 1.255), mat="p_accent", anchor="center", segments=16,
                    rings=8),
                  B("p", (0.48, 0.13, 0.36), (0, 0.105, 1.07), mat="p_accent", anchor="center", segments=10,
                    rings=8),
                  ribbon([(0.17, -0.05, 1.32), (0.15, -0.15, 1.2), (0.14, -0.155, 1.05), (0.15, -0.14, 0.9)],
                         0.14, 0.035, "p_accent")],
        (0, 0, 1.25), "torso")

    # a site worker's reflective vest: a shell over the chest (the shirt shows at the collar and the arms), two pale bands
    add("vest", [B("p", (0.45, 0.30, 0.375), (0, 0, 1.165), mat="p_accent", anchor="center", segments=12, rings=6),
                 B("p", (0.415, 0.285, 0.25), (0, 0, 1.03), mat="p_accent", anchor="center", segments=12, rings=4),
                 B("p", (0.43, 0.30, 0.055), (0, 0, 1.06), mat="fur_white", anchor="center", segments=12, rings=4),
                 B("p", (0.465, 0.315, 0.055), (0, 0, 1.2), mat="fur_white", anchor="center", segments=12, rings=4)],
        (0, 0, 1.15), "torso")

    # standing skirt: a bell that hugs the hips where the hands hang (they are at x 0.23 to 0.31, z 0.64 to 0.77)
    # and is deeper front to back lower down, so a striding thigh stays inside it
    add("skirt", [lathe([(0.365, 0.385, 0.29), (0.30, 0.33, 0.45), (0.228, 0.265, 0.62), (0.22, 0.205, 0.78),
                         (0.216, 0.168, 0.93), (0.208, 0.152, 0.995)], "p_bottom")],
        (0, 0, 0.62), "hips")
    # the same cloth on a sitting person (engine pose `sit`: hips dropped, thighs forward 1.5 rad, shins down). In the
    # hips' frame the thighs then run from (+-0.10, 0, 0.80) to the knees at (+-0.10, -0.37, 0.77), 0.085 thick, and
    # the shins hang from the knees (0.07 thick; `sleep` swings them 0.1 rad either way). It wraps the seat, lies
    # over the lap and hangs from the knees to mid shin. The cloth sags between the thighs: two ridges with a round
    # knee at the end of each, and the hang falls from the knees.
    add("skirt_sit", [drape([(0.16, 0.70, 0.195), (0.15, 0.99, 0.205), (-0.14, 0.99, 0.205), (-0.19, 0.90, 0.195),
                             (-0.40, 0.835, 0.195), (-0.485, 0.79, 0.21), (-0.505, 0.55, 0.25),
                             (-0.25, 0.55, 0.25), (-0.25, 0.685, 0.21)], "p_bottom"),
                      *[seg((s * 0.10, 0.012, 0.801), (s * 0.10, -0.355, 0.775), 0.105, "p_bottom")
                        for s in (-1, 1)],
                      *[lib.blob("p", (0.225, 0.2, 0.23), (s * 0.105, -0.37, 0.772), mat="p_bottom",
                                 anchor="center", segments=10, rings=6) for s in (-1, 1)]],
        (0, -0.2, 0.78), "hips")

    # a yellow site helmet: dome, brim with a peak, a ridge over the top (its own colour: a helmet is not the vest)
    # It rides high: the brim must not hide the eyes from a camera that looks down.
    add("helmet", [B("p", (0.38, 0.39, 0.29), (0, 0.01, 1.665), mat="auto_yellow", anchor="center", segments=12,
                     rings=6),
                   B("p", (0.42, 0.45, 0.045), (0, -0.025, 1.655), mat="auto_yellow", rot=(4, 0, 0),
                     anchor="center", segments=12, rings=4),
                   B("p", (0.075, 0.33, 0.07), (0, 0.01, 1.785), mat="auto_yellow", anchor="center", segments=8,
                     rings=4)],
        hc, "head")
    # an iron pan of sand carried on the head, on a coiled cloth pad
    # (the pad is thick enough to reach a bare head and to sit round the top of the helmet)
    add("item_tasla", [B("p", (0.22, 0.22, 0.14), (0, 0.005, 1.76), mat="p_accent", anchor="center", segments=10,
                         rings=4),
                       lathe([(0.12, 0.12, 1.815), (0.2, 0.2, 1.845), (0.232, 0.232, 1.91),
                              (0.205, 0.205, 1.913)], "fur_charcoal", sides=10),
                       B("p", (0.40, 0.40, 0.21), (0, 0.005, 1.90), mat="fur_cream", anchor="center", segments=10,
                         rings=6)],
        (0, 0.005, 1.815), "head")

    # long things held in the right hand. They run straight along the hanging forearm, just in front of and outside
    # the fist, and stand on the ground when the arm hangs: a swing from the shoulder sweeps the ground.
    sx_, sy_ = rx - 0.022, ry - 0.062
    add("item_stick", [lib.cyl("p", 0.021, 1.30, (sx_, sy_, 0.02), sides=6, bevel=0, mat="wood_light"),
                       *[lib.cyl("p", 0.028, 0.03, (sx_, sy_, z), sides=6, bevel=0, mat="wood_dark")
                         for z in (0.32, 0.86, 1.14)],
                       lib.cyl("p", 0.027, 0.07, (sx_, sy_, 0.0), sides=6, bevel=0, mat="steel")],
        (sx_, sy_, rz), "fore_r")
    twigs = [lib.cyl("p", 0.115, 0.40, (sx_, sy_, -0.02), radius_top=0.035, sides=8, bevel=0, mat="wall_ochre")]
    for k in range(5):  # a few ribs splaying out of the bundle, so the foot reads as a broom, not a cone
        a = k * math.tau / 5 + 0.3
        twigs.append(lib.tube("p", [(sx_ + 0.05 * math.cos(a), sy_ + 0.05 * math.sin(a), 0.22),
                                    (sx_ + 0.15 * math.cos(a), sy_ + 0.15 * math.sin(a), -0.01)], 0.012, sides=4,
                              mat="wall_ochre"))
    add("item_broom", [lib.cyl("p", 0.02, 0.92, (sx_, sy_, 0.30), sides=6, bevel=0, mat="wood_light"),
                       *twigs,
                       lib.cyl("p", 0.045, 0.06, (sx_, sy_, 0.325), sides=8, bevel=0, mat="cloth_red")],
        (sx_, sy_, rz), "fore_r")
    return P


OPTIONAL = ["hair_short", "hair_long", "hair_bun", "hair_bald_ring", "cap", "turban", "headscarf", "moustache",
            "beard", "glasses", "bindi", "sleeve_l", "sleeve_r", "item_bag", "item_glass", "item_phone",
            "dupatta", "apron", "shawl", "skirt",
            # wave 3
            "skirt_sit", "helmet", "vest", "item_broom", "item_stick", "item_tasla"]

# preview looks: (worn parts, colours)
LOOKS = {
    "base": ([], {}),
    "uncle": (["hair_bald_ring", "moustache", "shawl", "sleeve_l", "sleeve_r"],
              {"p_top": "#e8dcc0", "p_bottom": "#d8d2c0", "p_accent": "#6b4a32", "p_hair": "#d6d2cc",
               "p_skin": "#a8714f", "p_shoe": "#5a3d2b"}),
    "auntie": (["hair_bun", "bindi", "dupatta", "skirt", "sleeve_l", "sleeve_r"],
               {"p_top": "#b0306a", "p_bottom": "#b0306a", "p_accent": "#f2c230", "p_skin": "#c08a63",
                "p_shoe": "#8a5a3a"}),
    "youth": (["hair_short", "glasses", "item_phone"],
              {"p_top": "#e14b4b", "p_bottom": "#2f4f80", "p_shoe": "#eeeeee", "p_skin": "#9c6a48"}),
    "chaiwala": (["cap", "apron", "item_glass", "moustache"],
                 {"p_top": "#5f8fa8", "p_bottom": "#3a3b42", "p_accent": "#e8e0d0", "p_skin": "#8f5e3e"}),
    "sardar": (["turban", "beard", "sleeve_l", "sleeve_r"],
               {"p_top": "#2f7d4f", "p_bottom": "#ead9b8", "p_accent": "#f07a1a", "p_hair": "#3a3530"}),
    "girl": (["headscarf", "item_bag"],
             {"p_top": "#7a5ac0", "p_bottom": "#3b3a6e", "p_accent": "#a9d4bd"}),
    # wave 3
    "lungi": (["hair_bald_ring", "moustache", "glasses", "shawl", "sleeve_l", "sleeve_r", "skirt"],
              {"p_top": "#e8dcc0", "p_bottom": "#7d8fb0", "p_accent": "#6b4a32", "p_hair": "#d6d2cc",
               "p_skin": "#a8714f", "p_shoe": "#5a3d2b"}),
    "worker": (["hair_short", "helmet", "vest", "item_tasla"],
               {"p_top": "#8a8f7a", "p_bottom": "#4a4458", "p_accent": "#f07a1a", "p_skin": "#8f5e3e"}),
    "sweeper": (["headscarf", "sleeve_l", "sleeve_r", "skirt", "item_broom"],
                {"p_top": "#3f8f6a", "p_bottom": "#3f8f6a", "p_accent": "#e0b040", "p_skin": "#9c6a48"}),
    "watchman": (["cap", "moustache", "sleeve_l", "sleeve_r", "item_stick"],
                 {"p_top": "#7a6a4a", "p_bottom": "#5a4e3a", "p_accent": "#5a4e3a", "p_skin": "#a8714f"}),
}

# The engine's poses (src/life/person.js JOINTS, POSES): named angle -> (node, sign of its X rotation), radians.
JOINT = {"lean": ("torso", 1), "headPitch": ("head", 1), "shoulderL": ("arm_l", -1), "shoulderR": ("arm_r", -1),
         "elbowL": ("fore_l", -1), "elbowR": ("fore_r", -1), "hipL": ("leg_l", -1), "hipR": ("leg_r", -1),
         "kneeL": ("shin_l", 1), "kneeR": ("shin_r", 1)}
SIT = {"drop": -0.42, "hipL": 1.5, "hipR": 1.5, "kneeL": 1.5, "kneeR": 1.5, "shoulderL": 0.3, "shoulderR": 0.3,
       "elbowL": 0.5, "elbowR": 0.5}
SLEEP = {"drop": -0.42, "hipL": 1.5, "hipR": 1.5, "kneeL": 1.4, "kneeR": 1.6, "lean": 0.47, "headPitch": 0.6,
         "shoulderL": 0.6, "shoulderR": 0.6, "elbowL": 0.8, "elbowR": 0.8}
STRIDE = {"hipL": 0.45, "hipR": -0.45, "kneeR": 0.6, "shoulderL": -0.35, "shoulderR": 0.35, "elbowL": 0.25,
          "elbowR": 0.25, "lean": 0.05}  # the walk at its widest


def main():
    global B
    lib.reset()
    root = lib.asset(NAME, kind="prop")
    root.name = "person_root"
    # triangle budget: at most 12 x 6 per blob unless asked through lib.blob directly
    B = lambda *a, segments=10, rings=6, **k: lib.blob(*a, segments=min(segments, 12), rings=min(rings, 6), **k)  # noqa: E731
    P = build()

    # hierarchy: obj.location becomes local to the parent (all rotations are 0, so a plain subtraction)
    world = {n: o.location.copy() for n, (o, _) in P.items()}
    for n, (o, par) in P.items():
        if par:
            o.parent = P[par][0]
            o.location = world[n] - world[par]
    objs = {n: o for n, (o, _) in P.items()}

    prefix = f"tools/blender/out/previews/{NAME}"

    def dress(look):
        worn, cols = LOOKS[look]
        for n in OPTIONAL:
            objs[n].hide_render = n not in worn
        for key in ("p_skin", "p_hair", "p_top", "p_bottom", "p_shoe", "p_accent"):
            lib.mat(key).diffuse_color = lib._linear(cols.get(key, lib.PALETTE[key]))

    def rest():
        for o in objs.values():
            o.rotation_euler = (0, 0, 0)
        objs["hips"].location = HIPS

    def rx(name, deg):
        objs[name].rotation_euler.x = math.radians(deg)

    lib.render_preview(prefix + "_all", views=("iso", "front", "side"))
    for look in LOOKS:
        dress(look)
        lib.render_preview(f"{prefix}_{look}", views=("iso", "front") if look in ("base", "chaiwala") else ("iso",))
    dress("base")
    lib.render_preview(prefix + "_face", views=("front", "iso"), focus=((0, -0.05, 1.55), 0.24))

    # joint test: arm_l forward 90, shin_l bent back, fore_r bent forward
    dress("youth")
    objs["item_phone"].hide_render = True
    rx("arm_l", -90)
    rx("leg_l", -40)
    rx("shin_l", 70)
    rx("fore_r", -90)
    lib.render_preview(prefix + "_joints", views=("iso", "side"))
    rest()
    # walk: left leg forward, right arm forward
    dress("uncle")
    for n, d in (("leg_l", -28), ("shin_l", 8), ("leg_r", 22), ("shin_r", 35), ("arm_l", 24), ("fore_l", -10),
                 ("arm_r", -24), ("fore_r", -25), ("torso", 4)):
        rx(n, d)
    lib.render_preview(prefix + "_walk", views=("iso", "side"))
    rest()
    # sit: hips lowered so the knees are at seat height, thighs forward, shins down, hands on the knees
    dress("youth")
    objs["item_phone"].hide_render = True
    objs["hips"].location = (0, 0, HIPS[2] - (HIP["l"][2] - KNEE["l"][2]))
    for n, d in (("leg_l", -90), ("leg_r", -90), ("shin_l", 90), ("shin_r", 90), ("arm_l", -25), ("arm_r", -25),
                 ("fore_l", -45), ("fore_r", -45)):
        rx(n, d)
    lib.render_preview(prefix + "_sit", views=("iso", "side"))
    rest()

    def pose(angles):
        rest()
        for k, v in angles.items():
            if k == "drop":
                objs["hips"].location = (0, 0, HIPS[2] + v)
            else:
                objs[JOINT[k][0]].rotation_euler.x = JOINT[k][1] * v

    def seated(look):  # as the engine dresses a sitting person: skirt_sit instead of skirt
        dress(look)
        objs["skirt"].hide_render = True
        objs["skirt_sit"].hide_render = False

    # wave 3: the sitting uncle (the owner's "old man model legs"), asleep, and a sitting saree
    seated("lungi")
    pose(SIT)
    lib.render_preview(prefix + "_sit_uncle", views=("front", "side", "iso"))
    pose(SLEEP)
    lib.render_preview(prefix + "_sleep_uncle", views=("side", "iso"))
    seated("auntie")
    pose(SIT)
    lib.render_preview(prefix + "_sit_auntie", views=("iso", "back"))
    # the standing skirt: hands at rest, and the stride at its widest
    dress("auntie")
    rest()
    lib.render_preview(prefix + "_skirt_stand", views=("front", "side"))
    pose(STRIDE)
    lib.render_preview(prefix + "_skirt_walk", views=("iso", "side"))
    dress("lungi")
    lib.render_preview(prefix + "_lungi_walk", views=("iso",))
    rest()
    for look in ("lungi", "worker", "sweeper", "watchman"):
        dress(look)
        lib.render_preview(f"{prefix}_{look}", views=("iso", "front"))
    dress("sweeper")
    pose({"lean": 0.35, "shoulderR": 0.45, "shoulderL": 0.3, "elbowL": 0.4})
    lib.render_preview(prefix + "_sweep", views=("side",))
    rest()
    dress("base")
    for n in OPTIONAL:
        objs[n].hide_render = False
    for key in ("p_skin", "p_hair", "p_top", "p_bottom", "p_shoe", "p_accent"):
        lib.mat(key).diffuse_color = lib._linear(lib.PALETTE[key])

    lib.finish(NAME, previews=False)


lib.run(main)
