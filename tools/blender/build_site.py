"""Construction: a two-storey concrete frame with a builder's hoist, and the loose materials of empty plots.
Spec: docs/progress/_wave3.md, section "site" (and "Lifts"). Blender frame: x east, y north, front -Y,
origin at the centre of the footprint on the ground. Planet R = 28: the ground is d*d/56 below z = 0 at d metres.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_site.py -- [asset ...] [plot]
No argument builds every asset, then the plot preview. `plot` alone re-renders the plot from the GLBs.
Writes public/models/<asset>.glb, tools/blender/out/<asset>.blend, tools/blender/out/previews/<asset>_*.png.
"""
import math
import os
import random
import sys
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402
import bpy  # noqa: E402

# six extra colours for the whole script; paint_body is a role key, set per asset
lib.PALETTE.update({"sand": "#d6b27a", "bamboo": "#a88a50", "net_green": "#3e8a4c", "rust": "#7c4630",
                    "bag_paper": "#d8d0bc", "dirt": "#7a5a40"})
PAINT = {"site_fence": "#3f7896", "mixer": "#e8b42c"}  # paint_body per asset
PREV = "tools/blender/out/previews/"
B = defaultdict(list)  # bucket -> pieces, joined at the end of an asset
_cols = defaultdict(int)


def bx(bucket, x0, x1, y0, y1, z0, z1, m="concrete", bevel=None, rot=(0, 0, 0)):
    if bevel is not None and bevel <= 0.012:  # a bevelled box costs ~100 tris, a plain one 12
        bevel = 0
    o = lib.box("p", (x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, z0), bevel=bevel, mat=m, rot=rot)
    if bucket:
        B[bucket].append(o)
    return o


def add(bucket, o):
    B[bucket].append(o)
    return o


def col(name, x0, x1, y0, y1, z0, z1, parent=None, rot=(0, 0, 0)):
    _cols[name] += 1
    if _cols[name] > 1:
        name = f"{name}_{_cols[name]}"
    return lib.collider_box(name, (x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, z0), rot=rot,
                            parent=parent)


def flush(buckets):
    """Join each bucket into one node with its tags. buckets: [(name, props)]."""
    out = {}
    for name, props in buckets:
        if B[name]:
            out[name] = lib.join(B[name], name, **props)
    B.clear()
    return out


def bamboo(bucket, a, b, r=0.04):
    return add(bucket, lib.tube("bamboo", [a, b], r, sides=6, mat="bamboo"))


def lash(bucket, p, s=0.11):
    return add(bucket, lib.blob("lash", (s, s, s * 0.8), p, mat="wood_dark", anchor="center", segments=6, rings=4))


def ramp(name, x0, x1, y_top, z_top, y_bot, z_bot, thick=0.3):
    """Ramp collider running along -Y from (y_top, z_top) down to (y_bot, z_bot), top face on that line."""
    run, rise = y_top - y_bot, z_top - z_bot
    ang = math.degrees(math.atan2(rise, run))
    n = (0, -math.sin(math.radians(ang)), math.cos(math.radians(ang)))
    mid = ((x0 + x1) / 2, (y_top + y_bot) / 2, (z_top + z_bot) / 2)
    return lib.collider_box(name, (x1 - x0, math.hypot(rise, run), thick),
                            tuple(mid[i] - thick / 2 * n[i] for i in range(3)), rot=(ang, 0, 0), anchor="center")


def tris():
    n = 0
    for o in bpy.context.scene.objects:
        if o.type == "MESH" and not o.name.startswith(("col_", "zone_")):
            n += sum(len(p.vertices) - 2 for p in o.data.polygons)
    return n


def start(name, kind="prop"):
    lib.reset()
    B.clear()
    _cols.clear()
    if name in PAINT:
        lib.PALETTE["paint_body"] = PAINT[name]
    return lib.asset(name, kind=kind)


def done(name, views=("iso", "front", "side", "top"), extra=()):
    lib.render_preview(PREV + name, views=views)
    for suffix, focus in extra:
        lib.render_preview(f"{PREV}{name}_{suffix}", views=("iso",), focus=focus)
    print(f"[site] {name}: {tris()} triangles")
    lib.finish(name, previews=False)


# ================================================================ small props

def tasla_mesh(name, loc=(0, 0, 0), rot=(0, 0, 0)):
    """The shallow iron pan, 0.45 across, a little sand in it. Built at the origin, then moved."""
    ps = [lib.cyl("pan", 0.15, 0.1, (0, 0, 0), sides=14, radius_top=0.225, mat="asphalt", bevel=0.01),
          lib.tube("rim", [(0.225 * math.cos(a * math.pi / 7), 0.225 * math.sin(a * math.pi / 7), 0.1)
                           for a in range(15)], 0.014, sides=4, mat="asphalt"),
          lib.cyl("sand_in", 0.205, 0.02, (0, 0, 0.075), sides=14, mat="sand", bevel=0),
          lib.blob("sand_mound", (0.28, 0.24, 0.09), (0.02, 0.01, 0.06), mat="sand", segments=10, rings=5)]
    for a in (0, 180):  # two flat lugs
        ps.append(lib.box("lug", (0.06, 0.05, 0.02), (0.24 * math.cos(math.radians(a)), 0, 0.085),
                          rot=(0, 0, a), mat="asphalt", bevel=0))
    o = lib.join(ps, name)
    o.location, o.rotation_euler = loc, [math.radians(a) for a in rot]
    return o


def build_tasla():
    start("tasla")
    lib.dyn(tasla_mesh("dyn_tasla", (0, 0, 0)), mass=1.2, shape="hull")
    done("tasla", views=("iso", "side"))


def build_water_drum():
    start("water_drum")
    ps = [lib.cyl("drum", 0.3, 0.93, (0, 0, -0.05), sides=16, mat="tarp_blue", bevel=0.03)]
    for z in (0.22, 0.6):
        ps.append(lib.cyl("rib", 0.315, 0.05, (0, 0, z), sides=16, mat="tarp_blue", bevel=0.015))
    ps.append(lib.cyl("lid", 0.27, 0.05, (0, 0, 0.88), sides=16, mat="tarp_blue", bevel=0.015))
    ps.append(lib.cyl("bung", 0.05, 0.03, (0.14, 0.1, 0.93), sides=8, mat="tarp_blue", bevel=0))
    # a steel mug on the lid
    ps.append(lib.cyl("mug", 0.055, 0.11, (-0.06, -0.08, 0.93), sides=10, mat="steel", bevel=0.01))
    ps.append(lib.tube("handle", [(-0.0, -0.08, 1.02), (0.04, -0.08, 1.0), (0.04, -0.08, 0.96), (0.0, -0.08, 0.95)],
                       0.01, sides=4, mat="steel"))
    lib.join(ps, "body")
    col("drum", -0.3, 0.3, -0.3, 0.3, -0.05, 0.93)
    done("water_drum", views=("iso", "front"))


def build_rebar_bundle():
    start("rebar_bundle")
    random.seed(7)
    ps = []
    # two timber sleepers under it
    for x in (-0.9, 0.9):
        ps.append(lib.box("sleeper", (0.12, 0.45, 0.09), (x, 0, -0.06), mat="wood_dark", bevel=0.015))
    bars = [(dy, dz) for dy, dz in ((0, 0), (-0.045, 0), (0.045, 0), (-0.022, 0.04), (0.022, 0.04), (0, 0.08),
                                    (-0.067, 0.04), (0.067, 0.04), (-0.09, 0), (0.09, 0), (-0.045, 0.08),
                                    (0.045, 0.08))]
    for dy, dz in bars:
        z = 0.05 + dz
        flare = random.uniform(0.02, 0.06) * (1 if dy >= 0 else -1)  # the ends splay apart
        pts = [(-1.5, dy * 1.6 + flare, z - 0.03), (-1.1, dy, z), (1.1, dy, z),
               (1.5, dy * 1.6 - flare * 0.5, z - 0.03)]
        ps.append(lib.tube("bar", pts, 0.014, sides=4, mat="rust"))
    for x in (-0.8, 0.0, 0.8):  # binding wire ties
        ring = [(x, 0.115 * math.cos(a * math.pi / 4), 0.09 + 0.075 * math.sin(a * math.pi / 4)) for a in range(9)]
        ps.append(lib.tube("tie", ring, 0.008, sides=4, mat="plastic_black"))
    # one coil of binding wire lying beside the bundle
    coil = []
    for i in range(40):
        a = i * math.pi / 8
        coil.append((0.55 + 0.17 * math.cos(a), -0.36 + 0.17 * math.sin(a), -0.01 + i * 0.0012))
    ps.append(lib.tube("coil", coil, 0.012, sides=4, mat="plastic_black"))
    lib.join(ps, "body")
    col("bundle", -1.5, 1.5, -0.14, 0.14, -0.05, 0.2)
    done("rebar_bundle", views=("iso", "top"))


def cement_bag(name, loc, yaw):
    ps = [lib.box("sack", (0.62, 0.42, 0.17), (0, 0, 0), mat="bag_paper", bevel=0.06),
          lib.box("band", (0.14, 0.43, 0.175), (0.08, 0, -0.0025), mat="cloth_red", bevel=0.06),
          lib.box("mark", (0.1, 0.12, 0.012), (-0.16, 0, 0.165), mat="navy", bevel=0)]
    o = lib.join(ps, name)
    o.location, o.rotation_euler = loc, (0, 0, math.radians(yaw))
    return o


def build_cement_bags():
    start("cement_bags")
    random.seed(3)
    spots = [(-0.31, -0.21, 0), (0.31, -0.21, 0), (-0.31, 0.21, 0), (0.31, 0.21, 0),  # layer 1
             (-0.31, 0.21, 1), (0.31, 0.21, 1), (-0.31, -0.21, 1),                  # layer 2
             (-0.31, 0.21, 2)]                                                      # layer 3
    bags = [cement_bag("bag_s", (x, y, -0.04 + k * 0.17), random.uniform(-5, 5)) for x, y, k in spots]
    lib.join(bags, "stack")
    loose = cement_bag("bag", (0.1, 0.05, -0.04 + 3 * 0.17), 24)  # thrown on top, askew
    loose.rotation_euler = (math.radians(4), math.radians(-3), math.radians(24))
    lib.dyn(loose, mass=6, shape="box")
    # colliders as steps
    col("layer1", -0.63, 0.63, -0.43, 0.43, -0.04, 0.13)
    col("layer2", -0.63, 0.63, 0.0, 0.43, 0.13, 0.30)
    col("layer2", -0.63, 0.0, -0.43, 0.0, 0.13, 0.30)
    col("layer3", -0.63, 0.0, 0.0, 0.43, 0.30, 0.47)
    done("cement_bags", views=("iso", "front", "top"))


def build_brick_stack():
    start("brick_stack")
    random.seed(5)
    ps = [lib.box("core", (1.16, 0.56, 0.78), (0, 0, -0.02), mat="wood_dark", bevel=0)]
    L, W, H, gap = 0.3, 0.15, 0.1, 0.012
    for k in range(8):
        z = -0.02 + k * H
        if k % 2 == 0:
            cells = [(-0.45 + i * L, -0.225 + j * W, L, W) for i in range(4) for j in range(4)]
        else:
            cells = [(-0.525 + i * W, -0.15 + j * L, W, L) for i in range(8) for j in range(2)]
        for x, y, sx, sy in cells:
            m = "terracotta" if random.random() > 0.08 else "cloth_red"
            ps.append(lib.box("b", (sx - gap, sy - gap, H - gap), (x, y, z), mat=m, bevel=0))
    lib.join(ps, "stack")
    col("stack", -0.6, 0.6, -0.3, 0.3, -0.02, 0.78)
    for i, (x, y, yaw, tilt) in enumerate(((-0.3, -0.05, 12, 0), (0.12, 0.08, -30, 0), (0.0, -0.1, 70, 8)), 1):
        z = 0.78 + (0.11 if tilt else 0.0)
        b = lib.box(f"brick_{i}", (0.28, 0.135, 0.09), (x, y, z), mat="terracotta", bevel=0.012,
                    rot=(tilt, 0, yaw))
        lib.dyn(b, mass=1.5, shape="box")
    done("brick_stack", views=("iso", "front", "top"))


def mound(name, across, tall, mat, seed=0):
    """A heap of loose stuff: a sphere remapped to a rounded cone, its lower half flattened under the ground."""
    import bmesh
    random.seed(seed)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=0.5)
    for v in bm.verts:
        x, y, z = v.co
        r = min(1.0, math.hypot(x, y) / 0.5)
        if z < 1e-4:
            v.co = (x * across * 1.03, y * across * 0.93, -0.1)
        else:
            jitter = 1 + random.uniform(-0.04, 0.04) * r
            v.co = (x * across * jitter, y * across * 0.9 * jitter, tall * (1 - r ** 1.5) + 0.02 * (1 - r))
    return lib._mesh(name, bm, (0, 0, 0), (0, 0, 0), None, 0, mat, None, {}, hard_angle=180)


def pile(name, across, tall, mats, seed, lumps=9):
    """A heap: a mound plus lumps on its flanks, and a hull collider."""
    ps = [mound("heap", across, tall, mats[0], seed)]
    random.seed(seed)
    for i in range(lumps):
        a = random.uniform(0, 2 * math.pi)
        r = random.uniform(0.2, 0.42) * across
        s = random.uniform(0.18, 0.3) * across * (9 / lumps) ** 0.5
        h = tall * (1 - (r / (0.5 * across)) ** 1.5)
        ps.append(lib.blob("lump", (s, s * 0.9, s * 0.4), (r * math.cos(a), r * 0.9 * math.sin(a), h - s * 0.22),
                           mat=mats[i % len(mats)], segments=8, rings=5))
    o = lib.join(ps, name)
    hull = lib.cyl("pile_hull", across * 0.5, tall + 0.1, (0, 0, -0.1), sides=10, radius_top=across * 0.12,
                   bevel=0, mat=None)
    lib.collider(hull, "hull")
    return o


def build_sand_pile():
    start("sand_pile")
    pile("heap", 2.2, 0.8, ["sand"], 11, lumps=4)
    ps = []
    # a shovel stuck in it, leaning back
    ps.append(lib.tube("shaft", [(0.15, -0.1, 0.45), (0.45, 0.15, 1.5)], 0.022, sides=6, mat="wood_light"))
    ps.append(lib.tube("grip", [(0.42, 0.12, 1.5), (0.48, 0.18, 1.5)], 0.025, sides=6, mat="plastic_black"))
    ps.append(lib.box("blade", (0.24, 0.03, 0.3), (0.12, -0.13, 0.3), rot=(-15, -16, 40), mat="asphalt", bevel=0.01))
    # a round sieve leaning on the heap's front-left
    sx, sy = -0.75, -0.72
    ring = [(0.32 * math.cos(a * math.pi / 8), 0, 0.32 * math.sin(a * math.pi / 8)) for a in range(17)]
    sieve = [lib.tube("sieve_rim", ring, 0.035, sides=6, mat="tin"),
             lib.cyl("sieve_mesh", 0.3, 0.012, (0, 0.0, 0), rot=(90, 0, 0), anchor="center", sides=16,
                     mat="steel", bevel=0)]
    s = lib.join(sieve, "sieve_p")
    s.location, s.rotation_euler = (sx, sy, 0.15), (math.radians(-30), 0, math.radians(35))
    ps.append(s)
    lib.join(ps, "tools")
    done("sand_pile", views=("iso", "front", "top"))


def build_gravel_pile():
    start("gravel_pile")
    pile("heap", 1.8, 0.7, ["concrete", "slate", "pavement"], 23, lumps=16)
    # chips: a scatter of small stones round the foot
    random.seed(29)
    ps = []
    for i in range(16):
        a = random.uniform(0, 2 * math.pi)
        r = random.uniform(0.85, 1.05)
        ps.append(lib.blob("chip", (0.08, 0.07, 0.05), (r * math.cos(a), r * 0.9 * math.sin(a), -0.02),
                           mat=("concrete", "slate", "pavement")[i % 3], segments=5, rings=3))
    ps.append(tasla_mesh("pan", (0.9, -0.6, -0.03), (0, -35, 30)))  # leaning on the heap
    lib.join(ps, "bits")
    done("gravel_pile", views=("iso", "front", "top"))


def build_site_fence():
    start("site_fence")
    ps = []

    def sheet(x0, x1, z0, h, y, m, lean=0.0):
        n = int((x1 - x0) / 0.025)
        front = [(x0 + i * (x1 - x0) / n, y + 0.025 * math.sin(i * (x1 - x0) / n * 2 * math.pi / 0.15))
                 for i in range(n + 1)]
        back = [(x, yy + 0.02) for x, yy in reversed(front)]
        o = lib.extrude("sheet", front + back, h, (0, 0, z0), bevel=0, mat=m)
        o.rotation_euler = (math.radians(lean), 0, 0)
        return o

    ps.append(sheet(-1.5, 0.02, -0.15, 1.95, -0.05, "paint_body", 1.2))
    ps.append(sheet(-0.02, 1.5, -0.2, 1.9, -0.03, "paint_body", -1.0))
    ps.append(sheet(0.3, 1.1, -0.15, 0.3, -0.085, "rust"))  # rust along the bottom of one sheet
    # bamboo posts behind, two rails, rope lashings
    for x in (-1.45, 0.0, 1.45):
        ps.append(lib.tube("post", [(x, 0.07, -0.6), (x + 0.02, 0.07, 1.98)], 0.045, sides=6, mat="bamboo"))
        for z in (0.35, 1.55):
            ps.append(lib.blob("lash", (0.1, 0.1, 0.08), (x, 0.06, z), mat="wood_dark", anchor="center",
                               segments=6, rings=4))
    for z in (0.35, 1.55):
        ps.append(lib.tube("rail", [(-1.5, 0.12, z), (1.5, 0.12, z + 0.03)], 0.035, sides=6, mat="bamboo"))
    lib.join(ps, "body")
    col("fence", -1.5, 1.5, -0.1, 0.14, -0.6, 1.9)
    done("site_fence", views=("iso", "front", "back"))


def build_mixer():
    start("mixer")
    ps = []
    Y = "paint_body"
    # chassis, axle and two wheels at the +X end, tow bar and stand at the -X end
    ps.append(lib.box("chassis", (1.1, 0.5, 0.14), (0.05, 0, 0.36), mat=Y, bevel=0.03))
    ps.append(lib.tube("axle", [(0.3, -0.5, 0.25), (0.3, 0.5, 0.25)], 0.03, sides=6, mat="steel"))
    for y in (-0.5, 0.5):
        ps.append(lib.cyl("tyre", 0.28, 0.14, (0.3, y, 0.25), rot=(90, 0, 0), anchor="center", sides=12,
                          mat="plastic_black", bevel=0.04))
        ps.append(lib.cyl("hub", 0.13, 0.16, (0.3, y, 0.25), rot=(90, 0, 0), anchor="center", sides=10,
                          mat="steel", bevel=0.02))
        ps.append(lib.blob("guard", (0.66, 0.2, 0.3), (0.3, y, 0.5), mat=Y, anchor="center", segments=8, rings=4))
    ps.append(lib.tube("towbar", [(-0.45, 0, 0.42), (-0.85, 0, 0.42)], 0.04, sides=6, mat=Y))
    ps.append(lib.tube("tow_eye", [(-0.85, -0.05, 0.42), (-0.9, 0, 0.42), (-0.85, 0.05, 0.42)], 0.025, sides=4,
                       mat="steel"))
    ps.append(lib.tube("stand", [(-0.7, 0, 0.42), (-0.7, 0, -0.05)], 0.035, sides=6, mat="steel"))
    ps.append(lib.box("foot", (0.16, 0.16, 0.04), (-0.7, 0, -0.06), mat="steel", bevel=0))
    # yoke holding the drum, the tilting hand wheel on the -Y side
    for y in (-0.5, 0.5):
        ps.append(lib.box("yoke", (0.1, 0.07, 0.62), (-0.05, y, 0.42), mat=Y, bevel=0.02))
    ring = [(-0.05 + 0.2 * math.cos(a * math.pi / 6), -0.66, 0.95 + 0.2 * math.sin(a * math.pi / 6))
            for a in range(13)]
    ps.append(lib.tube("handwheel", ring, 0.022, sides=6, mat="plastic_black"))
    ps.append(lib.tube("hw_axle", [(-0.05, -0.53, 0.95), (-0.05, -0.66, 0.95)], 0.025, sides=6, mat="steel"))
    for a in (0, 120, 240):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        ps.append(lib.tube("spoke", [(-0.05, -0.66, 0.95), (-0.05 + 0.2 * c, -0.66, 0.95 + 0.2 * s)], 0.012,
                           sides=4, mat="plastic_black"))
    # engine box with its exhaust over the wheels
    ps.append(lib.box("engine", (0.34, 0.36, 0.3), (0.42, 0, 0.5), mat="auto_green", bevel=0.03))
    ps.append(lib.box("fins", (0.3, 0.38, 0.04), (0.42, 0, 0.74), mat="steel", bevel=0))
    ps.append(lib.tube("exhaust", [(0.52, 0.12, 0.8), (0.52, 0.12, 1.02), (0.6, 0.12, 1.08)], 0.025, sides=6,
                       mat="plastic_black"))
    lib.join(ps, "body")

    # the drum: built around its own axis (local Z), then tilted with the mouth up towards -X
    d = [lib.cyl("bottom", 0.25, 0.32, (0, 0, -0.5), sides=16, radius_top=0.45, mat=Y, bevel=0.02),
         lib.cyl("belly", 0.45, 0.3, (0, 0, -0.18), sides=16, mat=Y, bevel=0.02),
         lib.cyl("gear", 0.49, 0.08, (0, 0, -0.06), sides=16, mat="plastic_black", bevel=0.02),
         lib.cyl("top", 0.45, 0.42, (0, 0, 0.12), sides=16, radius_top=0.26, mat=Y, bevel=0.02),
         lib.cyl("lip", 0.27, 0.06, (0, 0, 0.53), sides=16, mat="cloth_red", bevel=0.015),
         lib.cyl("mouth", 0.22, 0.02, (0, 0, 0.58), sides=16, mat="plastic_black", bevel=0)]
    for a in range(0, 360, 90):  # weld seams on the cone, so the spin reads
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        d.append(lib.tube("seam", [(0.45 * c, 0.45 * s, 0.13), (0.27 * c, 0.27 * s, 0.53)], 0.012, sides=4,
                          mat="cloth_red"))
    drum = lib.join(d, "drum")
    drum.location, drum.rotation_euler = (-0.05, 0, 0.95), (0, math.radians(-50), 0)
    col("chassis", -0.6, 0.65, -0.65, 0.65, -0.05, 0.62)
    col("drum", -0.65, 0.5, -0.55, 0.55, 0.62, 1.45)
    done("mixer", views=("iso", "front", "side", "top"))


def hull_mesh(name, pts, mat):
    """Convex hull of the points as a mesh (mat None: for a collider)."""
    import bmesh
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in pts]
    bmesh.ops.convex_hull(bm, input=vs)
    return lib._mesh(name, bm, (0, 0, 0), (0, 0, 0), None, 0, mat, None, {})


def bars(bucket, x, y, z0, z1, half=0.08):
    """Four starter bars standing out of a column top, splayed a little."""
    for dx in (-half, half):
        for dy in (-half, half):
            add(bucket, lib.tube("bar", [(x + dx, y + dy, z0), (x + dx * 1.3, y + dy * 1.3, z1 - 0.12),
                                         (x + dx * 1.7, y + dy * 1.5, z1)], 0.018, sides=4, mat="rust"))


def build_plot_slab():
    start("plot_slab")
    X, Y, W = 2.55, 2.05, 0.25  # beam outline (outer half sizes) and beam width
    # beams on three sides; the back is still a dug trench
    for x0, x1, y0, y1 in ((-X, X, -Y, -Y + W), (-X, -X + W, -Y, Y), (X - W, X, -Y, Y)):
        bx("plot", x0, x1, y0, y1, -0.8, 0.05, "concrete", 0.03)
        col("beam", x0, x1, y0, y1, -0.8, 0.05)
    # floor of trodden dirt inside, the trench along the back
    bx("plot", -X + W, X - W, -Y + W, 1.55, -0.8, -0.02, "dirt", 0)
    col("floor", -X + W, X - W, -Y + W, 1.55, -0.8, -0.02)
    bx("plot", -X + W, X - W, 1.55, Y, -0.8, -0.16, "wood_dark", 0)
    col("trench", -X + W, X - W, 1.55, Y, -0.8, -0.16)
    # berms of dug-out earth round the outside, walkable slopes (45 degrees) down to the true ground
    D, Z0, Z1 = 0.45, 0.0, -0.45
    sides = {
        "front": [(-X, -Y, Z0), (X, -Y, Z0), (-X - D, -Y - D, Z1), (X + D, -Y - D, Z1), (-X, -Y, Z1), (X, -Y, Z1)],
        "back": [(-X, Y, Z0), (X, Y, Z0), (-X - D, Y + D, Z1), (X + D, Y + D, Z1), (-X, Y, Z1), (X, Y, Z1)],
        "left": [(-X, -Y, Z0), (-X, Y, Z0), (-X - D, -Y - D, Z1), (-X - D, Y + D, Z1), (-X, -Y, Z1), (-X, Y, Z1)],
        "right": [(X, -Y, Z0), (X, Y, Z0), (X + D, -Y - D, Z1), (X + D, Y + D, Z1), (X, -Y, Z1), (X, Y, Z1)]}
    for side, pts in sides.items():
        add("plot", hull_mesh("berm", [(x, y, z) for x, y, z in pts] + [(x, y, -0.8) for x, y, z in pts if z == Z1],
                           "dirt"))
        lib.collider(hull_mesh("col_berm_" + side, pts, None), "hull")
    # four column stubs at the corners with starter bars
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (X - 0.13), sy * (Y - 0.13)
            bx("plot", x - 0.17, x + 0.17, y - 0.17, y + 0.17, -0.8, 0.6, "concrete", 0.03)
            col("stub", x - 0.17, x + 0.17, y - 0.17, y + 0.17, -0.8, 0.6)
            bars("plot", x, y, 0.55, 1.0)
    # a cured corner of slab with a sand bund and a puddle of curing water
    cx0, cx1, cy0, cy1 = -X + W + 0.02, -0.5, -Y + W + 0.02, -0.35
    bx("plot", cx0, cx1, cy0, cy1, -0.3, 0.14, "concrete", 0.02)
    col("slab", cx0, cx1, cy0, cy1, -0.3, 0.14)
    for x0, x1, y0, y1 in ((cx0 + 0.05, cx1 - 0.05, cy1 - 0.12, cy1 - 0.04), (cx1 - 0.12, cx1 - 0.04, cy0 + 0.05, cy1 - 0.05)):
        add("plot", lib.blob("bund", (x1 - x0, y1 - y0, 0.08), ((x0 + x1) / 2, (y0 + y1) / 2, 0.12), mat="sand",
                          segments=8, rings=4))
    bx("plot", -1.85, -0.85, -1.5, -0.8, 0.14, 0.15, "glass", 0)  # a puddle of curing water
    # pegs at the corners and string lines; two over the trench
    for sx in (-1, 1):
        for sy in (-1, 1):
            px, py = sx * (X + D + 0.1), sy * (Y + D + 0.1)
            gz = -(px * px + py * py) / 56
            bx("plot", px - 0.03, px + 0.03, py - 0.03, py + 0.03, gz - 0.15, gz + 0.35, "wood_light", 0)
    for (ax, ay), (bx_, by) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
        a = (ax * (X + D + 0.1), ay * (Y + D + 0.1))
        b = (bx_ * (X + D + 0.1), by * (Y + D + 0.1))
        za = -(a[0] ** 2 + a[1] ** 2) / 56 + 0.3
        zb = -(b[0] ** 2 + b[1] ** 2) / 56 + 0.3
        add("plot", lib.tube("string", lib.sag((*a, za), (*b, zb), 0.04, 4), 0.008, sides=4, mat="cream"))
    for x in (-X - 0.2, X + 0.2):
        bx("plot", x - 0.03, x + 0.03, 1.8 - 0.03, 1.8 + 0.03, -0.35, 0.4, "wood_light", 0)
    add("plot", lib.tube("string", [(-X - 0.2, 1.8, 0.35), (X + 0.2, 1.8, 0.35)], 0.008, sides=4, mat="cloth_red"))
    # a pickaxe left in the trench
    add("plot", lib.tube("pick_handle", [(-0.6, 1.75, -0.12), (0.3, 1.85, 0.05)], 0.022, sides=6, mat="wood_light"))
    add("plot", lib.tube("pick_head", [(0.25, 1.6, 0.12), (0.3, 1.85, 0.06), (0.36, 2.05, -0.06)], 0.025, sides=4,
                      mat="asphalt"))
    flush([("plot", {})])
    done("plot_slab", views=("iso", "front", "top"))


# ================================================================ the frame house and its hoist

XS, YS = (-3.85, 0.0, 3.85), (-3.35, 0.0, 3.35)  # column centres; footprint x -4..4, y -3.5..3.5
CAGE = (4.68, 1.5)  # hoist cage floor centre; cage x 4.03..5.33 (3 cm from the slab edge), y 0.85..2.15
MAST = (5.40, 5.85, 1.275, 1.725)  # x0, x1, y0, y1 of the lattice mast
STOPS = (0.10, 3.10, 6.10)
FRAME_BUCKETS = [("frame_f0", dict(floor=0)), ("frame_f0_cut", dict(floor=0, hide_in="s0")),
                 ("frame_f1", dict(floor=1)), ("frame_f1_cut", dict(floor=1, hide_in="s1")),
                 ("frame_f2", dict(floor=2)), ("frame_f2_cut", dict(floor=2, hide_in="s2")), ("site_out", {})]
STUB = 0.12
KERB = 0.4  # edge kerb height on floors 1 and 2


def ground(x, y):
    return -(x * x + y * y) / 56


def brickwall(f, cut, name, x0, x1, y0, y1, z0, z1):
    """Raw brick infill with mortar lines; with a cut bucket it hides above a stub."""
    for b, za, zb in ((f, z0, z0 + STUB), (cut, z0 + STUB, z1)) if cut else ((f, z0, z1),):
        bx(b, x0, x1, y0, y1, za, zb, "terracotta", 0.02)
        z = z0 + 0.25
        while z < zb - 0.05:
            if z > za + 0.03:  # mortar beds proud on both faces
                bx(b, x0 - 0.006, x1 + 0.006, y0 - 0.006, y1 + 0.006, z, z + 0.022, "cream", 0)
            z += 0.25
    col(name, x0, x1, y0, y1, z0, z1)


def hoist_gate(i, z0, h):
    """Folding steel gate at the slab edge, closed; the engine folds it towards +Y."""
    x, y0, y1 = 3.94, 0.9, 2.1
    ps = []
    for k in range(9):
        y = y0 + 0.04 + k * (y1 - y0 - 0.08) / 8
        ps.append(bx(None, x - 0.02, x + 0.02, y - 0.015, y + 0.015, z0 + 0.03, z0 + h - 0.02, "steel", 0))
    for zz in (z0 + 0.02, z0 + h / 2, z0 + h - 0.05):
        ps.append(bx(None, x - 0.03, x + 0.03, y0, y1, zz, zz + 0.05, "auto_yellow", 0))
    pts = [(x, y0 + 0.04 + k * (y1 - y0 - 0.08) / 8, z0 + (0.15 if k % 2 == 0 else h / 2 - 0.08)) for k in range(9)]
    ps.append(lib.tube("lattice", pts, 0.012, sides=4, mat="steel"))
    ps.append(bx(None, x - 0.06, x + 0.06, y1 - 0.12, y1 - 0.04, z0 + h * 0.45, z0 + h * 0.45 + 0.14,
                 "plastic_black", 0))
    g = lib.join(ps, f"lift_gate_{i}", floor=i)
    lib.origin_to_center(g)
    c = col(f"lift_gate_{i}", x - 0.04, x + 0.04, y0, y1, z0, z0 + h)
    lib.set_parent(c, g)
    return g


def build_cabin():
    cabin = lib.empty("lift_cabin", (CAGE[0], CAGE[1], STOPS[-1]), stops=",".join(f"{z:.2f}" for z in STOPS))
    P = dict(parent=cabin)
    ps = [lib.box("floor", (1.3, 1.3, 0.08), (0, 0, -0.08), mat="slate", bevel=0.02, **P)]
    for k in range(5):  # chequer strips on the floor plate
        ps.append(lib.box("tread", (1.14, 0.04, 0.012), (0, -0.5 + k * 0.25, 0), mat="steel", bevel=0, **P))
    for sx in (-1, 1):
        for sy in (-1, 1):
            ps.append(lib.box("post", (0.06, 0.06, 2.1), (sx * 0.62, sy * 0.62, 0), mat="auto_yellow", bevel=0, **P))
    # top frame on all four sides, mid rails and kick plates on the three closed sides (+Y, -Y, +X)
    for (sx, sy, lx, ly) in ((0, 1, 1.3, 0.06), (0, -1, 1.3, 0.06), (1, 0, 0.06, 1.3), (-1, 0, 0.06, 1.3)):
        ps.append(lib.box("top", (lx, ly, 0.07), (sx * 0.62, sy * 0.62, 2.07), mat="auto_yellow", bevel=0, **P))
        if sx >= 0:
            ps.append(lib.box("mid", (lx, ly, 0.05), (sx * 0.62, sy * 0.62, 1.05), mat="auto_yellow", bevel=0, **P))
            ps.append(lib.box("kick", (lx, ly, 0.25), (sx * 0.62, sy * 0.62, 0), mat="tin", bevel=0, **P))
            for k in range(1, 8):  # mesh: verticals
                u = -0.65 + k * 1.3 / 8
                loc = (u, sy * 0.62, 0.25) if sx == 0 else (0.62, u, 0.25)
                ps.append(lib.box("wire", (0.02, 0.02, 1.82), loc, mat="steel", bevel=0, **P))
            for z in (0.55, 0.8, 1.3, 1.55, 1.8):  # and horizontals
                size = (1.24, 0.02, 0.02) if sx == 0 else (0.02, 1.24, 0.02)
                ps.append(lib.box("wire", size, (sx * 0.62, sy * 0.62, z), mat="steel", bevel=0, **P))
    # roof bar across the top with the lifting eye; guide shoes riding the mast
    ps.append(lib.box("roofbar", (0.1, 1.3, 0.1), (0, 0, 2.1), mat="auto_yellow", bevel=0.02, **P))
    ps.append(lib.tube("eye", [(0.0, -0.08, 2.2), (0.0, -0.08, 2.3), (0, 0.08, 2.3), (0, 0.08, 2.2)], 0.025, sides=4,
                       mat="steel", **P))
    ps.append(lib.tube("rope", [(0, 0, 2.3), (0.05, 0, 2.75)], 0.018, sides=4, mat="plastic_black", **P))
    # Cut away only the overhead rigging while looking straight down into the cage.
    lib.join(ps[-3:], "hoist_roof", parent=cabin)
    del ps[-3:]
    for z in (0.25, 1.75):
        for y in (-0.25, 0.25):
            ps.append(lib.box("shoe", (0.08, 0.12, 0.25), (0.69, y, z), mat="auto_yellow", bevel=0, **P))
    lib.join(ps, "cage", parent=cabin)
    for nm, size, loc in (("floor", (1.3, 1.3, 0.08), (0, 0, -0.08)), ("n", (1.3, 0.06, 2.1), (0, 0.62, 0)),
                          ("s", (1.3, 0.06, 2.1), (0, -0.62, 0)), ("e", (0.06, 1.3, 2.1), (0.62, 0, 0))):
        lib.collider_box("cage_" + nm, size, loc, parent=cabin)
    return cabin


def build_mast():
    O = "site_out"
    x0, x1, y0, y1 = MAST
    zb, zt = -0.8, 9.0
    bx(O, x0 - 0.2, x1 + 0.2, y0 - 0.25, y1 + 0.25, -1.0, -0.48, "concrete", 0.03)  # base pad
    corners = ((x0, y0), (x1, y0), (x1, y1), (x0, y1))
    for x, y in corners:
        add(O, lib.tube("chord", [(x, y, zb), (x, y, zt)], 0.035, sides=6, mat="auto_yellow"))
    n = int((zt - zb) / 0.6)
    for (ax, ay), (bx_, by) in zip(corners, corners[1:] + corners[:1]):
        pts = [((ax, bx_)[k % 2], (ay, by)[k % 2], zb + k * (zt - zb) / n) for k in range(n + 1)]
        add(O, lib.tube("lace", pts, 0.016, sides=4, mat="auto_yellow"))
    # head: a cathead with the sheave the rope runs over
    bx(O, x0 - 0.1, x1 + 0.1, y0 - 0.1, y1 + 0.1, zt, zt + 0.12, "auto_yellow", 0.02)
    boom = bx(None, x0 - 0.9, x1, 1.44, 1.56, zt + 0.12, zt + 0.24, "auto_yellow", 0.02)
    sheave = lib.cyl("sheave", 0.16, 0.06, (x0 - 0.7, 1.5, zt + 0.1), rot=(90, 0, 0), anchor="center", sides=12,
                     mat="plastic_black", bevel=0.01)
    lib.join([boom, sheave], "hoist_boom")
    # wall ties to the slab edges, routed round the cage's path
    for z in (2.8, 5.8):
        add(O, lib.tube("tie", [(5.62, y0, z), (5.62, 0.6, z), (3.95, 0.6, z)], 0.03, sides=6, mat="auto_yellow"))
    # winch at the foot, its rope up the mast
    bx(O, 5.3, 5.95, 1.95, 2.55, -0.85, 0.3, "auto_green", 0.03)
    add(O, lib.cyl("drum", 0.16, 0.5, (5.62, 2.25, 0.46), rot=(0, 90, 0), anchor="center", sides=12, mat="steel",
                   bevel=0.01))
    add(O, lib.tube("winch_rope", [(5.62, 2.1, 0.55), (5.62, 1.5, 2.0), (5.62, 1.5, zt)], 0.014, sides=4,
                    mat="plastic_black"))
    # the hoist's notice board on the mast's front face
    bx(O, x0 - 0.04, x1 + 0.04, y0 - 0.05, y0 - 0.01, 1.22, 1.62, "slate", 0.01)
    lib.sign("hoist", (0.5, 0.3), ((x0 + x1) / 2, y0 - 0.055, 1.42), mat="cream")
    col("mast", x0, x1, y0, y1, -0.8, zt)
    col("winch", 5.3, 5.95, 1.95, 2.55, -0.6, 0.62)


def build_site_frame():
    start("site_frame", kind="building")
    random.seed(17)
    # ------------------------------------------------ plinth, columns, slabs, beams
    bx("frame_f0", -4.1, 4.1, -3.6, 3.6, -1.4, 0.10, "concrete", 0.04)
    col("ground", -4.1, 4.1, -3.6, 3.6, -1.4, 0.10)
    for f, (z0, z1) in enumerate(((0.10, 2.95), (3.10, 5.95))):
        for x in XS:
            for y in YS:
                bx(f"frame_f{f}", x - 0.15, x + 0.15, y - 0.15, y + 0.15, z0, z1, "concrete", 0)
                col(f"column{f}", x - 0.15, x + 0.15, y - 0.15, y + 0.15, z0, z1)
    for f, z in ((1, 3.10), (2, 6.10)):
        b = f"frame_f{f}"
        rects = [(-4, 4, -3.5, 3.5)] if f == 2 else [(-4, 4, -3.5, 2.05), (-4, -0.65, 2.05, 3.5),
                                                     (1.85, 4, 2.05, 3.5), (-0.65, 1.85, 3.15, 3.5)]
        for x0, x1, y0, y1 in rects:
            bx(b, x0, x1, y0, y1, z - 0.15, z, "concrete", 0.02)
            col(f"slab{f}", x0, x1, y0, y1, z - 0.2, z)
        for y in YS:
            bx(b, -4.0, 4.0, y - 0.13, y + 0.13, z - 0.45, z - 0.15, "concrete", 0)
        for x in XS:
            bx(b, x - 0.13, x + 0.13, -3.5, 2.05 if f == 1 and x == 0 else 3.5, z - 0.45, z - 0.15, "concrete", 0)
        # kerb stubs along the slab edges, open at the hoist gate
        for x0, x1, y0, y1 in ((-3.98, 3.98, -3.48, -3.38), (-3.98, 3.98, 3.38, 3.48), (-3.98, -3.88, -3.38, 3.38),
                               (3.88, 3.98, -3.38, 0.85), (3.88, 3.98, 2.15, 3.38)):  # inset: no shared faces
            bx(b, x0, x1, y0, y1, z - 0.02, z + KERB, "pavement", 0)
            col(f"kerb{f}", x0, x1, y0, y1, z - 0.02, z + KERB)  # taller than the cat's autostep (0.22): a real edge
        # shuttering stains: a few darker patches on the slab top
        for _ in range(3):
            px, py = random.uniform(-3, 3), random.uniform(-2.8, 1.8)
            w, d = random.uniform(0.3, 0.6), random.uniform(0.25, 0.45)
            bx(b, px - w, px + w, py - d, py + d, z, z + 0.006, "pavement", 0)

    # Cast treads over one continuous ramp, open landings at both ends.
    length = math.hypot(4.5, 3)
    angle = -math.degrees(math.atan2(3, 4.5))
    for i in range(18):
        x = -2.65 + i * 0.25
        bx("frame_f0", x, x + 0.25, 2.08, 3.12, 0.1, 0.1 + (i + 1) / 6, "concrete", 0.009)
        if i:
            col("stair_base", x, x + 0.25, 2.08, 3.12, 0.1, 0.1 + i / 6 - 0.06)
    lib.collider_box("stair", (length, 1.04, 0.18),
                     (-0.4 + 0.27 / length, 2.6, 1.6 - 0.405 / length),
                     rot=(0, angle, 0), anchor="center")
    for y in (2.08, 3.12):
        for i in range(4):
            x, h = -2.65 + i * 1.5, 0.1 + i
            bamboo("frame_f0", (x, y, h), (x, y, h + 0.85), 0.03)
        bamboo("frame_f0", (-2.65, y, 0.95), (1.85, y, 3.95), 0.035)
        lib.collider_box("handrail_in" if y < 2.6 else "handrail_out", (length, 0.07, 0.8), (-0.4, y, 2.05),
                         rot=(0, angle, 0), anchor="center")
    for a, b in [((-0.65, 2.05), (1.85, 2.05)), ((-0.65, 2.05), (-0.65, 3.15))]:
        bamboo("frame_f1", (*a, 3.1), (*a, 4.0))
        bamboo("frame_f1", (*b, 3.1), (*b, 4.0))
        for z in (3.5, 4.0):
            bamboo("frame_f1", (*a, z), (*b, z), 0.035)
    col("hole_rail", -0.7, 1.85, 2.0, 2.07, 3.1, 4.0)
    col("hole_rail", -0.7, -0.63, 2.05, 3.15, 3.1, 4.0)

    # ------------------------------------------------ brick infill on the ground floor
    brickwall("frame_f0", None, "wall_back", 0.15, 1.4, 3.25, 3.45, 0.10, 2.65)  # back right, with a window hole
    brickwall("frame_f0", None, "wall_back", 2.5, 3.7, 3.25, 3.45, 0.10, 2.65)
    brickwall("frame_f0", None, "wall_back", 1.4, 2.5, 3.25, 3.45, 0.10, 0.95)
    brickwall("frame_f0", None, "wall_back", 1.4, 2.5, 3.25, 3.45, 1.95, 2.65)
    bx("frame_f0", 1.35, 2.55, 3.21, 3.49, 1.93, 2.04, "concrete", 0)  # lintel
    for x0, x1, top in ((-3.7, -2.7, 1.6), (-2.7, -1.6, 1.1), (-1.6, -0.15, 0.6)):  # back left, half built, stepped
        brickwall("frame_f0", None, "wall_backl", x0, x1, 3.25, 3.45, 0.10, top)
    brickwall("frame_f0", "frame_f0_cut", "wall_front", -3.7, -0.15, -3.45, -3.25, 0.10, 0.36)  # three courses
    for y0, y1, top in ((-3.2, -2.0, 1.35), (-2.0, -0.9, 0.85), (-0.9, -0.15, 0.6)):  # +X side, stepped down
        brickwall("frame_f0", "frame_f0_cut", "wall_east", 3.75, 3.95, y0, y1, 0.10, top)
    # a heap of bricks by the east wall and a mortar tasla
    for k in range(26):
        layer = k // 9
        x = 2.2 + random.uniform(-0.45, 0.45) * (1 - 0.3 * layer)
        y = -1.6 + random.uniform(-0.35, 0.35) * (1 - 0.3 * layer)
        bx("frame_f0", x - 0.12, x + 0.12, y - 0.055, y + 0.055, 0.10 + layer * 0.08, 0.18 + layer * 0.08,
           "terracotta" if k % 5 else "cloth_red", 0, rot=(0, random.uniform(-6, 6), random.uniform(0, 180)))
    col("bricks", 1.7, 2.7, -2.0, -1.2, 0.10, 0.36)
    add("frame_f0", tasla_mesh("pan", (1.35, -1.1, 0.10), (0, 0, 20)))

    # ------------------------------------------------ props under the roof slab, shuttering planks
    for x in (-1.9, 1.9):
        for y in (-1.7, 1.7):
            add("frame_f1", lib.tube("prop", [(x, y, 3.12), (x, y, 5.82)], 0.035, sides=6, mat="steel"))
            add("frame_f1", lib.tube("prop_in", [(x, y, 4.4), (x, y, 4.75)], 0.05, sides=6, mat="cloth_red"))
            bx("frame_f1", x - 0.12, x + 0.12, y - 0.12, y + 0.12, 3.10, 3.13, "steel", 0)
            bx("frame_f1", x - 0.4, x + 0.4, y - 0.06, y + 0.06, 5.83, 5.95, "wood_light", 0)
            col("prop", x - 0.06, x + 0.06, y - 0.06, y + 0.06, 3.10, 5.95)
    for k in range(5):  # a stack of shuttering planks on the first floor
        bx("frame_f1", 1.0, 3.2, -2.9 + k * 0.01, -2.6 + k * 0.01, 3.10 + k * 0.04, 3.14 + k * 0.04,
           "wood_light" if k % 2 else "wood_dark", 0, rot=(0, 0, k * 2))
    col("planks", 1.0, 3.2, -2.9, -2.55, 3.10, 3.30)

    # ------------------------------------------------ roof deck: starter bars, bottles, odds and ends
    for x in XS:
        for y in YS:
            bars("frame_f2", x, y, 6.05, 6.85)
    for x, y in ((-3.85, -3.35), (0.0, -3.35), (3.85, 3.35)):  # upturned bottles on a few bars
        add("frame_f2", lib.cyl("bottle", 0.055, 0.2, (x + 0.12, y + 0.12, 6.78), sides=8, mat="leaf_dark",
                                bevel=0.015))
        add("frame_f2", lib.cone("neck", 0.04, 0.1, (x + 0.12, y + 0.12, 6.80), rot=(180, 0, 0), sides=8,
                                 mat="leaf_dark", bevel=0))
    for k in range(10):  # bricks carried up and stacked
        bx("frame_f2", -2.6 + (k % 5) * 0.25, -2.38 + (k % 5) * 0.25, 1.0, 1.24, 6.10 + (k // 5) * 0.08,
           6.18 + (k // 5) * 0.08, "terracotta", 0)
    col("roof_bricks", -2.6, -1.35, 1.0, 1.24, 6.10, 6.26)

    # ------------------------------------------------ scaffolding on the front, the net down the west side
    sy = -3.95
    stds = (-3.9, -1.9, 0.1, 2.6, 3.9)
    for x in stds:
        for f, za, zb in ((0, ground(x, sy) - 0.15, 3.0), (1, 3.0, 6.0), (2, 6.0, 7.3)):
            bamboo(f"frame_f{f}_cut", (x, sy, za), (x, sy, zb))
    for z, f in ((1.6, 0), (3.3, 1), (4.8, 1), (6.5, 2), (7.2, 2)):
        bamboo(f"frame_f{f}_cut", (-4.05, sy - 0.06, z), (4.05, sy - 0.06, z), 0.035)
        for x in stds:
            lash(f"frame_f{f}_cut", (x, sy - 0.03, z))
    for x in (-3.9, 0.1, 3.9):  # transoms tied back to the slab edges
        for z, f in ((3.0, 1), (6.0, 2)):
            bamboo(f"frame_f{f}_cut", (x, sy - 0.1, z), (x, -3.35, z), 0.03)
    for (xa, za), (xb, zb), f in (((-3.9, 0.2), (-1.9, 2.9), 0), ((-1.9, 3.1), (0.1, 5.9), 1),
                                  ((2.6, 3.1), (3.9, 5.9), 1), ((0.1, 6.0), (-1.9, 7.2), 2)):
        bamboo(f"frame_f{f}_cut", (xa, sy - 0.08, za), (xb, sy - 0.08, zb), 0.03)
    # walk boards at the first-floor line
    for k in range(2):
        bx("frame_f1_cut", -3.95, 0.15, -4.2 + k * 0.3, -3.92 + k * 0.3, 2.99, 3.05, "wood_light", 0,
           rot=(0, 0, 0.6 - k * 1.2))
    col("board", -3.95, 0.15, -4.2, -3.55, 2.95, 3.05)
    # green safety net hanging down the west side from a bamboo pole at the roof edge
    for k, (ya, yb) in enumerate(((-3.5, -1.1), (-1.15, 1.25), (1.2, 3.5))):
        bx("frame_f1", -4.24, -4.21, ya, yb, 3.15, 6.35, "net_green", 0, rot=(0, (-1.5, 1.0, -0.6)[k], 0))
        bx("frame_f1", -4.25, -4.2, ya + 0.01, yb - 0.01, 6.25, 6.33, "plastic_black", 0)
    bamboo("frame_f1", (-4.25, -3.6, 6.4), (-4.25, 3.6, 6.4))
    for y in (-3.35, 0.0, 3.35):
        bamboo("frame_f1", (-4.0, y, 6.12), (-4.3, y, 6.42), 0.03)

    # ------------------------------------------------ plank ramp up to the ground slab
    gy = -5.4
    gz = ground(1.8, gy) - 0.04
    run, rise = -3.55 - gy, 0.10 - gz
    ang = math.degrees(math.atan2(rise, run))
    nn = (0, -math.sin(math.radians(ang)), math.cos(math.radians(ang)))
    for xc in (1.55, 2.05):
        mid = (xc, (-3.55 + gy) / 2, (0.10 + gz) / 2)
        add("site_out", lib.box("plank", (0.46, math.hypot(run, rise) + 0.1, 0.05),
                                tuple(mid[i] - 0.025 * nn[i] for i in range(3)), rot=(ang, 0, 0), anchor="center",
                                mat="wood_light", bevel=0.01))
    for t in (0.25, 0.5, 0.75):  # cleats
        add("site_out", lib.box("cleat", (1.0, 0.05, 0.035), (1.8, -3.55 - t * run, 0.10 - t * rise), rot=(ang, 0, 0),
                                mat="wood_dark", bevel=0))
    bx("site_out", 1.3, 2.3, -3.95, -3.7, ground(2.3, -3.95) - 0.15, -0.02, "wood_dark", 0.015)  # timber under the top end
    for xa in (1.28, 2.25):  # side boards: the ramp is a solid timber wedge down to the ground, not a bridge
        pts = [(x, y, z) for x in (xa, xa + 0.05) for y, z in ((-3.55, 0.07), (gy, gz - 0.02),
               (gy, ground(1.8, gy) - 0.3), (-3.55, ground(1.8, -3.55) - 0.2))]
        add("site_out", hull_mesh("stringer", pts, "wood_dark"))
    ramp("ramp", 1.3, 2.3, -3.55, 0.10, gy, gz)

    # ------------------------------------------------ site board, the bulb on its pole
    O = "site_out"
    for x in (-3.15, -1.45):
        bx(O, x - 0.05, x + 0.05, -4.8, -4.7, ground(x, -4.75) - 0.25, 2.0, "wood_light", 0.015)
    bx(O, -3.2, -1.4, -4.83, -4.79, 0.88, 2.02, "slate", 0.015)
    lib.sign("site", (1.6, 1.0), (-2.3, -4.84, 1.45), mat="cream")
    col("site_board", -3.25, -1.35, -4.85, -4.65, -0.6, 2.02)
    px, py = -4.45, -4.3
    bamboo(O, (px, py, ground(px, py) - 0.2), (px, py, 3.35), 0.045)
    bamboo(O, (px - 0.05, py, 3.2), (-3.85, py, 3.25), 0.03)
    lash(O, (px, py, 3.2))
    add(O, lib.tube("flex", [(-3.9, py, 3.24), (-3.9, py, 2.92)], 0.01, sides=4, mat="plastic_black"))
    add(O, lib.cyl("holder", 0.035, 0.07, (-3.9, py, 2.85), sides=8, mat="plastic_black", bevel=0))
    lib.blob("glow_bulb", (0.11, 0.11, 0.14), (-3.9, py, 2.79), mat=lib.emit("amber_window"), anchor="center")
    lib.light("site", (-3.9, py, 2.6), "#ffd08a", radius=4.0, intensity=1.0, flicker=1)
    add(O, lib.tube("flex", lib.sag((px, py + 0.05, 3.0), (-4.05, -3.55, 2.7), 0.25), 0.01, sides=4,
                    mat="plastic_black"))
    col("bulb_pole", px - 0.05, px + 0.05, py - 0.05, py + 0.05, -0.8, 3.35)

    # ------------------------------------------------ the hoist
    build_mast()
    build_cabin()
    for i, z in enumerate(STOPS):
        hoist_gate(i, z, 1.1 if i == 2 else 1.9)
        lib.point(f"hoist_{i}", (CAGE[0], CAGE[1], z + 0.35), "lift", "Hoist", 0.9)

    flush(FRAME_BUCKETS)

    # ------------------------------------------------ zones and marks
    lib.zone("gravity", (11.9, 10.6, 10.4), (0.75, -0.5, -1.0), floor=0, kind="gravity")
    # The cage sits beyond the slab. Carry the same room all the way to each stop, including the threshold.
    for i, height in enumerate(STOPS):
        lib.zone(f"hoist_{i}", (1.55, 1.4, 3.0), (4.55, CAGE[1], height), floor=i, kind="room", room=f"s{i}")
    lib.zone("s0", (7.7, 6.7, 3.0), (0, 0, 0.10), floor=0, kind="room", room="s0")
    lib.zone("s1", (7.7, 6.7, 2.55), (0, 0, 3.10), floor=1, kind="room", room="s1")
    lib.zone("s2", (7.8, 6.8, 2.4), (0, 0, 6.10), floor=2, kind="room", room="s2")
    lib.empty("spawn_worker_0", (1.75, -2.3, 0.10))  # rotation 0 faces the front (-Y)
    lib.empty("spawn_worker_1", (-1.2, -3.0, 3.10))

    # ------------------------------------------------ previews
    name = "site_frame"
    print(f"[site] {name}: {tris()} triangles")
    lib.VIEWS["back_iso"] = (-1.0, 1.0, 0.75)
    lib.render_preview(PREV + name, views=("iso", "back_iso", "front", "top"))
    lib.render_preview(PREV + name + "_hoist", views=("iso", "side"), focus=((4.9, 1.5, 4.3), 5.0))
    lib.render_preview(PREV + name + "_cage", views=("iso",), focus=((4.7, 1.5, 7.2), 1.6))
    lib.render_preview(PREV + name + "_gate", views=("iso",), focus=((4.4, 1.5, 1.1), 1.5))
    for room_id, fl in (("s0", 0), ("s1", 1), ("s2", 2)):
        hidden = dollhouse(room_id, fl)
        lib.render_preview(f"{PREV}{name}_doll_{room_id}", views=("iso",), focus=((0.5, -0.3, 3 * fl + 1.2), 5.6))
        for o in hidden:
            o.hide_render = False
    lib.finish(name, previews=False)


def _inherited(o, key):
    while o is not None:
        if key in o.keys():
            return o[key]
        o = o.parent
    return None


def dollhouse(room_id, fl):
    """Hide what the engine's cut-away (CONTRACT 3) hides with the cat in room_id on floor fl."""
    hidden = []
    for o in bpy.context.scene.objects:
        f = _inherited(o, "floor")
        if f is None or o.hide_render:
            continue
        hide_in = str(_inherited(o, "hide_in") or "").split(",")
        if f > fl or (f == fl and (_inherited(o, "cut") == "ceil" or room_id in hide_in)):
            o.hide_render = True
            hidden.append(o)
    return hidden


# ================================================================ the plot preview

PLOT = [("plot_slab", (0, 0, 0), 0), ("sand_pile", (4.4, -0.8, 0), 0), ("gravel_pile", (4.2, 2.0, 0), 0),
        ("cement_bags", (-4.2, -1.4, 0), 10), ("brick_stack", (-4.1, 0.9, 0), 85), ("mixer", (1.2, -3.9, 0), 0),
        ("rebar_bundle", (0.2, 3.5, 0), 3), ("water_drum", (-2.4, -3.4, 0), 0), ("tasla", (2.9, -2.9, 0), 0),
        ("site_fence", (-3.0, 4.6, 0), 180), ("site_fence", (0.0, 4.62, 0), 180), ("site_fence", (3.0, 4.6, 0), 180),
        ("site_fence", (-5.6, 3.1, 0), 90), ("site_fence", (-5.62, 0.1, 0), 90)]


def plot_preview():
    lib.reset()
    for name, loc, yaw in PLOT:
        path = lib._path(f"public/models/{name}.glb")
        if not os.path.exists(path):
            print(f"[site] plot: {name}.glb missing, skipped")
            continue
        before = set(bpy.data.objects)
        mats = set(bpy.data.materials)
        bpy.ops.import_scene.gltf(filepath=path)
        new = [o for o in bpy.data.objects if o not in before]
        for m in set(bpy.data.materials) - mats:
            key = m.name.split(".")[0]
            hex_ = PAINT.get(name, "#888888") if key == "paint_body" else lib.PALETTE.get(key)
            if hex_:
                m.diffuse_color = lib._linear(hex_)
        for o in new:
            if o.name.split(".")[0].startswith(("col_", "zone_")):
                o.hide_render = True
        top = [o for o in new if o.parent is None][0]
        top.location = loc
        top.rotation_euler = (0, 0, math.radians(yaw))
    lib.VIEWS["back_iso"] = (-1.0, 1.0, 0.75)
    lib.render_preview(PREV + "site_plot", views=("iso", "back_iso", "top"))


ASSETS = {"site_frame": build_site_frame, "plot_slab": build_plot_slab, "tasla": build_tasla, "water_drum": build_water_drum, "rebar_bundle": build_rebar_bundle,
          "cement_bags": build_cement_bags, "brick_stack": build_brick_stack, "sand_pile": build_sand_pile,
          "gravel_pile": build_gravel_pile, "site_fence": build_site_fence, "mixer": build_mixer}


def main():
    args = lib.argv()
    names = [a for a in args if a in ASSETS] or ([] if args else list(ASSETS))
    unknown = [a for a in args if a not in ASSETS and a != "plot"]
    if unknown:
        raise ValueError(f"unknown assets {unknown}; known: {list(ASSETS)} and plot")
    for n in names:
        ASSETS[n]()
    if not args or "plot" in args:
        plot_preview()


lib.run(main)
