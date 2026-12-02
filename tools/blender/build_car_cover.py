"""A very low, very wide sports car asleep under a grey dust cover. The cover is a heightfield shell draped over an
invented silhouette (long low nose, cabin bubble, a big rear wing tenting the cloth, a sag between roof and
wing). It has slipped at the front-left corner: one wheel, a strip of dark bodywork and a headlight sliver show.
About 4.6 x 2.0 x 1.15. Front faces -Y. No badge, no real car.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_car_cover.py
Writes public/models/car_cover.glb, tools/blender/out/car_cover.blend and previews.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh  # noqa: E402
import lib  # noqa: E402
from build_cars import col_preview  # noqa: E402

NAME = "car_cover"
lib.PALETTE.update({"car_cover": "#8d8f99"})
lib.VIEWS["iso_fl"] = (-1.0, -1.0, 0.75)  # preview from the front-left, where the cover slipped

W, L = 1.0, 2.3          # cover half width, half length
BW = 0.92                # body half width
SLIP = (-0.95, -1.55)    # where the cover has slipped off (front-left)
SLIP_R = 0.7
# body top line along y (front -y)
TOP = [(-2.3, 0.3), (-2.2, 0.44), (-1.6, 0.55), (-1.0, 0.62), (0.8, 0.68), (1.8, 0.72), (2.3, 0.6)]


def interp(keys, y):
    if y <= keys[0][0]:
        return keys[0][1]
    for (y0, z0), (y1, z1) in zip(keys, keys[1:]):
        if y <= y1:
            t = (y - y0) / (y1 - y0)
            t = t * t * (3 - 2 * t)
            return z0 + (z1 - z0) * t
    return keys[-1][1]


def g(d, s):
    return math.exp(-(d / s) ** 2)


def smax(a, b, k=0.08):
    h = max(k - abs(a - b), 0.0) / k
    return max(a, b) + h * h * k * 0.25


def height(x, y):
    """Cloth height over (x, y): deck with shoulders, hips, cabin bubble, wing tent, folds."""
    ax = abs(x)
    base = interp(TOP, y) + 0.06 - 0.14 * (ax / W) ** 4
    base += 0.1 * g(ax - 0.74, 0.18) * g(y - 1.15, 0.45) + 0.07 * g(ax - 0.74, 0.16) * g(y + 1.45, 0.3)
    e = (x / 0.62) ** 2 + ((y - 0.1) / (1.2 if y < 0.1 else 0.8)) ** 2
    cab = 0.68 + 0.42 * (1 - e) ** 0.6 if e < 1 else 0.0
    wing = 1.13 - 1.9 * max(0.0, abs(y - 1.95) - 0.13) - 3.0 * max(0.0, ax - 0.72)
    z = smax(smax(base, cab), wing)
    # tension folds running forward from the wing into the sag, and a soft crumple everywhere
    z += 0.025 * math.sin(x * 15) * g(y - 1.45, 0.3) * (1 if ax < 0.9 else 0)
    z += 0.01 * math.sin(6 * x + 2.5 * y) * math.sin(4.3 * y + 1.0)
    if ax < BW + 0.02:
        z = max(z, interp(TOP, y) + 0.035)
    return z


def edge(th):
    c, s = math.cos(th), math.sin(th)
    return (W * math.copysign(abs(c) ** 0.3, c), L * math.copysign(abs(s) ** 0.3, s))


def build_cover():
    NT, NS, NK = 80, 16, 6
    bm = bmesh.new()
    rings = []
    for i in range(1, NS + NK + 1):
        ring = []
        for j in range(NT):
            th = j * math.tau / NT
            ex, ey = edge(th)
            w = g(math.hypot(ex - SLIP[0], ey - SLIP[1]), SLIP_R)
            pull = 1 - 0.26 * w
            if i <= NS:
                r = math.sin(i / NS * math.pi / 2) * pull
                x, y = ex * r, ey * r
                z = height(x, y)
            else:
                t = (i - NS) / NK
                x0, y0 = ex * pull, ey * pull
                ze = height(x0, y0)
                hem = 0.05 + 0.03 * math.sin(13 * th) + w * (ze - 0.12 - 0.05)
                fold = 1 + (0.04 + 0.035 * math.sin(22 * th)) * math.sin(t * math.pi / 2) * (1 - w)
                x, y = x0 * fold, y0 * fold
                z = ze + (hem - ze) * t - t * ((x * x + y * y) / 56 + 0.07)  # the hem reaches the R = 28 ground
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    centre = bm.verts.new((0, 0, height(0, 0)))
    for j in range(NT):
        k = (j + 1) % NT
        bm.faces.new((centre, rings[0][j], rings[0][k]))
        for a, b in zip(rings, rings[1:]):
            bm.faces.new((a[j], b[j], b[k], a[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.025)
    return lib._mesh("cover", bm, (0, 0, 0), (0, 0, 0), None, 0, "car_cover", None, {}, hard_angle=180)


def build_car():
    # dark body: the cover's plan outline shrunk, its top following TOP (only the front-left corner is seen)
    bm = bmesh.new()
    n = 48
    outline = [edge(j * math.tau / n) for j in range(n)]
    face = bm.faces.new([bm.verts.new((x * 0.9, y * 0.95, -0.2)) for x, y in outline])
    top = bmesh.ops.extrude_face_region(bm, geom=[face])["geom"]
    for v in top:
        if isinstance(v, bmesh.types.BMVert):
            v.co.z = interp(TOP, v.co.y)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    lib._mesh("body", bm, (0, 0, 0), (0, 0, 0), None, 0.05, "navy", None, {})
    lib.box("sill", (2 * BW - 0.06, 3.6, 0.3), (0, 0, -0.04), bevel=0.02, mat="plastic_black")
    # front splitter lip and a slim headlight sliver in the nose
    lib.box("splitter", (1.6, 0.26, 0.08), (0, -2.24, 0.05), bevel=0.015, mat="plastic_black")
    lib.blob("headlight", (0.42, 0.12, 0.07), (-0.6, -2.12, 0.45), rot=(0, -8, -18), mat="tube_white",
             anchor="center", segments=10, rings=5)
    # only the exposed front-left wheel: the hidden three would poke through the cloth and are never seen
    x, y = -0.83, -1.45
    cz = 0.33 - (x * x + y * y) / 56  # sunk onto the R = 28 ground
    lib.cyl("tyre", 0.33, 0.26, (x, y, cz), rot=(0, 90, 0), sides=18, bevel=0.06, mat="plastic_black",
            anchor="center")
    lib.cyl("rim", 0.22, 0.27, (x, y, cz), rot=(0, 90, 0), sides=14, bevel=0.02, mat="slate", anchor="center")
    fx, fy = -0.83 - 0.14, -1.45
    for k in range(6):
        a = k * math.tau / 6
        lib.box("spoke", (0.03, 0.05, 0.19), (fx, fy, cz), rot=(math.degrees(a), 0, 0), bevel=0.01,
                mat="steel", anchor="center")
    lib.cyl("lock", 0.05, 0.04, (fx - 0.01, fy, cz), rot=(0, 90, 0), sides=6, bevel=0.01, mat="cloth_red",
            anchor="center")
    lib.box("caliper", (0.05, 0.12, 0.1), (fx + 0.04, fy + 0.13, cz + 0.07), bevel=0.02, mat="auto_yellow",
            anchor="center")


def cols():
    """Terraced collider boxes under the cloth: for each level, the box round everything of the cover that stands that
    high. Levels 0.1 apart, under the walker's step, so the cat walks up the dome."""
    pts = [(x, y, height(x, y)) for x in (i * 0.02 - BW for i in range(93)) for y in (j * 0.02 - 2.24 for j in range(225))]
    def terrace(name, h, y0=-2.3, y1=2.3, top=None):
        up = [(x, y) for x, y, z in pts if z >= h and y0 <= y < y1]
        xa, xb = min(x for x, _ in up), max(x for x, _ in up)
        ya, yb = min(y for _, y in up), max(y for _, y in up)
        lib.collider_box(name, (xb - xa, yb - ya, top or h), ((xa + xb) / 2, (ya + yb) / 2, 0))

    for h in (0.45, 0.55, 0.65, 0.75, 0.85, 0.95, 1.05):
        terrace(f"cover_{round(h * 100)}", h, y1=1.5 if h > 0.8 else 2.3)
    # the wing is a sharp tent: terraces on it would be too narrow to step, so one box, a jump up from the deck
    terrace("wing", 0.97, 1.5, 2.3, top=1.03)


def main():
    lib.reset()
    root = lib.asset(NAME, kind="prop")
    build_car()
    build_cover()
    static = [o for o in root.children if o.type == "MESH" and not o.name.startswith(lib.PREFIXES)]
    lib.join(static, "car")

    lib.point("pagani", (-1.15, -1.75, 0.4), "card", "Something under a cover", 1.8)
    cols()

    lib.render_preview(f"tools/blender/out/previews/{NAME}_corner", views=("iso_fl", "front"),
                       focus=((-0.8, -1.7, 0.45), 0.75))
    lib.render_preview(f"tools/blender/out/previews/{NAME}", views=("iso_fl",))
    col_preview(f"tools/blender/out/previews/{NAME}_cols", views=("iso_fl", "side"))
    lib.finish(NAME)


lib.run(main)
