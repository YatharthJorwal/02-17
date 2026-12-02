"""Bazaar props for the weekly mandi: two thelas (hand carts), a sack pile, a string of coloured bulbs across a
street, a cane basket of lemons, a cloth banner gate, a knockable arrow board and a knockable steel barricade.
Front faces -Y. The string and the gate span the street along X (origin midway on the ground).

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_bazaar_props.py -- [thela_a thela_b sacks light_string basket mandi_gate
      arrow_sign barricade street]
No argument builds all, then the street preview (gate and string over a 4 m road).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
import lib  # noqa: E402

lib.PALETTE.update({
    "jute": "#b89a63", "onion": "#a8445a", "lemon": "#e6dc3c", "cane": "#c99a55", "marigold": "#f39a1e",
    "bulb_green": "#6cf08a",
    # role keys (repaintable per placement, CONTRACT 8.2)
    "paint_body": "#2f8a8a", "paint_cloth": "#c2408a",
})
PREV = "tools/blender/out/previews/"
TAU = math.tau


def ring(cx, cy, cz, r, n=12, plane="xy"):
    """Closed loop of n+1 points: plane "xy" (flat) or "xz" (upright, facing Y)."""
    pts = []
    for i in range(n + 1):
        a = i * TAU / n
        if plane == "xy":
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a), cz))
        else:
            pts.append((cx + r * math.cos(a), cy, cz + r * math.sin(a)))
    return pts


def bamboo(name, x, y, z0, z1, r=0.05, nodes=4):
    parts = [lib.cyl(name, r, z1 - z0, (x, y, z0), sides=8, mat="wood_light")]
    for k in range(1, nodes + 1):
        z = z0 + (z1 - z0) * k / (nodes + 1)
        if z > 0:
            parts.append(lib.cyl(name + "_node", r + 0.01, 0.04, (x, y, z), sides=8, bevel=0.008, mat="wood_light"))
    return parts


# ---------------------------------------------------------------- thela (shared cart)

BED = 0.78  # bed top


def wheel(x, y, r=0.27, cz=0.25):
    parts = [lib.tube("tyre", ring(x, y, cz, r, 14, "xz"), 0.045, sides=4, mat="plastic_black"),
             lib.cyl("hub", 0.06, 0.12, (x, y, cz), rot=(90, 0, 0), sides=8, bevel=0, anchor="center", mat="steel")]
    for k in range(2):
        a = k * math.pi / 2 + 0.4
        d = (r - 0.05) * math.cos(a), (r - 0.05) * math.sin(a)
        parts.append(lib.tube("spoke", [(x - d[0], y, cz - d[1]), (x + d[0], y, cz + d[1])], 0.014, sides=4,
                              mat="steel"))
    return parts


def cart():
    """Bed 2.0 x 1.1 at 0.78, painted side boards, four spoked wheels, push handles at -X, two prop legs."""
    p = [lib.box("bed", (2.0, 1.1, 0.07), (0, 0, BED - 0.07), bevel=0.02, mat="wood_light")]
    for y in (-0.53, 0.53):
        p.append(lib.box("board_side", (2.0, 0.05, 0.13), (0, y, BED - 0.02), bevel=0.015, mat="paint_body"))
        p.append(lib.box("board_stripe", (1.9, 0.055, 0.035), (0, y, BED + 0.035), bevel=0, mat="auto_yellow"))
    for x in (-0.975, 0.975):
        p.append(lib.box("board_end", (0.05, 1.1, 0.13), (x, 0, BED - 0.02), bevel=0.015, mat="paint_body"))
    for y in (-0.4, 0.4):
        p.append(lib.box("beam", (2.1, 0.09, 0.1), (0.05, y, BED - 0.17), bevel=0, mat="wood_dark"))
        p.append(lib.tube("handle", [(-1.0, y, BED - 0.12), (-1.5, y, BED - 0.02)], 0.03, sides=6, mat="wood_dark"))
        p.append(lib.box("leg", (0.07, 0.07, BED - 0.17 + 0.5), (-0.92, y, -0.5), bevel=0, mat="wood_dark"))
    p.append(lib.cyl("handle_bar", 0.032, 0.86, (-1.5, 0, BED - 0.02), rot=(90, 0, 0), sides=8, anchor="center",
                     bevel=0, mat="wood_dark"))
    for x in (-0.6, 0.65):
        p.append(lib.cyl("axle", 0.025, 1.24, (x, 0, 0.25), rot=(90, 0, 0), sides=6, bevel=0, anchor="center", mat="steel"))
        p.append(lib.box("axle_block", (0.08, 0.86, 0.15), (x, 0, BED - 0.3), bevel=0, mat="wood_dark"))
        for y in (-0.62, 0.62):
            p += wheel(x, y)
    return p


def finish_cart(name, parts):
    lib.join(parts, name + "_body")
    lib.collider_box("bed", (2.0, 1.1, BED + 0.1))  # the cat jumps up and walks on the bed
    lib.collider_box("handles", (0.5, 0.9, 0.12), (-1.25, 0, BED - 0.12))
    lib.finish(name)


def build_thela_a():
    name = "thela_a"
    lib.reset()
    lib.asset(name, kind="prop")
    p = cart()
    p.append(lib.blob("heap", (1.7, 0.85, 0.4), (0, 0, BED - 0.12), mat="leaf_dark", segments=10, rings=5))
    # green coconuts in two layers, a few brown husked ones on top
    nut = (0.27, 0.23, 0.25)
    spots = [(-0.7, -0.3), (-0.4, -0.32), (-0.1, -0.33), (0.2, -0.32), (0.5, -0.3), (0.75, -0.28),
             (-0.72, 0.28), (-0.42, 0.3), (-0.12, 0.31), (0.18, 0.31), (0.48, 0.29), (0.76, 0.27),
             (-0.4, 0.0), (-0.1, 0.02), (0.2, -0.02), (0.5, 0.0)]
    for i, (x, y) in enumerate(spots):
        z = BED - 0.02 + (0.17 if abs(y) < 0.1 else 0.0)
        p.append(lib.blob("coconut", nut, (x, y, z), rot=(15 * (-1) ** i, 10 * (i % 3), 37 * i), mat="leaf_light",
                          segments=8, rings=4))
    for x, y in ((-0.38, -0.12), (0.2, 0.12)):
        p.append(lib.blob("husked", (0.2, 0.18, 0.19), (x, y, BED + 0.33), rot=(0, 20, 30), mat="wood_dark",
                          segments=8, rings=5))
    # one cut open on the front corner: white flesh showing
    p.append(lib.cyl("cut_top", 0.09, 0.03, (0.75, -0.29, BED + 0.22), rot=(-15, 10, 0), sides=10, bevel=0,
                     mat="fur_white"))
    # the knife (a curved coconut cleaver) chopped into the top coconut
    kx, ky, kz = 0.05, -0.02, BED + 0.33
    piv = lib.empty("knife_pivot", (kx, ky, kz), rot=(0, -28, 15))
    knife = [lib.box("blade", (0.13, 0.025, 0.22), (0, 0, -0.06), bevel=0.008, mat="steel", parent=piv),
             lib.blob("blade_tip", (0.13, 0.025, 0.08), (0.0, 0, -0.08), mat="steel", parent=piv, anchor="center"),
             lib.cyl("knife_grip", 0.026, 0.2, (0.02, 0, 0.16), sides=8, bevel=0.01, mat="wood_dark", parent=piv)]
    p.append(lib.join(knife, "knife"))
    bpy.data.objects.remove(piv)
    # a straw bundle and a steel bucket for the shells at the handle end
    p.append(lib.cyl("bucket", 0.13, 0.2, (-0.85, 0.0, BED - 0.05), radius_top=0.15, sides=10, bevel=0,
                     mat="steel"))
    finish_cart(name, p)


def build_thela_b():
    name = "thela_b"
    lib.reset()
    lib.asset(name, kind="prop")
    p = cart()
    # coal stove (angithi) at +X: a black iron tub, glowing coals, a grill with corn roasting on it
    sx, sy = 0.5, -0.05
    p.append(lib.cyl("angithi", 0.27, 0.2, (sx, sy, BED), radius_top=0.3, sides=12, bevel=0.02, mat="plastic_black"))
    p.append(lib.cyl("angithi_foot", 0.2, 0.05, (sx, sy, BED - 0.02), sides=12, bevel=0, mat="plastic_black"))
    coals = []
    for i in range(9):
        a = i * TAU / 9 + 0.3
        rr = 0.17 if i % 2 else 0.08
        coals.append(lib.blob("coal", (0.14, 0.12, 0.09), (sx + rr * math.cos(a), sy + rr * math.sin(a), BED + 0.15),
                              rot=(0, 0, 40 * i), mat=lib.emit("coral_neon", 4.0) if i % 3 else lib.emit(
                                  "amber_window", 3.0), segments=6, rings=4))
    lib.join(coals, "glow_coals")
    lib.light("coals", (sx, sy - 0.15, BED + 0.5), "#ff8a3a", radius=2.0, intensity=0.9, flicker=1)
    for k in range(4):
        p.append(lib.cyl("grill_bar", 0.008, 0.62, (sx - 0.18 + 0.12 * k, sy, BED + 0.215), rot=(90, 0, 0), sides=4,
                         anchor="center", bevel=0, mat="steel"))
    for k, (dx, a) in enumerate(((-0.19, 84), (-0.08, 96))):
        p.append(lib.cyl("corn_roast", 0.04, 0.3, (sx + dx, sy, BED + 0.26), rot=(90, 0, a - 90), sides=8,
                         anchor="center", bevel=0, mat="auto_yellow" if k != 1 else "wall_ochre"))
    # pile of raw cobs in green husk at -X
    for i in range(8):
        x = -0.75 + 0.15 * (i % 4) + 0.06 * (i // 4)
        p.append(lib.blob("cob", (0.12, 0.36, 0.11), (x, -0.15 + 0.22 * (i // 4), BED + 0.09 * (i // 4)),
                          rot=(0, 0, 12 * (-1) ** i), mat="leaf_light", segments=8, rings=4))
        if i % 2 == 0:
            p.append(lib.blob("cob_tip", (0.08, 0.1, 0.08), (x, -0.32 + 0.22 * (i // 4), BED + 0.03 + 0.09 * (i // 4)),
                              mat="auto_yellow", segments=6, rings=4))
    # peanuts heaped on a cloth between them, a stack of paper cones
    p.append(lib.box("cloth", (0.45, 0.5, 0.02), (-0.08, 0.15, BED), bevel=0, mat="cloth_red"))
    p.append(lib.blob("peanuts", (0.42, 0.42, 0.18), (-0.08, 0.15, BED), mat="wood_light", segments=10, rings=5))
    p.append(lib.cone("lemon_on_heap", 0.05, 0.05, (-0.08, 0.15, BED + 0.17), sides=6, bevel=0, mat="lemon"))
    for k in range(3):
        p.append(lib.cone("paper_cone", 0.055, 0.16, (-0.1 + 0.02 * k, -0.33, BED + 0.16 - 0.03 * k), rot=(180, 0, 0),
                          sides=8, bevel=0, mat="cream"))
    # woven hand fan (pankha) leaning on the stove
    piv = lib.empty("fan_pivot", (sx - 0.05, sy - 0.36, BED), rot=(-20, 0, -10))
    fan = [lib.box("fan_leaf", (0.24, 0.025, 0.2), (0, 0, 0.15), bevel=0.01, mat="wall_ochre", parent=piv),
           lib.box("fan_rim", (0.26, 0.03, 0.03), (0, 0, 0.33), bevel=0, mat="cloth_red", parent=piv),
           lib.cyl("fan_handle", 0.014, 0.18, (0, 0, -0.03), sides=6, bevel=0, mat="wood_dark", parent=piv)]
    p.append(lib.join(fan, "fan"))
    bpy.data.objects.remove(piv)
    finish_cart(name, p)


# ---------------------------------------------------------------- sacks

def sack(x, y, size, standing=True, label=None):
    p = [lib.box("sack", size, (x, y, -0.08), bevel=min(size) * 0.33, mat="jute")]
    w, d, h = size
    if standing:
        p.append(lib.cyl("sack_neck", 0.07, 0.1, (x, y, h - 0.12), radius_top=0.05, sides=8, bevel=0.01, mat="jute"))
        p.append(lib.blob("sack_ear", (0.16, 0.12, 0.1), (x, y, h - 0.04), mat="jute", segments=8, rings=4))
    if label:
        p.append(lib.box("sack_print", (0.24, 0.02, 0.14), (x, y - d / 2 + 0.005, -0.08 + h * 0.35), bevel=0.006,
                         mat=label))
    return p


def build_sacks():
    name = "sacks"
    lib.reset()
    lib.asset(name, kind="prop")
    p = []
    p += sack(-0.38, 0.17, (0.76, 0.52, 0.5), False, "tarp_blue")       # back row, lying
    p += sack(0.38, 0.17, (0.76, 0.52, 0.5), False, "cloth_red")
    lid = lib.empty("top_pivot", (0.02, 0.17, 0.32), rot=(0, 0, 6))  # third lying on top, a little skew
    p.append(lib.box("sack", (0.74, 0.5, 0.48), (0, 0, 0), bevel=0.15, mat="jute", parent=lid))
    p.append(lib.box("sack_print", (0.24, 0.02, 0.14), (0.0, -0.245, 0.16), bevel=0.006, mat="tarp_blue", parent=lid))
    p.append(lib.blob("sack_ear", (0.12, 0.14, 0.12), (0.39, 0, 0.24), mat="jute", segments=8, rings=4, parent=lid,
                      anchor="center"))
    p += sack(-0.48, -0.36, (0.52, 0.46, 0.58), True)                    # front, standing
    # front right: open, rim rolled down, onions heaped and spilling
    ox, oy, oh = 0.4, -0.36, 0.5
    p.append(lib.box("sack_open", (0.56, 0.5, oh), (ox, oy, -0.08), bevel=0.16, mat="jute"))
    p.append(lib.tube("sack_rim", ring(ox, oy, oh - 0.1, 0.25, 12), 0.045, sides=6, mat="jute"))
    p.append(lib.blob("onion_heap", (0.44, 0.4, 0.16), (ox, oy, oh - 0.16), mat="onion", segments=10, rings=5))
    onions = [(ox - 0.12, oy - 0.08, oh), (ox + 0.1, oy - 0.1, oh - 0.02), (ox + 0.02, oy + 0.1, oh + 0.02),
              (ox - 0.05, oy - 0.02, oh + 0.06), (ox + 0.15, oy + 0.05, oh - 0.03),
              (ox - 0.05, oy - 0.3, 0.0), (ox + 0.12, oy - 0.36, 0.0), (ox + 0.32, oy - 0.2, 0.0),
              (ox - 0.22, oy - 0.42, 0.0), (ox + 0.38, oy - 0.42, 0.0), (ox + 0.05, oy - 0.52, 0.0)]
    for i, (x, y, z) in enumerate(onions):
        p.append(lib.blob("onion", (0.11, 0.11, 0.1), (x, y, z - 0.02), rot=(20 * (-1) ** i, 0, 0), mat="onion",
                          segments=8, rings=5))
        p.append(lib.cone("onion_tip", 0.015, 0.03, (x, y, z + 0.07), sides=5, bevel=0, mat="wood_light"))
    lib.join(p, "sacks_body")
    bpy.data.objects.remove(lid)
    # two steps: the whole pile, then the top sack
    lib.collider_box("step_low", (1.55, 1.0, 0.45), (0, -0.05, 0))
    lib.collider_box("step_high", (0.8, 0.52, 0.8), (0.02, 0.17, 0))
    lib.finish(name)


# ---------------------------------------------------------------- light string

def sink(d):
    """How far the ground has curved away from z = 0 at distance d (planet R = 28)."""
    return d * d / 56


def build_light_string():
    name = "light_string"
    lib.reset()
    lib.asset("bulb_string", kind="prop")  # root may not be called light_*: the engine would read it as a light
    p = []
    a, b = Vector((-2.97, -0.06, 3.4)), Vector((2.97, -0.06, 3.4))
    for sx in (-1, 1):
        x = 3.0 * sx
        p += bamboo("pole", x, 0, -0.5, 3.85, 0.055, 5)
        p.append(lib.blob("pole_cap", (0.13, 0.13, 0.08), (x, 0, 3.82), mat="wood_light", segments=8, rings=4))
        p.append(lib.tube("lashing", ring(x, 0, 3.38, 0.07, 8), 0.018, sides=4, mat="cloth_red"))
        p.append(lib.tube("guy", [(x, 0, 3.6), (x + sx * 0.8, 0.1, -0.05 - sink(x + sx * 0.8))], 0.008, sides=4, mat="cream"))
        p.append(lib.cyl("peg", 0.025, 0.25, (x + sx * 0.8, 0.1, -0.15 - sink(x + sx * 0.8)), sides=6, mat="wood_dark"))
        # a few bricks propping the foot
        for k in range(3):
            ang = k * TAU / 3 + 0.4
            bx = x + 0.12 * math.cos(ang)
            p.append(lib.box("brick", (0.22, 0.11, 0.08), (bx, 0.12 * math.sin(ang), -0.04 - sink(abs(bx) + 0.1)),
                             rot=(0, 0, math.degrees(ang) + 90), bevel=0.012, mat="terracotta"))
    pts = lib.sag(a, b, 0.5, n=16)
    p.append(lib.tube("wire", pts, 0.012, sides=4, mat="plastic_black"))
    cols = ("amber_window", "coral_neon", "bulb_green", "screen_blue", "rgb_magenta")
    strength = {"amber_window": 3.0, "coral_neon": 4.0, "bulb_green": 3.0, "screen_blue": 3.0, "rgb_magenta": 4.0}
    bulbs = []
    for i, q in enumerate(pts[1:-1]):
        x, y, z = q
        p.append(lib.cyl("socket", 0.035, 0.08, (x, y, z - 0.08), sides=6, bevel=0, mat="plastic_black"))
        k = cols[i % len(cols)]
        bulbs.append(lib.blob("bulb", (0.16, 0.16, 0.2), (x, y, z - 0.25), mat=lib.emit(k, strength[k]),
                              segments=8, rings=5))
    lib.join(bulbs, "glow_bulbs")
    lib.join(p, "string_body")
    lib.light("string", (0, 0, 3.0), "#ffc68a", radius=4.5, intensity=1.0)
    for sx in (-1, 1):
        lib.collider_box(f"pole_{'l' if sx < 0 else 'r'}", (0.14, 0.14, 4.35), (3.0 * sx, 0, -0.5))
    lib.render_preview(PREV + name)
    lib.export_glb(f"public/models/{name}.glb")
    lib.save_blend(f"tools/blender/out/{name}.blend")


# ---------------------------------------------------------------- basket

def bowl(name, profile, sides, mat):
    """A lathed open vessel: (r, z) points from the outer bottom, up over the lip and down to the inner floor.
    The first and last points sit on the axis (r 0), so it is closed and has a real inside."""
    import bmesh
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r == 0:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(k * TAU / sides), r * math.sin(k * TAU / sides), z))
                          for k in range(sides)])
    for a, b in zip(rings, rings[1:]):
        for k in range(sides):
            if len(a) == 1:
                bm.faces.new((a[0], b[(k + 1) % sides], b[k]))
            elif len(b) == 1:
                bm.faces.new((a[k], a[(k + 1) % sides], b[0]))
            else:
                bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return lib._mesh(name, bm, (0, 0, 0), (0, 0, 0), None, 0.01, mat, None, {})


FLOOR = 0.035  # top of the basket's inner floor and of its base collider


def build_basket():
    """The cane basket alone is dyn_basket (a low base collider only, so its fruit spills when it is knocked);
    seven loose lemons heaped inside the rim, each its own ball."""
    name = "basket"
    lib.reset()
    lib.asset(name, kind="prop")
    p = [bowl("weave", [(0, 0), (0.17, 0), (0.22, 0.17), (0.195, 0.17), (0.15, FLOOR), (0, FLOOR)], 14, "cane"),
         lib.tube("lip", ring(0, 0, 0.17, 0.22, 14), 0.022, sides=6, mat="wood_light"),
         lib.tube("band", ring(0, 0, 0.07, 0.19, 14), 0.012, sides=4, mat="wood_dark")]
    for k in range(7):
        a = k * TAU / 7
        p.append(lib.tube("rib", [(0.17 * math.cos(a), 0.17 * math.sin(a), 0.01),
                                  (0.222 * math.cos(a), 0.222 * math.sin(a), 0.165)], 0.01, sides=4, mat="wood_dark"))
    p.append(lib.blob("leaf", (0.12, 0.05, 0.02), (0.13, -0.1, 0.12), rot=(0, 25, 30), mat="leaf_light",
                      segments=6, rings=3))
    obj = lib.dyn(lib.join(p, "dyn_basket"), 1.2)
    # Colliders. The walls are 0.26 high: taller than the cat's 0.22 autostep, so a running cat shoves the basket
    # instead of climbing on. They are short pieces with the corners left open (0.11 wide, wider than a lemon, too
    # narrow for the cat's ball), so a knocked basket spills. The floor is three equal slabs: the engine splits the
    # mass evenly over the colliders and a bottom-heavy basket tips where an even one only slides.
    W, T, TOP, L = 0.18, 0.02, 0.26, 0.12
    cols = [lib.collider_box(f"basket_base{i}", (0.22, 0.22, FLOOR)) for i in ("", "_b", "_c")]
    for s, e in ((-1, "l"), (1, "r")):
        cols.append(lib.collider_box(f"basket_wall_{e}", (T, L, TOP - FLOOR), (s * W, 0, FLOOR)))
    for s, e in ((-1, "f"), (1, "b")):
        cols.append(lib.collider_box(f"basket_wall_{e}", (L, T, TOP - FLOOR), (0, s * W, FLOOR)))
    lib.set_parent(cols, obj)
    # lemons: ball colliders of radius 0.05 (half their longest side). One in the middle and four round it on the
    # floor (centres 0.1 apart: touching), two more each sitting in the pocket between the middle one and two of
    # the ring, just clear of all three. Nothing starts overlapping, so nothing jumps when the engine wakes it.
    z0 = FLOOR + 0.051
    dz = math.sqrt(0.1 ** 2 - 0.05 ** 2 - 0.05 ** 2) + 0.003
    spots = [(0, 0, z0)] + [(0.102 * math.cos(k * TAU / 4), 0.102 * math.sin(k * TAU / 4), z0) for k in range(4)]
    spots += [(0.05, 0.05, z0 + dz), (-0.05, -0.05, z0 + dz)]
    for i, (x, y, z) in enumerate(spots, 1):
        lemon = lib.blob(f"lemon_{i}", (0.1, 0.08, 0.08), (x, y, z), rot=(0, 0, 50 * i), mat="lemon",
                         anchor="center", segments=8, rings=4)
        lib.dyn(lemon, 0.08, shape="ball")
    lib.finish(name)


# ---------------------------------------------------------------- mandi gate

def build_mandi_gate():
    name = "mandi_gate"
    lib.reset()
    lib.asset(name, kind="prop")
    p = []
    X = 2.75
    for sx in (-1, 1):
        x = X * sx
        for dx in (-0.17, 0.17):
            for dy in (-0.17, 0.17):
                # poles show only above the cloth: no bevel, one node, to save triangles
                p.append(lib.cyl("tower_pole", 0.045, 5.1, (x + dx, dy, -1.0), sides=8, bevel=0, mat="wood_light"))
                p.append(lib.cyl("tower_node", 0.055, 0.04, (x + dx, dy, 3.5), sides=8, bevel=0, mat="wood_light"))
        # cloth wrapped round in bands, bulging a little like draped cloth
        bands = ("paint_cloth", "auto_yellow", "paint_cloth", "cloth_red", "paint_cloth", "auto_yellow",
                 "paint_cloth", "cloth_red")
        z = -0.6
        for k, m in enumerate(bands):
            h = 0.66 if m == "paint_cloth" else 0.22  # cloth up to z 2.9
            p.append(lib.cyl("tower_cloth", 0.33 if k % 2 == 0 else 0.315, h, (x, 0, z), rot=(0, 0, 22.5),
                             radius_top=0.31 if k % 2 == 0 else 0.315, sides=8, bevel=0.02, mat=m))
            z += h
        p.append(lib.cone("tower_hat", 0.36, 0.5, (x, 0, 3.6), rot=(0, 0, 22.5), sides=8, bevel=0.01,
                          mat="cloth_red"))
        p.append(lib.blob("tower_knob", (0.12, 0.12, 0.12), (x, 0, 4.05), mat="auto_yellow", segments=8, rings=4))
        p.append(lib.extrude("pennant", [(0, 0), (0.4, 0.11), (0, 0.22)], 0.02, (x + 0.02, 0.01, 4.1), plane="xz",
                             bevel=0.005, mat="auto_yellow"))
        p.append(lib.cyl("pennant_pole", 0.015, 0.4, (x, 0, 4.05), sides=6, bevel=0, mat="wood_dark"))
        # marigold strings down the front of each tower
        for dx in (-0.2, 0.2):
            p.append(lib.tube("garland", [(x + dx, -0.34, 3.55), (x + dx * 1.1, -0.36, 2.2)], 0.045, sides=6,
                              mat="marigold"))
            p.append(lib.blob("tassel", (0.1, 0.1, 0.12), (x + dx * 1.1, -0.36, 2.08), mat="cloth_red", segments=8,
                              rings=4))
    # top bamboo the banner hangs from, tied into the towers
    p.append(lib.cyl("cross_bamboo", 0.06, 2 * X + 0.6, (0, 0, 3.88), rot=(0, 90, 0), sides=8, anchor="center",
                     mat="wood_light"))
    # the banner: cloth panel with a scalloped hem
    W, H, BZ = 4.5, 0.95, 3.25
    p.append(lib.box("banner", (W, 0.04, H), (0, 0, BZ - H / 2), bevel=0.015, mat="cloth_red"))
    p.append(lib.box("banner_border", (W + 0.06, 0.03, 0.08), (0, -0.01, BZ + H / 2 - 0.08), bevel=0.01,
                     mat="auto_yellow"))
    for i in range(10):
        p.append(lib.blob("scallop", (0.44, 0.035, 0.13), (-W / 2 + 0.225 + i * 0.45, 0, BZ - H / 2 - 0.02),
                          mat="cloth_red", anchor="center", segments=8, rings=4))
    for x in (-2.0, -0.7, 0.7, 2.0):
        p.append(lib.tube("tie", [(x, 0.03, BZ + H / 2 - 0.02), (x, 0.05, 3.88), (x, -0.06, 3.9)], 0.015, sides=4,
                          mat="cream"))
    # marigold swags: two over the banner top, a long one below it
    for x0, x1 in ((-X + 0.3, 0.0), (0.0, X - 0.3)):
        p.append(lib.tube("garland", lib.sag((x0, -0.08, 3.86), (x1, -0.08, 3.86), 0.22, n=8), 0.04, sides=6,
                          mat="marigold"))
    p.append(lib.tube("garland", lib.sag((-X + 0.32, -0.12, 2.75), (X - 0.32, -0.12, 2.75), 0.3, n=12), 0.045,
                      sides=6, mat="marigold"))
    lib.join(p, "gate_body")
    lib.sign("mandi", (4.0, 0.7), (0, -0.035, BZ), mat="cream")
    for sx in (-1, 1):
        lib.collider_box(f"tower_{'l' if sx < 0 else 'r'}", (0.68, 0.68, 4.0), (X * sx, 0, -0.5))
    lib.finish(name)


# ---------------------------------------------------------------- knockables

def lower_origin(obj, z):
    """Put a dyn prop's origin at height z (world) above its centre of mass, so it stands until it is hit."""
    bpy.context.view_layer.update()
    d = Vector((0, 0, z - obj.matrix_world.translation.z))
    obj.data.transform(Matrix.Translation(-d))
    obj.location = obj.location + d


def build_arrow_sign():
    name = "arrow_sign"
    lib.reset()
    lib.asset(name, kind="prop")
    BZ, BH, BY = 0.83, 0.28, -0.02  # board centre height, shaft height, board centre y (in front of the post)
    # a square foot (a cement block in a square tin), so a fallen board lies still instead of rolling about
    p = [lib.box("foot_tin", (0.42, 0.42, 0.16), (0, 0, 0), bevel=0.02, mat="tarp_blue"),
         lib.box("foot_cement", (0.38, 0.38, 0.02), (0, 0, 0.155), bevel=0, mat="concrete"),
         lib.box("post", (0.07, 0.07, BZ - 0.13), (0, 0.035, 0.17), bevel=0.015, mat="wood_dark")]
    # arrow board pointing +X, hand cut: shaft -0.43..0.25, head to 0.47
    pts = [(-0.43, -BH / 2), (0.25, -BH / 2), (0.25, -0.21), (0.47, 0.0), (0.25, 0.21), (0.25, BH / 2),
           (-0.43, BH / 2), (-0.46, 0.0)]
    p.append(lib.extrude("board", pts, 0.04, (0, BY, BZ), plane="xz", bevel=0.012, mat="wood_light"))
    for x in (-0.44, 0.4):  # nails outside the painted area
        p.append(lib.cyl("nail", 0.012, 0.01, (x, BY - 0.02, BZ), rot=(90, 0, 0), sides=6, bevel=0,
                         anchor="center", mat="steel"))
    obj = lib.dyn(lib.join(p, "dyn_" + name), 2.5)
    lower_origin(obj, 0.22)  # the foot is a tin of set cement: the weight sits low
    s = lib.sign("arrow", (0.62, 0.22), (-0.09, BY - 0.024, BZ), mat="cream")
    cols = [lib.collider_box("arrow_foot", (0.42, 0.42, 0.17)),
            lib.collider_box("arrow_post", (0.07, 0.07, BZ - 0.13), (0, 0.035, 0.17)),
            lib.collider_box("arrow_board", (0.93, 0.04, 0.42), (0.0, BY, BZ - 0.21))]
    lib.set_parent(cols + [s], obj)
    lib.finish(name)


def build_barricade():
    name = "barricade"
    lib.reset()
    lib.asset(name, kind="prop")
    Y = "auto_yellow"
    p = []
    for sx in (-1, 1):
        x = 0.68 * sx
        p.append(lib.box("foot", (0.1, 0.55, 0.07), (x, 0, 0), bevel=0.02, mat="plastic_black"))
        for y in (-0.24, 0.24):
            p.append(lib.blob("foot_pad", (0.12, 0.1, 0.04), (x, y, -0.01), mat="plastic_black", segments=8, rings=3))
        p.append(lib.tube("post", [(x, 0, 0.06), (x, 0, 0.98)], 0.035, sides=8, mat=Y))
        p.append(lib.cyl("post_cap", 0.042, 0.05, (x, 0, 0.97), sides=8, bevel=0.012, mat="cloth_red"))
        p.append(lib.tube("brace", [(x, -0.2, 0.06), (x, 0, 0.35), (x, 0.2, 0.06)], 0.018, sides=6, mat=Y))
    p.append(lib.tube("rail_top", [(-0.68, 0, 0.95), (0.68, 0, 0.95)], 0.03, sides=8, mat=Y))
    p.append(lib.tube("rail_mid", [(-0.68, 0, 0.55), (0.68, 0, 0.55)], 0.03, sides=8, mat=Y))
    p.append(lib.tube("rail_low", [(-0.68, 0, 0.3), (0.68, 0, 0.3)], 0.022, sides=6, mat=Y))
    p.append(lib.box("panel", (1.22, 0.03, 0.36), (0, 0.0, 0.57), bevel=0.01, mat="fur_white"))
    for k in range(5):
        p.append(lib.box("upright", (0.035, 0.03, 0.22), (-0.5 + 0.25 * k, 0, 0.32), bevel=0.008, mat=Y))
    p.append(lib.blob("reflector", (0.06, 0.03, 0.06), (0.62, -0.03, 0.95), mat="cloth_red", segments=8, rings=4,
                      anchor="center"))
    p.append(lib.blob("reflector", (0.06, 0.03, 0.06), (-0.62, -0.03, 0.95), mat="cloth_red", segments=8, rings=4,
                      anchor="center"))
    obj = lib.dyn(lib.join(p, "dyn_" + name), 6.0)
    lower_origin(obj, 0.35)  # cast-iron feet: the weight sits low, so it stands on the curved street
    s = lib.sign("barricade", (1.1, 0.3), (0, -0.018, 0.75), mat="cream")
    cols = [lib.collider_box("barr_foot_l", (0.12, 0.55, 0.08), (-0.68, 0, 0)),
            lib.collider_box("barr_foot_r", (0.12, 0.55, 0.08), (0.68, 0, 0)),
            lib.collider_box("barr_frame", (1.5, 0.08, 0.92), (0, 0, 0.08))]
    lib.set_parent(cols + [s], obj)
    lib.finish(name)


# ---------------------------------------------------------------- street preview

def street():
    """The gate and the string over a 4 m road (grey strip), with the small props on the verge."""
    lib.reset()
    placed = (("mandi_gate", (0, -2.5, 0), 0), ("light_string", (0, 2.5, 0), 0), ("thela_a", (3.9, -1.0, 0), 90),
              ("thela_b", (-3.9, 1.5, 0), -90), ("sacks", (3.6, 3.2, 0), 0), ("basket", (2.9, 3.7, 0), 0),
              ("arrow_sign", (-2.6, -4.0, 0), 0), ("barricade", (1.2, -4.2, 0), 0))
    for asset, loc, rz in placed:
        with bpy.data.libraries.load(lib._path(f"tools/blender/out/{asset}.blend")) as (src, dst):
            dst.objects = list(src.objects)
        for o in dst.objects:
            bpy.context.scene.collection.objects.link(o)
            if o.parent is None:
                o.location = loc
                o.rotation_euler.z = math.radians(rz)
    lib.box("road", (4.0, 11.0, 0.02), (0, 0, -0.02), bevel=0, mat="asphalt")
    for sx in (-1, 1):
        lib.box("verge", (3.0, 11.0, 0.02), (sx * 3.5, 0, -0.03), bevel=0, mat="pavement")
    lib.render_preview(PREV + "bazaar_street", views=("iso", "front"), size=(1600, 1000))


BUILDERS = {"thela_a": build_thela_a, "thela_b": build_thela_b, "sacks": build_sacks,
            "light_string": build_light_string, "basket": build_basket, "mandi_gate": build_mandi_gate,
            "arrow_sign": build_arrow_sign, "barricade": build_barricade}


def main():
    args = lib.argv()
    keys = [a for a in args if a in BUILDERS] or ([] if args else list(BUILDERS))
    for k in keys:
        BUILDERS[k]()
    if not args or "street" in args:
        street()


lib.run(main)
