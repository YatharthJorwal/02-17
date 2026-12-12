"""The weekly mandi: four temporary night-market stalls. Each is a sagging, patched tarpaulin on four bamboo poles
tied with jute, a bare bulb and a price slate hanging from the front bar, and its own goods:
  stall_a  vegetables: sloping table of heaps, a hanging balance, baskets under the table
  stall_b  fruit: stacked crates, a pyramid of oranges, banana bunches, a cut watermelon
  stall_c  cloth and bangles: folded bolts in stripes, dupattas on a rope, a board of bangles
  stall_d  snacks: a chaat counter, a kadhai of pakoras on a stove, plates, a glass case, a kettle
Origin on the ground at the middle of the footprint, open front -Y, nothing more than 1.2 m in front of the origin.
Everything static is ONE mesh node (<stall>_body); fourteen stalls stand at once, so each stays under 5,000 tris.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_bazaar_stalls.py -- [stall_a stall_b stall_c stall_d] [line]
No argument builds all four and the market line-up preview.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh  # noqa: E402
import bpy  # noqa: E402
import lib  # noqa: E402

lib.PALETTE.update({
    "bulb_warm": "#ffd28a",     # the bare bulb
    "jute": "#c4a56a",          # rope and cane
    "orange_fruit": "#f08a24",  # oranges, pumpkin, jalebi
    "melon_red": "#e8475a",     # watermelon flesh
})
CLOTH = {"stall_fish": "#207f91", "stall_a": "#2f6fc0", "stall_b": "#d9662e", "stall_c": "#a8345f", "stall_d": "#3f8f6e"}  # paint_cloth
PREV = "tools/blender/out/previews/"

XP, YP = 1.3, 0.98      # pole positions
XT, YF, YB = 1.42, -1.1, 1.1  # tarp extent (front edge YF)
FRONT_LIMIT = -1.2
BUDGET = 5000


# ---------------------------------------------------------------- shared frame

class Frame:
    def __init__(self, zf, zb, sag, wob, seed):
        self.zf, self.zb, self.sag, self.wob, self.seed = zf, zb, sag, wob, seed

    def z(self, x, y):
        """Top of the tarp at (x, y)."""
        u, v = (x + XT) / (2 * XT), (y - YF) / (YB - YF)
        dip = math.sin(math.pi * u) * math.sin(math.pi * v)
        return (self.zf + (self.zb - self.zf) * v - self.sag * dip
                + self.wob * math.sin(5 * u + self.seed) * math.sin(math.pi * v))

    def bar_z(self, y):
        v = (y - YF) / (YB - YF)
        return self.zf + (self.zb - self.zf) * v - 0.1


def sheet(name, x0, x1, y0, y1, zfn, nx, ny, thick, mat):
    """A grid following zfn(x, y), thickened downward: tarps and patches."""
    bm = bmesh.new()
    vs = [[bm.verts.new((x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny,
                         zfn(x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny))) for i in range(nx + 1)]
          for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
    geom = bmesh.ops.extrude_face_region(bm, geom=list(bm.faces))["geom"]
    bmesh.ops.translate(bm, vec=(0, 0, -thick), verts=[g for g in geom if isinstance(g, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # shortcut: lib has no grid helper and its _mesh finisher is private; fine while lib keeps that signature
    return lib._mesh(name, bm, (0, 0, 0), (0, 0, 0), None, 0, mat, None, {})


def pivoted(name, loc, rot, build):
    """Model parts upright under a temporary pivot, rotate, join, drop the pivot (tapri pattern)."""
    pv = lib.empty(name + "_pivot", loc, rot=rot)
    obj = lib.join(build(pv), name)
    bpy.data.objects.remove(pv)
    return obj


def build_frame(stall, fr, patches, bulb_x, slate_x, flicker):
    # bamboo poles from below ground to just above the tarp, two nodes each, a jute lashing at the top
    for x in (-XP, XP):
        for y in (-YP, YP):
            top = fr.z(x, y) + 0.06
            lib.cyl("pole", 0.042, top + 0.5, (x, y, -0.5), sides=8, bevel=0, mat="wood_light")
            for z in (0.55, 1.45):
                lib.cyl("pole_node", 0.05, 0.035, (x, y, z), sides=8, bevel=0, mat="wood_light")
            lib.cyl("lash", 0.055, 0.09, (x, y, fr.bar_z(y) - 0.04), sides=8, bevel=0, mat="jute")
            lib.tube("rope_tail", [(x, y - 0.05, fr.bar_z(y)), (x + 0.04 * (1 if x > 0 else -1), y - 0.06,
                                   fr.bar_z(y) - 0.3)], 0.012, sides=4, mat="jute")
    # bars: front, back, two sides (the sides follow the slope)
    for y in (-YP, YP):
        lib.tube("bar", [(-XP - 0.08, y, fr.bar_z(y)), (XP + 0.08, y, fr.bar_z(y))], 0.035, sides=6,
                 mat="wood_light")
    for x in (-XP, XP):
        lib.tube("bar_side", [(x, -YP - 0.06, fr.bar_z(-YP)), (x, YP + 0.06, fr.bar_z(YP))], 0.03,
                 sides=6, mat="wood_light")
    # the tarp, sagging between the bars, a pinked flap at the front, patches sewn on top
    sheet("tarp", -XT, XT, YF, YB, fr.z, 8, 6, 0.03, "paint_cloth")
    hem = [(-XT, 0.0), (XT, 0.0)]
    n = 14
    for i in range(n, -1, -1):
        hem.append((-XT + 2 * XT * i / n, -0.15 - (0.06 if i % 2 else 0.0)))
    lib.extrude("tarp_flap", hem, 0.025, (0, YF + 0.0125, fr.zf), plane="xz", bevel=0, mat="paint_cloth")
    for (px, py, w, d, m) in patches:
        sheet("patch", px - w / 2, px + w / 2, py - d / 2, py + d / 2, lambda x, y: fr.z(x, y) + 0.012, 2, 2,
              0.016, m)
    # half curtain at the back
    zb = fr.bar_z(YP)
    lib.box("back_cloth", (2.5, 0.025, zb - 1.0), (0, YP + 0.04, 1.0), bevel=0, mat="paint_cloth")
    # bare bulb on a wire from the front bar
    zbar = fr.bar_z(-YP)
    lib.tube("bulb_wire", [(bulb_x, -YP, zbar), (bulb_x, -YP, 2.0)], 0.01, sides=4, mat="plastic_black")
    lib.cyl("bulb_holder", 0.03, 0.07, (bulb_x, -YP, 1.94), sides=8, bevel=0, mat="plastic_black")
    lib.blob("glow_bulb", (0.1, 0.1, 0.13), (bulb_x, -YP, 1.82), mat=lib.emit("bulb_warm", 3.0), segments=10,
             rings=6)
    lib.light("bulb", (bulb_x, -YP, 1.86), "#ffd28a", radius=3.0, intensity=1.0, flicker=flicker)
    # price slate on two strings
    sz = 1.84
    for dx in (-0.22, 0.22):
        lib.tube("slate_string", [(slate_x + dx, -YP, zbar), (slate_x + dx, -YP - 0.01, sz + 0.2)], 0.008, sides=4,
                 mat="jute")
    lib.box("slate_frame", (0.56, 0.025, 0.41), (slate_x, -YP - 0.01, sz), bevel=0.008, anchor="center",
            mat="wood_dark")
    lib.sign(stall, (0.5, 0.35), (slate_x, -YP - (0.026 if stall == "stall_fish" else 0.034), sz), mat="plastic_black")


def table(x, y, w, d, zfront, zback, legs="wood_dark", top="wood_light", lip=True):
    """Plank table, top sloping up toward the back. Returns surface(y) -> top height, and the slope in degrees."""
    k = (zback - zfront) / d
    yf = y - d / 2

    def surf(yy):
        return zfront + (yy - yf) * k
    ang = math.degrees(math.atan(k))
    lib.box("table_top", (w, d, 0.05), (x, y, surf(y) - 0.025), rot=(ang, 0, 0), anchor="center", bevel=0.012,
            mat=top)
    if lip:
        lib.box("table_lip", (w, 0.04, 0.1), (x, yf + 0.02, surf(yf) - 0.05), bevel=0, mat=top)
    for lx in (x - w / 2 + 0.07, x + w / 2 - 0.07):
        for ly in (yf + 0.06, y + d / 2 - 0.06):
            lib.box("table_leg", (0.06, 0.06, surf(ly) - 0.05 + 0.1), (lx, ly, -0.1), bevel=0, mat=legs)
    lib.box("table_rail", (w - 0.1, 0.04, 0.06), (x, yf + 0.06, 0.25), bevel=0, mat=legs)
    return surf, ang


def heap(rng, cx, cy, surf, ang, size, mound, item, isize, n, seg=(8, 5)):
    """A mound with produce on it: one low blob, n items in a ring and one on top."""
    w, d, h = size
    lib.blob("mound", size, (cx, cy, surf(cy) - 0.03), rot=(ang, 0, 0), mat=mound, segments=10, rings=5)
    for k in range(n):
        if k == n - 1:
            r, a = 0.0, 0.0
        else:
            r, a = 0.62 + rng.uniform(-0.08, 0.08), k * math.tau / (n - 1) + rng.uniform(-0.2, 0.2)
        dx, dy = math.cos(a) * r * w / 2, math.sin(a) * r * d / 2
        z = surf(cy + dy) - 0.03 + h * math.sqrt(max(0.0, 1 - r * r)) - isize[2] * 0.45
        lib.blob("item", isize, (cx + dx, cy + dy, z), rot=(rng.uniform(-15, 15), 0, rng.uniform(0, 180)), mat=item,
                 segments=seg[0], rings=seg[1])


def loose(obj, name, mass, **kw):
    """dyn_<name> exactly: static parts may already hold the plain name, which lib would suffix."""
    obj.name = obj.data.name = "dyn_" + name
    assert obj.name == "dyn_" + name, obj.name
    return lib.dyn(obj, mass, **kw)


def basket(x, y, r, h, fill, z=-0.05):
    lib.cyl("basket", r * 0.82, h, (x, y, z), radius_top=r, sides=10, bevel=0, mat="jute")
    lib.cyl("basket_rim", r + 0.012, 0.03, (x, y, z + h - 0.02), sides=10, bevel=0, mat="wood_light")
    lib.blob("basket_fill", (2 * r - 0.03, 2 * r - 0.03, 0.12), (x, y, z + h - 0.07), mat=fill, segments=10, rings=5)


# ---------------------------------------------------------------- stall_a: vegetables

def build_a(rng, lower=0):
    surf, ang = table(0, -0.45, 2.1, 1.0, 0.74 - lower, 0.92 - lower)
    heap(rng, -0.62, -0.64, surf, ang, (0.5, 0.36, 0.13), "cloth_red", "cloth_red", (0.11, 0.11, 0.095), 8)
    heap(rng, 0.0, -0.62, surf, ang, (0.5, 0.36, 0.12), "plum", "plum", (0.21, 0.09, 0.09), 6)
    heap(rng, 0.62, -0.64, surf, ang, (0.48, 0.34, 0.08), "leaf_dark", "leaf_light", (0.16, 0.035, 0.035), 8,
         seg=(6, 4))
    # pumpkin: three lobes and a stem
    px, py = -0.62, -0.16
    for dx, s in ((-0.07, 0.26), (0.07, 0.26), (0.0, 0.3)):
        lib.blob("pumpkin", (s, 0.3, 0.24), (px + dx, py, surf(py) - 0.02), mat="orange_fruit", segments=10, rings=6)
    lib.cyl("pumpkin_stem", 0.025, 0.06, (px, py, surf(py) + 0.2), sides=6, bevel=0, mat="leaf_dark")
    # two cauliflowers in leaves
    for cx in (0.02, 0.36):
        cy = -0.14 + rng.uniform(-0.03, 0.03)
        lib.blob("cauli_leaf", (0.32, 0.3, 0.13), (cx, cy, surf(cy) - 0.02), rot=(ang, 0, rng.uniform(0, 90)),
                 mat="leaf_light", segments=8, rings=5)
        lib.blob("cauli", (0.22, 0.22, 0.16), (cx, cy, surf(cy) + 0.03), mat="fur_white", segments=10, rings=6)
    heap(rng, 0.78, -0.16, surf, ang, (0.36, 0.3, 0.12), "wall_pink", "wall_pink", (0.1, 0.1, 0.09), 5)
    # hanging balance from the front bar
    bx, by, bz = -0.72, -YP - 0.01, 1.42
    lib.tube("scale_hook", [(bx, by, fr_a.bar_z(-YP)), (bx, by, bz)], 0.009, sides=4, mat="steel")
    lib.tube("scale_beam", [(bx - 0.24, by, bz), (bx + 0.24, by, bz)], 0.016, sides=6, mat="steel")
    lib.cone("scale_needle", 0.02, 0.1, (bx, by, bz), sides=4, bevel=0, mat="steel")
    for sx in (bx - 0.22, bx + 0.22):
        for dy in (-0.07, 0.07):
            lib.tube("scale_cord", [(sx, by, bz), (sx + 0.0, by + dy, bz - 0.26)], 0.006, sides=4, mat="jute")
        lib.cyl("scale_pan", 0.11, 0.03, (sx, by, bz - 0.29), radius_top=0.13, sides=10, bevel=0, mat="tin")
    lib.cyl("scale_weight", 0.04, 0.05, (bx + 0.22, by, bz - 0.26), sides=8, bevel=0, mat="plastic_black")
    # baskets on the ground under the table, a crate seat for the seller behind
    basket(-0.5, -0.62, 0.21, 0.28, "wall_ochre")
    basket(0.25, -0.6, 0.19, 0.26, "leaf_light")
    lib.box("seat_crate", (0.4, 0.3, 0.32), (0.35, 0.55, -0.05), bevel=0.012, mat="wood_dark")
    # loose things to knock off, against the lip
    for i, x in enumerate((-0.3, 0.34), start=1):
        lib.dyn(lib.blob(f"tomato_{i}", (0.11, 0.11, 0.1), (x, -0.86, surf(-0.86) + 0.003), mat="cloth_red",
                         segments=8, rings=5), 0.15, shape="ball")
    lib.dyn(lib.blob("brinjal", (0.22, 0.09, 0.09), (0.08, -0.86, surf(-0.86) + 0.003), rot=(0, 0, 8), mat="plum",
                     segments=8, rings=5), 0.25)

    lib.collider_box("table", (2.1, 1.0, 0.1), (0, -0.45, surf(-0.45) - 0.05), rot=(ang, 0, 0), anchor="center")
    lib.collider_box("table_lip", (2.1, 0.04, 0.12), (0, -0.93, surf(-0.95) - 0.07))


# ---------------------------------------------------------------- stall_b: fruit

def crate(x, y, z, w=0.52, d=0.38, h=0.28, rot=0, fill=None, rng=None, item=None):
    parts = []
    for cx in (-w / 2 + 0.03, w / 2 - 0.03):  # posts inset so no face lies in a slat's plane
        for cy in (-d / 2 + 0.03, d / 2 - 0.03):
            parts.append(lib.box("crate_post", (0.05, 0.05, h), (cx, cy, 0), bevel=0, mat="wood_dark"))
    for sz in (0.03, h - 0.09):
        for cy in (-d / 2, d / 2):
            parts.append(lib.box("crate_slat", (w, 0.02, 0.07), (0, cy, sz), bevel=0, mat="wood_light"))
        for cx in (-w / 2, w / 2):
            parts.append(lib.box("crate_slat", (0.02, d, 0.07), (cx, 0, sz), bevel=0, mat="wood_light"))
    parts.append(lib.box("crate_floor", (w - 0.02, d - 0.02, 0.02), (0, 0, 0.01), bevel=0, mat="wood_light"))
    if fill:
        parts.append(lib.blob("crate_fill", (w - 0.04, d - 0.04, 0.16), (0, 0, h - 0.12), mat=fill, segments=10,
                              rings=5))
        if item:
            for k in range(5):
                parts.append(lib.blob("crate_item", (0.11, 0.11, 0.1),
                                      (-w / 2 + 0.1 + k * (w - 0.2) / 4, rng.uniform(-0.08, 0.08), h - 0.02),
                                      mat=item, segments=7, rings=4))
    obj = lib.join(parts, "crate")
    obj.location = (x, y, z)
    obj.rotation_euler = (math.radians(rot), 0, 0)
    bpy.context.view_layer.update()
    obj.data.transform(obj.matrix_basis)  # bake: join's target sits at the origin
    obj.matrix_basis.identity()
    return obj


def banana_bunch(x, y, ztop, rng):
    lib.tube("banana_stalk", [(x, y, ztop), (x, y, ztop - 0.52)], 0.025, sides=6, mat="leaf_dark")
    for tier in range(3):
        z = ztop - 0.2 - tier * 0.11
        for k in range(4):
            a = k * 90 + tier * 45 + rng.uniform(-10, 10)
            r = math.radians(a)
            lib.blob("banana", (0.055, 0.055, 0.2), (x + 0.07 * math.cos(r), y + 0.07 * math.sin(r), z),
                     rot=(0, -40, a), anchor="center", mat="auto_yellow", segments=6, rings=4)


def build_b(rng):
    # crates stacked on the left, the top one tipped toward the buyer
    crate(-0.86, -0.5, -0.05, fill="orange_fruit", rng=rng)
    crate(-0.3, -0.5, -0.05, fill="leaf_light", rng=rng)
    crate(-0.6, -0.45, 0.235, rot=14, fill="cloth_red", rng=rng, item="cloth_red")
    # table on the right with the orange pyramid and watermelons
    surf, _ = table(0.55, -0.5, 1.15, 0.85, 0.74, 0.74, lip=False)
    zt = surf(0)
    r = 0.062
    ox, oy = 0.36, -0.66
    for lvl, (nx, ny) in enumerate(((4, 3), (3, 2), (2, 1))):
        for i in range(nx):
            for j in range(ny):
                x = ox + (i - (nx - 1) / 2) * 2 * r
                y = oy + (j - (ny - 1) / 2) * 2 * r
                lib.blob("orange", (2 * r, 2 * r, 2 * r * 0.92), (x, y, zt + lvl * r * 1.45), mat="orange_fruit",
                         segments=7, rings=4)
    # a whole watermelon and a half one tipped to show its red face
    lib.blob("melon", (0.36, 0.3, 0.28), (0.85, -0.3, zt), rot=(0, 0, 20), mat="leaf_dark", segments=10, rings=6)

    def half(pv):
        return [lib.cyl("melon_rind", 0.1, 0.16, (0, 0, -0.16), radius_top=0.17, sides=12, bevel=0,
                        mat="leaf_dark", parent=pv),
                lib.cyl("melon_white", 0.17, 0.012, (0, 0, -0.004), sides=12, bevel=0, mat="fur_white", parent=pv),
                lib.cyl("melon_flesh", 0.155, 0.02, (0, 0, -0.002), sides=12, bevel=0, mat="melon_red", parent=pv)]
    pivoted("melon_half", (0.78, -0.68, zt + 0.17), (50, 0, 0), half)
    # bananas hanging from the front bar, an empty crate lid leaning at the back
    zb = fr_b.bar_z(-YP)
    banana_bunch(-1.0, -YP, zb, rng)
    banana_bunch(-0.52, -YP, zb, rng)
    banana_bunch(1.06, -YP, zb, rng)
    # loose oranges and a single banana at the table front
    for i, x in enumerate((0.72, 0.98), start=1):
        loose(lib.blob("orange", (0.124, 0.124, 0.115), (x, -0.84, zt + 0.002), mat="orange_fruit", segments=7,
                         rings=4), f"orange_{i}", 0.2, shape="ball")
    loose(lib.blob("banana", (0.2, 0.055, 0.055), (0.12, -0.84, zt + 0.002), rot=(0, 0, 12), mat="auto_yellow",
                     segments=6, rings=4), "banana", 0.15)

    lib.collider_box("table", (1.15, 0.85, 0.1), (0.55, -0.5, zt - 0.1))
    lib.collider_box("crates", (1.1, 0.4, 0.28), (-0.58, -0.5, -0.05))
    lib.collider_box("crate_top", (0.52, 0.4, 0.3), (-0.6, -0.45, 0.235), rot=(14, 0, 0))


# ---------------------------------------------------------------- stall_c: cloth and bangles

def zig_strip(name, x, y, ztop, w, length, mat, amp=0.025, n=6):
    """A pleated hanging cloth: zigzag outline in plan, extruded down."""
    pts = [(-w / 2 + w * i / n, amp * (1 if i % 2 else -1)) for i in range(n + 1)]
    pts += [(px, py + 0.018) for px, py in reversed(pts)]
    return lib.extrude(name, pts, length, (x, y, ztop - length), plane="xy", bevel=0, mat=mat)


def build_c(rng):
    surf, _ = table(0, -0.47, 2.1, 0.95, 0.76, 0.76, lip=False)
    zt = surf(0)
    # white sheet over the table, a flap down the front
    lib.box("sheet", (2.16, 1.0, 0.02), (0, -0.47, zt), bevel=0, mat="cream")
    lib.box("sheet_flap", (2.16, 0.02, 0.42), (0, -0.98, zt - 0.4), bevel=0, mat="cream")
    zt += 0.02
    cols = ("tarp_blue", "wall_pink", "auto_yellow", "wall_mint", "lavender", "cloth_red", "leaf_light", "plum")
    stripe = ("cream", "auto_yellow", "cloth_red", "fur_white")
    # folded bolts in stacks, each with a stripe on its folded front edge
    for s, (sx, sy) in enumerate(((-0.68, -0.62), (0.66, -0.62), (0.88, -0.2))):
        z = zt
        for k in range(5 if s < 2 else 3):
            rz = rng.uniform(-6, 6)
            c = cols[(k * 3 + s * 2) % len(cols)]
            lib.box("bolt", (0.44, 0.3, 0.065), (sx + rng.uniform(-0.02, 0.02), sy, z), rot=(0, 0, rz), bevel=0.02,
                    mat=c)
            lib.box("bolt_stripe", (0.4, 0.01, 0.022), (sx, sy - 0.151, z + 0.022), rot=(0, 0, rz), bevel=0,
                    mat=stripe[(k + s) % 4])
            z += 0.065
    # rolls on the back left
    for k, (rx, rz) in enumerate(((-0.82, 0.07), (-0.66, 0.07), (-0.74, 0.19))):
        def roll(pv, k=k):
            return [lib.cyl("roll", 0.07, 0.46, (0, 0, 0), sides=8, bevel=0, anchor="center",
                            mat=cols[(k + 4) % len(cols)], parent=pv),
                    lib.cyl("roll_band", 0.073, 0.06, (0, 0, 0.12), sides=8, bevel=0, anchor="center",
                            mat=stripe[k], parent=pv)]
        pivoted("roll", (rx, -0.12, zt + rz), (90, 0, 0), roll)

    # board of bangles: velvet board leaning back, pegs of stacked bangles seen end-on as rings
    def board(pv):
        ps = [lib.box("bangle_board", (0.8, 0.04, 0.56), (0, 0, 0), bevel=0.01, mat="cloth_red", parent=pv),
              lib.box("bangle_frame", (0.86, 0.05, 0.05), (0, 0.0, 0.55), bevel=0, mat="wood_dark", parent=pv),
              lib.box("bangle_frame", (0.86, 0.05, 0.05), (0, 0.0, -0.02), bevel=0, mat="wood_dark", parent=pv)]
        bc = ("auto_yellow", "screen_blue_dull", "leaf_light", "wall_pink", "lavender", "fur_white", "orange_fruit",
              "tarp_blue", "wall_mint", "auto_yellow", "cloth_red_dark", "plum")
        for row in range(3):
            for col in range(4):
                c = bc[row * 4 + col]
                c = {"screen_blue_dull": "wall_sky", "cloth_red_dark": "melon_red"}.get(c, c)
                x, z = -0.28 + col * 0.187, 0.1 + row * 0.17
                ps.append(lib.cyl("bangles", 0.062, 0.07, (x, -0.048, z), rot=(90, 0, 0), sides=10, bevel=0,
                                  anchor="center", mat=c, parent=pv))
                ps.append(lib.cyl("bangle_hole", 0.036, 0.084, (x, -0.049, z), rot=(90, 0, 0), sides=6, bevel=0,
                                  anchor="center", mat="cloth_red", parent=pv))
        ps.append(lib.box("board_strut", (0.05, 0.3, 0.04), (0, 0.15, 0.0), rot=(-30, 0, 0), bevel=0,
                          mat="wood_dark", parent=pv))
        return ps
    pivoted("bangle_board", (0.05, -0.2, zt), (-10, 0, 0), board)

    # dupattas on a sagging rope across the front, the middle left open
    zr = fr_c.bar_z(-YP) - 0.12
    rope = lib.sag((-XP, -YP - 0.04, zr), (XP, -YP - 0.04, zr), 0.08, n=6)
    lib.tube("dupatta_rope", rope, 0.012, sides=4, mat="jute")

    def rope_z(x):
        t = (x + XP) / (2 * XP)
        return zr - 0.08 * 4 * t * (1 - t)
    for k, (x, c, h) in enumerate(((-1.1, "wall_pink", "auto_yellow"), (-0.82, "auto_yellow", "cloth_red"),
                                   (0.86, "wall_mint", "plum"), (1.12, "lavender", "auto_yellow"))):
        z = rope_z(x)
        length = 0.78 + 0.08 * (k % 2)
        zig_strip("dupatta", x, -YP - 0.06, z + 0.02, 0.24, length, c)
        zig_strip("dupatta_fold", x, -YP - 0.02, z + 0.02, 0.24, 0.22, c, n=4)
        lib.box("dupatta_hem", (0.25, 0.06, 0.05), (x, -YP - 0.05, z + 0.02 - length - 0.012), bevel=0, mat=h)
    # a bangle box, a folded bolt and one bangle, loose at the front
    parts = [lib.box("bangle_box", (0.2, 0.14, 0.07), (-0.28, -0.84, zt), bevel=0.01, mat="wood_light")]
    for k, (dx, m) in enumerate(((-0.045, "auto_yellow"), (0.045, "cloth_red"))):
        ring = [(-0.28 + dx + 0.04 * math.cos(t), -0.84 + 0.04 * math.sin(t), zt + 0.075)
                for t in (i * math.tau / 8 for i in range(9))]
        parts.append(lib.tube("box_bangle", ring, 0.008, sides=4, mat=m))
    loose(lib.join(parts, "bangle_box"), "bangle_box", 0.3)
    lib.dyn(lib.box("cloth", (0.3, 0.22, 0.05), (0.25, -0.82, zt), rot=(0, 0, -8), bevel=0.018, mat="wall_mint"),
            0.4)
    ring = [(0.0 + 0.045 * math.cos(t), -0.86 + 0.045 * math.sin(t), zt + 0.01) for t in
            (i * math.tau / 8 for i in range(9))]
    lib.dyn(lib.tube("bangle", ring, 0.01, sides=4, mat="auto_yellow"), 0.1)

    lib.collider_box("table", (2.16, 1.0, 0.1), (0, -0.47, zt - 0.1))


# ---------------------------------------------------------------- stall_d: snacks

def build_d(rng):
    T = 0.85
    cx, cy, cw, cd = -0.42, -0.62, 1.45, 0.55
    lib.box("counter_body", (cw, cd, T - 0.04 + 0.1), (cx, cy, -0.1), bevel=0.02, mat="wood_light")
    lib.box("counter_top", (cw + 0.06, cd + 0.06, 0.04), (cx, cy, T - 0.04), bevel=0.01, mat="tin")
    lib.box("counter_panel", (cw - 0.1, 0.02, 0.5), (cx, cy - cd / 2 - 0.005, 0.12), bevel=0, mat="cloth_red")
    lib.box("counter_stripe", (cw - 0.12, 0.025, 0.06), (cx, cy - cd / 2 - 0.012, 0.5), bevel=0, mat="auto_yellow")
    # glass case on the left with samosas and jalebis
    gx, gy = -0.82, -0.6
    lib.box("case_base", (0.56, 0.38, 0.03), (gx, gy, T), bevel=0, mat="wood_dark")
    for dx in (-0.26, 0.26):
        for dy in (-0.17, 0.17):
            lib.box("case_post", (0.025, 0.025, 0.3), (gx + dx, gy + dy, T + 0.03), bevel=0, mat="steel")
    lib.box("case_top", (0.56, 0.38, 0.02), (gx, gy, T + 0.33), bevel=0, mat="glass")
    lib.box("case_back", (0.52, 0.015, 0.3), (gx, gy + 0.17, T + 0.03), bevel=0, mat="glass")
    lib.box("case_front", (0.52, 0.015, 0.1), (gx, gy - 0.18, T + 0.03), bevel=0, mat="glass")
    for k in range(7):
        x = gx - 0.18 + (k % 4) * 0.11 + (0.05 if k >= 4 else 0)
        y = gy - 0.06 + (0.12 if k >= 4 else 0)
        lib.cone("samosa", 0.065, 0.09, (x, y, T + 0.03), rot=(0, 0, rng.uniform(0, 120)), sides=3, bevel=0,
                 mat="wall_ochre")
    for k, x in enumerate((gx - 0.13, gx + 0.12)):
        spiral = [(x + 0.012 * i * math.cos(i * 1.3), gy + 0.11 + 0.012 * i * math.sin(i * 1.3), T + 0.16 + 0.005 * k)
                  for i in range(1, 9)]
        lib.tube("jalebi", spiral, 0.012, sides=4, mat="orange_fruit")
        lib.cyl("jalebi_tray", 0.11, 0.015, (x, gy + 0.11, T + 0.14), sides=10, bevel=0, mat="steel")
        lib.box("case_shelf", (0.5, 0.17, 0.01), (gx, gy + 0.08, T + 0.13), bevel=0, mat="glass") if k == 0 else None
    # stacked steel plates, chutney bowls, a pakora tray, the kettle
    for k, (x, y, h) in enumerate(((-0.33, -0.72, 0.1), (-0.3, -0.48, 0.16))):
        lib.cyl("plates", 0.13, h, (x, y, T), radius_top=0.14, sides=12, bevel=0, mat="steel")
        lib.cyl("plates_rim", 0.15, 0.012, (x, y, T + h), sides=12, bevel=0, mat="tin")
    for x, m in ((-0.06, "leaf_light"), (0.1, "wood_dark")):
        lib.cyl("bowl", 0.06, 0.06, (x, -0.76, T), radius_top=0.075, sides=10, bevel=0, mat="steel")
        lib.cyl("chutney", 0.068, 0.01, (x, -0.76, T + 0.056), sides=10, bevel=0, mat=m)
    lib.cyl("pakora_tray", 0.16, 0.02, (0.05, -0.52, T), sides=12, bevel=0, mat="steel")
    heap(rng, 0.05, -0.52, lambda y: T + 0.05, 0, (0.26, 0.24, 0.07), "wall_ochre", "wall_ochre",
         (0.07, 0.06, 0.05), 6, seg=(6, 4))
    kx, ky, kz = 0.2, -0.38, T
    lib.blob("kettle", (0.24, 0.2, 0.2), (kx, ky, kz), mat="tin", segments=10, rings=6)
    lib.cyl("kettle_lid", 0.06, 0.03, (kx, ky, kz + 0.18), sides=8, bevel=0, mat="steel")
    lib.tube("kettle_spout", [(kx + 0.09, ky, kz + 0.07), (kx + 0.18, ky - 0.02, kz + 0.17)], 0.02, sides=6,
             mat="tin")
    lib.tube("kettle_handle", [(kx - 0.08, ky, kz + 0.16), (kx - 0.05, ky, kz + 0.28), (kx + 0.05, ky, kz + 0.28),
                               (kx + 0.08, ky, kz + 0.16)], 0.014, sides=4, mat="plastic_black")
    # clay chulha-style stand at the front right with the burner, the flame and the kadhai of pakoras
    sx, sy, sh = 0.82, -0.6, 0.5
    lib.box("stove_stand", (0.62, 0.56, sh + 0.1), (sx, sy, -0.1), bevel=0.03, mat="terracotta")
    lib.box("stove_band", (0.63, 0.57, 0.06), (sx, sy, sh - 0.12), bevel=0, mat="cream")
    lib.cyl("burner", 0.09, 0.04, (sx, sy, sh), sides=10, bevel=0, mat="plastic_black")
    for a in (90, 210, 330):
        r = math.radians(a)
        lib.box("prong", (0.18, 0.03, 0.04), (sx + 0.16 * math.cos(r), sy + 0.16 * math.sin(r), sh + 0.09), rot=(0, 0, a),
                bevel=0, mat="plastic_black")
    flame = [lib.tube("flame_ring", [(sx + 0.07 * math.cos(t), sy + 0.07 * math.sin(t), sh + 0.06)
                                     for t in (i * math.tau / 8 for i in range(9))], 0.014, sides=4,
                      mat="screen_blue")]
    for i in range(6):
        t = i * math.tau / 6
        flame.append(lib.cone("flame_tip", 0.03, 0.1, (sx + 0.075 * math.cos(t), sy + 0.075 * math.sin(t), sh + 0.05),
                              sides=5, bevel=0, mat="coral_neon"))
    lib.join(flame, "glow_stove")
    lib.light("stove", (sx, sy - 0.15, sh + 0.25), "amber_window", radius=2.0, intensity=0.8, flicker=1)
    kz0 = sh + 0.13
    lib.box("stove_mouth", (0.3, 0.02, 0.16), (sx, sy - 0.285, sh - 0.4), bevel=0, mat="plastic_black")
    lib.cyl("kadhai", 0.13, 0.17, (sx, sy, kz0), radius_top=0.3, sides=14, bevel=0, mat="plastic_black")
    lib.cyl("kadhai_oil", 0.275, 0.01, (sx, sy, kz0 + 0.13), sides=14, bevel=0, mat="wood_dark")
    rim = [(sx + 0.3 * math.cos(t), sy + 0.3 * math.sin(t), kz0 + 0.17) for t in (i * math.tau / 14 for i in range(15))]
    lib.tube("kadhai_rim", rim, 0.016, sides=4, mat="plastic_black")
    for s in (-1, 1):
        lib.tube("kadhai_handle", [(sx + s * 0.29, sy - 0.06, kz0 + 0.16), (sx + s * 0.36, sy - 0.04, kz0 + 0.2),
                                   (sx + s * 0.36, sy + 0.04, kz0 + 0.2), (sx + s * 0.29, sy + 0.06, kz0 + 0.16)],
                 0.014, sides=4, mat="plastic_black")
    for k in range(7):
        a = k * math.tau / 7 + rng.uniform(-0.2, 0.2)
        rr = 0.16 if k else 0.0
        lib.blob("pakora", (0.09, 0.08, 0.05), (sx + rr * math.cos(a), sy + rr * math.sin(a), kz0 + 0.125),
                 rot=(0, 0, rng.uniform(0, 180)), mat="wall_ochre", segments=6, rings=4)
    lib.tube("jharna_handle", [(sx + 0.05, sy + 0.05, kz0 + 0.14), (sx + 0.42, sy + 0.32, kz0 + 0.42)], 0.012,
             sides=4, mat="steel")
    lib.cyl("jharna", 0.07, 0.012, (sx + 0.05, sy + 0.05, kz0 + 0.135), sides=8, bevel=0, mat="steel")
    # gas cylinder behind the stand
    lib.cyl("gas_cyl", 0.15, 0.55, (sx + 0.05, 0.1, -0.05), sides=10, bevel=0.02, mat="cloth_red")
    lib.blob("gas_dome", (0.3, 0.3, 0.12), (sx + 0.05, 0.1, 0.44), mat="cloth_red", segments=8, rings=5)
    lib.tube("gas_pipe", [(sx + 0.05, 0.1, 0.56), (sx + 0.05, -0.2, 0.5), (sx + 0.1, -0.35, sh + 0.02)], 0.015,
             sides=4, mat="cloth_red")
    # loose: a plate, a tumbler, a chutney bowl
    lib.dyn(lib.cyl("plate", 0.12, 0.022, (-0.55, -0.8, T), radius_top=0.13, sides=12, bevel=0, mat="steel"), 0.2,
            shape="box")
    lib.dyn(lib.cyl("tumbler", 0.035, 0.11, (-0.12, -0.6, T), radius_top=0.042, sides=10, bevel=0, mat="steel"),
            0.15)
    loose(lib.join([lib.cyl("leaf_bowl", 0.055, 0.045, (0.27, -0.78, T), radius_top=0.075, sides=10, bevel=0,
                              mat="leaf_dark"),
                      lib.blob("leaf_bowl_chaat", (0.12, 0.12, 0.05), (0.27, -0.78, T + 0.03), mat="fur_cream",
                               segments=8, rings=4)], "leaf_bowl"), "leaf_bowl", 0.2)

    lib.collider_box("counter", (cw + 0.06, cd + 0.06, T + 0.1), (cx, cy, -0.1))
    lib.collider_box("stove", (0.62, 0.56, sh + 0.1), (sx, sy, -0.1))


# ---------------------------------------------------------------- assembly

fr_a = Frame(2.52, 2.24, 0.26, 0.03, 0.3)
fr_b = Frame(2.5, 2.2, 0.28, 0.03, 1.7)
fr_c = Frame(2.55, 2.26, 0.24, 0.035, 4.1)
fr_d = Frame(2.5, 2.22, 0.3, 0.03, 2.6)

def build_fish(rng):
    """A zinc tray of rohu on crushed ice. Only the middle fish can be taken."""
    table(0, -0.46, 2.28, 0.87, 0.72, 0.72, top="steel")
    lib.collider_box("counter", (2.28, 0.87, 0.84), (0, -0.46, -0.1))
    for x in (-0.74, 0, 0.74):
        lib.box("tray", (0.72, 0.78, 0.09), (x, -0.45, 0.72), mat="tarp_blue", bevel=0.025)
        lib.box("ice", (0.68, 0.74, 0.045), (x, -0.45, 0.79), mat="cream", bevel=0.01)
        for i in range(7):
            lib.box("chip", (0.085, 0.07, 0.055), (x + rng.uniform(-0.28, 0.28), -0.75 + i * 0.1, 0.825),
                    rot=(0, 0, rng.uniform(0, 90)), mat="wall_sky", bevel=0)
        for j in range(3):
            y = -0.68 + j * 0.23
            catch = x == 0 and j == 0
            parent = lib.empty("fish_take", (0, y, 0.895)) if catch else None
            yy, z = (0, 0) if catch else (y, 0.895)
            lib.blob("fish", (0.46, 0.18, 0.13), (x + 0.04, yy, z), mat="steel" if j != 1 else "wall_sky",
                     anchor="center", segments=9, rings=5, parent=parent)
            lib.extrude("tail", [(-0.3, -0.095), (-0.12, 0), (-0.3, 0.095)], 0.035,
                        (x, yy, z), mat="orange_fruit", bevel=0, parent=parent)
            lib.blob("eye", (0.044, 0.044, 0.028), (x + 0.185, yy, z + 0.045),
                     mat="plastic_black", segments=6, rings=4, parent=parent)
    lib.point("fish", (0, -1.02, 0.64), "fish", "Steal a fish", 1.55)


STALLS = {
    "stall_fish": (fr_b, build_fish, [(0.6, 0.4, 0.4, 0.3, "cream")], -0.45, 0.68, 0),
    #          frame  contents patches (x, y, w, d, colour)                                 bulb_x slate_x flicker
    "stall_a": (fr_a, build_a, [(-0.6, 0.3, 0.5, 0.42, "auto_yellow"), (0.75, -0.4, 0.36, 0.3, "cream")], 0.05, 0.72, 0),
    "stall_b": (fr_b, build_b, [(0.5, 0.45, 0.6, 0.4, "tarp_blue"), (-0.8, -0.5, 0.3, 0.3, "auto_yellow")], 0.15, 0.5, 1),
    "stall_c": (fr_c, build_c, [(-0.3, -0.2, 0.44, 0.5, "auto_yellow"), (0.9, 0.6, 0.32, 0.28, "tarp_blue")], -0.32, 0.26, 0),
    "stall_d": (fr_d, build_d, [(0.2, 0.5, 0.5, 0.36, "cloth_red"), (-0.9, -0.3, 0.34, 0.4, "cream")], -0.2, 0.42, 0),
}


def tris(objs):
    return sum(len(p.vertices) - 2 for o in objs if o.type == "MESH" for p in o.data.polygons)


def build(name):
    # Keep the same frame and produce arrangement for the seated seller.
    low = name == "stall_a_low"
    style = "stall_a" if low else name
    fr, contents, patches, bulb_x, slate_x, flicker = STALLS[style]
    lib.PALETTE["paint_cloth"] = CLOTH[style]
    lib.reset()
    root = lib.asset(name, kind="prop")
    rng = random.Random(style)
    build_frame(name, fr, patches, bulb_x, slate_x, flicker)
    if low:
        build_a(rng, lower=0.36)
    else:
        contents(rng)
    static = [o for o in root.children if o.type == "MESH" and not o.name.startswith(lib.PREFIXES)]
    lib.join(static, name + "_body")
    for i, (x, y) in enumerate(((-XP, -YP), (XP, -YP), (-XP, YP), (XP, YP)), start=1):
        lib.collider_box(f"pole_{i}", (0.1, 0.1, fr.z(x, y) + 0.5), (x, y, -0.5))

    # self-checks: budget, reach to the front, one static node
    bpy.context.view_layer.update()
    shown = [o for o in root.children if o.type == "MESH" and not o.name.startswith("col_")]
    n = tris(shown)
    ys = [(o.matrix_world @ v.co).y for o in shown for v in o.data.vertices]
    zs = [(o.matrix_world @ v.co).z for o in shown for v in o.data.vertices]
    xs = [(o.matrix_world @ v.co).x for o in shown for v in o.data.vertices]
    plain = [o.name for o in shown if not o.name.startswith(lib.PREFIXES)]
    print(f"[stalls] {name}: {n} tris, x {min(xs):.2f}..{max(xs):.2f}, y {min(ys):.2f}..{max(ys):.2f}, "
          f"z {min(zs):.2f}..{max(zs):.2f}, plain nodes {plain}")
    assert n < BUDGET, f"{name}: {n} triangles >= {BUDGET}"
    assert min(ys) >= FRONT_LIMIT, f"{name}: reaches y {min(ys):.3f}"
    assert plain == [name + "_body"], plain

    lib.render_preview(PREV + name, views=("iso", "front", "side", "top"))
    lib.render_preview(PREV + name + "_close", views=("front",), focus=((0, -0.6, 1.1), 1.0))
    lib.finish(name, previews=False)


def lineup():
    """The four in a row as a market street, tapri at the end for scale."""
    lib.reset()
    x = 0.0
    for name, w in (("stall_a", 2.9), ("stall_b", 2.9), ("stall_c", 2.9), ("stall_d", 2.9), ("tapri", 3.3)):
        path = lib._path(f"tools/blender/out/{name}.blend")
        with bpy.data.libraries.load(path) as (src, dst):
            dst.objects = list(src.objects)
        for o in dst.objects:
            bpy.context.scene.collection.objects.link(o)
            if o.parent is None:
                o.location.x += x + w / 2
        x += w + 0.25
    lib.render_preview(PREV + "stall_lineup", views=("iso", "front"), size=(1600, 720))


def main():
    args = lib.argv()
    models = [*STALLS, "stall_a_low"]
    keys = [a for a in args if a in models] or ([] if args else models)
    for k in keys:
        build(k)
    if not args or "line" in args:
        lineup()


lib.run(main)
