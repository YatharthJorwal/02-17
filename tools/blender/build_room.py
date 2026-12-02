"""His room: everything inside it (the walls, floor and window hole belong to `home`).

Bed in the north-west corner with him asleep on his side, bedside table, window dressing, the desk setup
(monitor + light bar, PC tower with a glowing glass side, keyboard on a desk mat, knockable props), a chair,
a steel almirah, the closed bathroom door, posters, rug, cushion, a bedside alarm clock, the cat's bowl
(static, with a kibble mound the engine shrinks) and the bag of cat food the engine tips.
Building-local coordinates (same as `home`): floor at z = 3.10, interior x -0.5..4.3, y -2.0..3.8.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_room.py
Writes public/models/room.glb, tools/blender/out/room.blend and tools/blender/out/previews/room*_*.png.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
import lib  # noqa: E402

NAME = "room"
lib.PALETTE.update({"blanket": "#a84b4f",  # a warm brick-rose razai, reads against the black tee
                    "kibble": "#7a4a26",   # cat food: dark roasted brown
                    "kraft": "#c99a5b"})   # the paper sack

F = 3.10       # room floor
M = F + 0.50   # mattress top
T = F + 0.75   # desk top
B = F + 0.55   # bedside table top
PC = (3.67, 3.47)  # the PC tower's centre on the desk


def ellipse(a, b, n=20):
    return [(a * math.cos(i * math.tau / n), b * math.sin(i * math.tau / n)) for i in range(n)]


def loop(cx, cy, z, rx, ry, wob, n=9, ph=0.0):
    """Closed wobbly loop of points (desk-mat contour lines)."""
    pts = [(cx + rx * (1 + wob * math.sin(3 * t + ph)) * math.cos(t), cy + ry * (1 + wob * math.cos(2 * t + ph)) * math.sin(t), z)
           for t in (i * math.tau / n for i in range(n))]
    return pts + [pts[0]]


def build_bed():
    # frame, legs, mattress, headboard against the north wall (below the window hole at 0.9)
    lib.box("bed_frame", (1.5, 2.1, 0.2), (0.35, 2.65, F + 0.08), bevel=0.03, mat="wood_dark")
    for x in (-0.34, 1.04):
        for y in (1.66, 3.64):
            lib.box("bed_leg", (0.08, 0.08, 0.1), (x, y, F), bevel=0.015, mat="wood_dark")
    lib.box("mattress", (1.44, 2.0, 0.24), (0.35, 2.62, M - 0.24), bevel=0.06, mat="cream")
    lib.box("headboard", (1.5, 0.08, 0.78), (0.35, 3.66, F), bevel=0.03, mat="wood_dark")
    lib.cyl("headboard_rail", 0.05, 1.56, (0.35, 3.66, F + 0.8), rot=(0, 90, 0), sides=10, mat="wood_dark",
            anchor="center")
    # pillows: his, and a spare on the open side the cat has claimed
    lib.blob("pillow", (0.6, 0.36, 0.16), (0.0, 3.4, M - 0.02), rot=(0, 0, -4), mat="fur_white")
    lib.blob("pillow_spare", (0.5, 0.32, 0.14), (0.74, 3.43, M - 0.02), rot=(0, 0, 9), mat="fur_white")
    # quilt over the lower bed: flat top, drapes on the open side and the foot, a folded sheet cuff
    lib.box("quilt", (1.52, 1.46, 0.05), (0.36, 2.3, M), bevel=0.02, mat="blanket")
    lib.box("quilt_side", (0.05, 1.46, 0.24), (1.12, 2.3, M - 0.19), bevel=0.02, mat="blanket")
    lib.box("quilt_foot", (1.52, 0.05, 0.24), (0.36, 1.56, M - 0.19), bevel=0.02, mat="blanket")
    lib.box("sheet_cuff", (1.5, 0.13, 0.07), (0.38, 3.0, M), bevel=0.03, mat="cream")
    # slippers by the bed
    for k, (x, y, r) in enumerate(((0.62, 1.38, 8), (0.82, 1.42, -6))):
        lib.blob("slipper", (0.11, 0.27, 0.06), (x, y, F), rot=(0, 0, r), mat="tarp_blue")
        lib.box("slipper_strap", (0.13, 0.08, 0.03), (x, y + 0.05, F + 0.04), rot=(0, 0, r), bevel=0.012,
                mat="plastic_black")


def build_human():
    """He sleeps on his left side on the wall half of the bed, facing east (+x, toward the cat).
    Head north on the pillow. `breath` = torso, arm and blanket mound; origin at its base."""
    human = lib.empty("human", (0.03, 2.55, M))
    # the head is modelled upright in a pivot's frame (face +x, crown +z, ears +-y), then the pivot lays it on
    # its side: crown to +y (north), left ear down
    pivot = lib.empty("head_pivot", (0.0, 3.42, M + 0.27), rot=(-90, 0, 0))

    def hb(name, size, loc, m="hair_black", rot=(0, 0, 0), seg=12, rings=8):
        return lib.blob(name, size, loc, mat=m, rot=rot, anchor="center", segments=seg, rings=rings, parent=pivot)

    head = [
        hb("head", (0.25, 0.24, 0.3), (0, 0, 0), m="skin"),
        hb("nose", (0.045, 0.035, 0.055), (0.128, 0, -0.03), m="skin", seg=8, rings=6),
        hb("ear", (0.045, 0.035, 0.075), (-0.02, 0.12, -0.015), m="skin", seg=8, rings=6),
        hb("ear", (0.045, 0.035, 0.075), (-0.02, -0.12, -0.015), m="skin", seg=8, rings=6),
        # black hair: cap over crown and back, sides over the temples, a messy fringe down to the brows
        hb("hair_cap", (0.27, 0.27, 0.2), (-0.02, 0, 0.075)),
        hb("hair_back", (0.17, 0.255, 0.27), (-0.055, 0, 0.0)),
        hb("hair_side", (0.17, 0.06, 0.15), (-0.01, 0.112, 0.06), seg=10, rings=6),
        hb("hair_side", (0.17, 0.06, 0.15), (-0.01, -0.112, 0.06), seg=10, rings=6),
    ]
    for y, z, rx, ry in ((-0.085, 0.05, 18, -22), (-0.045, 0.035, -8, -28), (-0.005, 0.045, 10, -20),
                         (0.04, 0.03, -15, -30), (0.08, 0.05, 12, -24)):
        head.append(hb("fringe", (0.05, 0.065, 0.12), (0.1, y, z + 0.035), rot=(rx, ry, 0), seg=8, rings=6))
    for x, y, rx, ry in ((0.03, 0.05, 25, 15), (-0.03, -0.06, -30, -10), (-0.07, 0.03, 10, -35), (0.06, -0.02, -15, 30)):
        head.append(hb("tuft", (0.08, 0.06, 0.08), (x, y, 0.165), rot=(rx, ry, 0), seg=8, rings=6))
    # closed eyes: short dark arcs under the fringe
    for ey in (0.052, -0.052):
        head.append(lib.tube("eyelid", [(0.112, ey - 0.026, -0.004), (0.12, ey, -0.014), (0.112, ey + 0.026, -0.004)],
                             0.008, sides=4, mat="hair_black", parent=pivot))
    head.append(lib.blob("neck", (0.11, 0.14, 0.11), (0.0, 3.25, M + 0.23), mat="skin", anchor="center"))
    lib.join(head, "human_head", parent=human)
    bpy.data.objects.remove(pivot)

    breath = [
        lib.blob("torso", (0.3, 0.56, 0.44), (0.0, 2.98, M + 0.21), mat="plastic_black", anchor="center"),
        lib.blob("collar", (0.13, 0.08, 0.2), (0.03, 3.22, M + 0.24), mat="plastic_black", anchor="center"),
        lib.blob("blanket_chest", (0.52, 1.0, 0.42), (0.03, 2.55, M - 0.02), rot=(0, 0, -3), mat="blanket"),
        # top arm over the blanket, hand reaching toward the cat's side
        lib.blob("sleeve", (0.14, 0.24, 0.14), (0.1, 3.03, M + 0.39), rot=(-25, 0, -35), mat="plastic_black",
                 anchor="center"),
        lib.tube("forearm", [(0.17, 2.93, M + 0.36), (0.27, 2.97, M + 0.3), (0.33, 3.05, M + 0.15),
                             (0.34, 3.11, M + 0.07)], 0.04, sides=8, smooth=True, mat="skin"),
        lib.blob("hand", (0.085, 0.11, 0.05), (0.345, 3.15, M + 0.04), rot=(0, 0, 15), mat="skin", anchor="center"),
    ]
    lib.join(breath, "breath", parent=human)

    legs = [
        lib.blob("blanket_legs", (0.46, 0.78, 0.28), (0.1, 1.95, M - 0.02), rot=(0, 0, 10), mat="blanket"),
        lib.blob("blanket_feet", (0.3, 0.24, 0.2), (0.12, 1.7, M - 0.02), mat="blanket"),
    ]
    lib.join(legs, "human_legs", parent=human)
    return human


def build_bedside():
    lib.box("bedside", (0.45, 0.45, 0.55), (1.425, 3.475, F), bevel=0.03, mat="wood_light")
    lib.box("bedside_drawer", (0.36, 0.02, 0.16), (1.425, 3.255, F + 0.33), bevel=0.008, mat="wood_dark")
    lib.blob("bedside_knob", (0.04, 0.03, 0.04), (1.425, 3.24, F + 0.39), mat="steel", anchor="center",
             segments=8, rings=5)
    # night lamp: wooden base, steel stem, glowing shade
    lib.cyl("lamp_base", 0.06, 0.03, (1.55, 3.6, B), bevel=0.01, mat="wood_dark")
    lib.cyl("lamp_stem", 0.014, 0.15, (1.55, 3.6, B + 0.03), mat="steel")
    lib.cyl("glow_nightlamp", 0.1, 0.13, (1.55, 3.6, B + 0.15), radius_top=0.065, sides=14, bevel=0.012,
            mat=lib.emit("amber_window", 2.0))
    build_glasses(1.33, 3.31, B)
    # phone, face down, charging
    lib.box("phone", (0.085, 0.16, 0.02), (1.56, 3.35, B), rot=(0, 0, 18), bevel=0.008, mat="plastic_black")
    lib.blob("phone_cam", (0.03, 0.03, 0.01), (1.57, 3.39, B + 0.02), mat="steel", segments=8, rings=4)
    # the charging cable: thin, out of the phone's bottom end, over the table's east edge, hanging in a loop
    # beside the table and up into a small charger in a socket on the north wall (the wall is home's, y 3.8)
    wx, wz = 1.70, F + 0.30  # the charger
    lib.tube("charger", [(1.585, 3.274, B + 0.012), (1.625, 3.268, B + 0.009), (1.662, 3.285, B - 0.012),
                         (1.674, 3.33, B - 0.17), (1.68, 3.44, F + 0.17), (1.688, 3.58, F + 0.075),
                         (1.697, 3.70, F + 0.13), (wx, 3.755, wz - 0.045), (wx, 3.765, wz - 0.02)], 0.007, sides=6,
             smooth=True, mat="fur_white")
    lib.box("socket", (0.1, 0.014, 0.12), (wx, 3.793, wz - 0.045), bevel=0.006, mat="cream")
    lib.box("charger_plug", (0.05, 0.036, 0.06), (wx, 3.768, wz - 0.025), bevel=0.01, mat="fur_white")
    lib.cyl("charger_boot", 0.011, 0.02, (wx, 3.765, wz - 0.04), sides=6, bevel=0, mat="fur_white")


def build_glasses(gx, gy, z):
    """His glasses, folded, on the bedside table: thin dark rectangular rims you can see through, a bridge,
    slim temples folded across behind. They lean back on the temples so the rims face the dollhouse camera.
    Modelled facing -y under a pivot, then turned a little toward +x."""
    pivot = lib.empty("glasses_pivot", (gx, gy, z), rot=(0, 0, 14))
    r, a, b, half = 0.006, 0.037, 0.025, 0.048   # rim tube radius, lens half width and height, lens centre x
    lean = math.tan(math.radians(24))
    zc = b + r                                   # lens centre height: the rim's bottom rests on the table

    def at(x, h):  # a point of the leaning front plane
        return (x, h * lean, h)

    parts = []
    for sx in (-1, 1):
        ring = []
        for i in range(16):  # rounded rectangle (a superellipse); the seam is at the outer side, in the hinge
            t = i * math.tau / 16
            c, s_ = math.cos(t), math.sin(t)
            ring.append(at(sx * (half + a * math.copysign(abs(c) ** 0.5, c)), zc + b * math.copysign(abs(s_) ** 0.5, s_)))
        parts.append(lib.tube("rim", ring + ring[:2], r, sides=6, mat="plastic_black", parent=pivot))
        hx, hz = sx * (half + a + 0.004), zc + 0.012
        hy = hz * lean
        parts.append(lib.box("hinge", (0.012, 0.014, 0.014), (hx, hy + 0.004, hz), anchor="center", bevel=0.003,
                             mat="plastic_black", parent=pivot))
        # the temple: back from the hinge, folded across behind the lenses, its tip down on the table.
        # The right one lies behind the left one, as folded glasses do.
        back = 0.014 if sx < 0 else 0.026
        parts.append(lib.tube("temple", [(hx, hy + 0.004, hz), (hx - sx * 0.004, hy + back, hz - 0.002),
                                         (-sx * 0.01, hy + back + 0.002, 0.022), (-sx * 0.062, hy + back, 0.008),
                                         (-sx * 0.078, hy + back - 0.002, 0.005)], 0.0048, sides=6, smooth=True,
                              mat="plastic_black", parent=pivot))
    parts.append(lib.tube("bridge", [at(-(half - a) - 0.002, zc + 0.012), at(0, zc + 0.019),
                                     at(half - a + 0.002, zc + 0.012)], 0.0052, sides=6, smooth=True,
                          mat="plastic_black", parent=pivot))
    for o in parts:  # leave the pivot, keep the place: they join room_static with everything else
        lib.set_parent(o, pivot.parent)
    bpy.data.objects.remove(pivot)


def lathe(name, profile, loc, sides=18, mat="steel"):
    """Solid of revolution about Z from (r, z) points; origin at loc (profile z = 0)."""
    bm = bmesh.new()
    vs = [bm.verts.new((r, 0.0, z)) for r, z in profile]
    es = [bm.edges.new((vs[i], vs[i + 1])) for i in range(len(vs) - 1)]
    bmesh.ops.spin(bm, geom=vs + es, cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=sides)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return lib._mesh(name, bm, loc, (0, 0, 0), None, 0, mat, None, {})  # shortcut: lib has no lathe helper


def set_origin(obj, p):
    """Move a root-level, unrotated object's origin to world point p without moving the mesh."""
    p = Vector(p)
    obj.data.transform(Matrix.Translation(obj.location - p))
    obj.location = p
    return obj


CLOCK = (1.34, 3.48, 20)  # bedside alarm clock: x, y, turn (face toward -y, a little to +x)


def build_bedclock():
    """Chunky retro digital alarm clock (CONTRACT 8.6): dark body on four stub legs, two red bells on top,
    a glowing face `sign_bedclock`. Modelled facing -y under a pivot, then turned."""
    cx, cy, rz = CLOCK
    pivot = lib.empty("clock_pivot", (cx, cy, B), rot=(0, 0, rz))
    w, d, leg = 0.24, 0.11, 0.016
    h = 0.13 - leg
    parts = [lib.box("clk_body", (w, d, h), (0, 0, leg), bevel=0.028, mat="plastic_black", parent=pivot),
             lib.box("clk_bezel", (0.205, 0.012, 0.1), (0, -d / 2 + 0.004, leg + h / 2), anchor="center", bevel=0.01,
                     mat="slate", parent=pivot),
             lib.box("clk_snooze", (0.12, 0.04, 0.016), (0, 0.012, leg + h - 0.004), bevel=0.007, mat="fur_charcoal",
                     parent=pivot)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            parts.append(lib.cyl("clk_leg", 0.013, leg + 0.004, (sx * 0.09, sy * 0.035, 0), sides=6, bevel=0,
                                 mat="steel", parent=pivot))
        # bell: a red dome on a little steel post, leaning out
        bx = sx * 0.075
        parts.append(lib.cyl("clk_post", 0.007, 0.03, (bx, 0.01, leg + h - 0.01), rot=(0, sx * 18, 0), sides=6,
                             bevel=0, mat="steel", parent=pivot))
        parts.append(lib.blob("clk_bell", (0.075, 0.075, 0.06), (bx + sx * 0.008, 0.01, leg + h + 0.016),
                              rot=(0, sx * 18, 0), mat="cloth_red", segments=10, rings=6, parent=pivot))
        parts.append(lib.blob("clk_bell_knob", (0.016, 0.016, 0.016), (bx + sx * 0.02, 0.01, leg + h + 0.075),
                              mat="steel", anchor="center", segments=6, rings=4, parent=pivot))
    parts.append(lib.box("clk_hammer", (0.018, 0.018, 0.04), (0, 0.01, leg + h), bevel=0, mat="steel",
                         parent=pivot))
    sign = lib.sign("bedclock", (0.18, 0.08), (0, -d / 2 - 0.002 - 0.003, leg + h / 2), mat="coral_neon",
                    parent=pivot)
    clock = lib.join(parts, "bedclock")
    lib.set_parent(sign, clock.parent)
    bpy.data.objects.remove(pivot)
    lib.point("clock", (cx, cy, B + 0.32), "thought", "Clock", 0.9)
    return clock


BOWL = (1.8, -1.8)          # where dyn_bowl was, now against the south partition
BAG_EDGE = BOWL[0] + 0.35   # the bag's west bottom edge (nearest the bowl)
BAG_Y = -1.888              # bag centre y: its rolled top 3 mm off the partition at y -2.0


def lump(name, loc, k, mat="kibble"):
    return lib.blob(name, (0.034, 0.028, 0.02), loc, rot=(0, (k * 37) % 50 - 25, k * 53), mat=mat,
                    anchor="center", segments=6, rings=4)


def build_bowl_corner():
    """The cat's steel bowl with a kibble mound (`bowl` > `bowl_food`), the paper sack `bag_food` against the
    partition, a few spilled pieces. CONTRACT 8.6."""
    bx, by = BOWL
    bowl = lathe("bowl", [(0, 0), (0.1, 0), (0.113, 0.007), (0.135, 0.076), (0.142, 0.086), (0.138, 0.094),
                          (0.127, 0.091), (0.108, 0.028), (0.097, 0.02), (0, 0.02)], (bx, by, F))
    # bowl_food: a low dome heaped with lumps; origin at the centre of the bowl's inner bottom
    food = [lib.blob("food_dome", (0.255, 0.255, 0.08), (bx, by, F + 0.07), mat="kibble", anchor="center",
                     segments=14, rings=6)]
    k = 0
    for r, n, z in ((0.0, 1, 0.112), (0.05, 6, 0.106), (0.096, 10, 0.094)):
        for i in range(n):
            a = i * math.tau / n + r * 7
            food.append(lump("kib", (bx + r * math.cos(a), by + r * math.sin(a), F + z), k,
                             "terracotta" if k % 4 == 3 else "kibble"))
            k += 1
    bowl_food = set_origin(lib.join(food, "bowl_food"), (bx, by, F + 0.02))
    lib.set_parent(bowl_food, bowl)
    lib.collider_box("bowl", (0.28, 0.28, 0.06), (bx, by, F))
    lib.point("bowl", (bx, by, F + 0.09 + 0.25), "bowl", "Bowl", 0.8)

    # bag_food: kraft sack, top rolled down and open, a big fish printed on its front (+y, toward the room)
    w, d, h = 0.34, 0.18, 0.52
    gx = BAG_EDGE + w / 2
    fy = BAG_Y + d / 2  # front face
    rx, ry = w / 2 - 0.012, d / 2 - 0.012
    ring = [(gx - rx, BAG_Y - ry, 0), (gx + rx, BAG_Y - ry, 0), (gx + rx, BAG_Y + ry, 0), (gx - rx, BAG_Y + ry, 0),
            (gx - rx, BAG_Y - ry, 0)]
    bag = [lib.box("bag_body", (w, d, h - 0.03), (gx, BAG_Y, F), bevel=0.03, mat="kraft"),
           # the top rolled down: a fat paper ring with the open, dark mouth inside it
           lib.tube("bag_roll", ring, 0.03, loc=(0, 0, F + h - 0.03), sides=8, mat="kraft"),
           lib.tube("bag_roll_band", ring, 0.02, loc=(0, 0, F + h - 0.075), sides=6, mat="tarp_blue"),
           lib.box("bag_mouth", (w - 0.05, d - 0.05, 0.01), (gx, BAG_Y, F + h - 0.03), bevel=0, mat="plastic_black"),
           lib.box("bag_base", (w + 0.006, d + 0.006, 0.03), (gx, BAG_Y, F), bevel=0.01, mat="tarp_blue")]
    for k, (x, y) in enumerate(((-0.08, -0.02), (-0.03, 0.02), (0.03, -0.015), (0.08, 0.02))):  # kibble peeking out
        bag.append(lump("bag_kib", (gx + x, BAG_Y + y, F + h - 0.016), k + 7))
    # printed fish, low on the front, nose toward the bowl
    fish = [(-0.07, 0.0), (-0.04, 0.035), (0.01, 0.042), (0.05, 0.022), (0.075, 0.045), (0.08, -0.045),
            (0.05, -0.022), (0.01, -0.042), (-0.04, -0.035)]
    bag.append(lib.extrude("bag_fish", fish, 0.012, (gx, fy + 0.002, F + 0.13), plane="xz", bevel=0,
                           mat="fur_ginger"))
    bag.append(lib.blob("bag_fish_eye", (0.016, 0.01, 0.016), (gx - 0.042, fy + 0.009, F + 0.14), mat="plastic_black",
                        anchor="center", segments=6, rings=4))
    for t in range(3):  # three paw-print toes and a pad, top left of the front
        bag.append(lib.blob("bag_paw", (0.014, 0.008, 0.016), (gx + 0.095 + (t - 1) * 0.02, fy + 0.002,
                                                                F + 0.235 + (0.008 if t == 1 else 0)),
                            mat="tarp_blue", anchor="center", segments=6, rings=4))
    bag.append(lib.blob("bag_paw", (0.03, 0.008, 0.024), (gx + 0.095, fy + 0.002, F + 0.21), mat="tarp_blue",
                        anchor="center", segments=6, rings=4))
    bag_obj = set_origin(lib.join(bag, "bag_food"), (BAG_EDGE, BAG_Y, F))
    # sign_bag rides on the bag (it tips with it); faces +y, 2 mm proud of the front
    sign = lib.sign("bag", (0.2, 0.14), (gx - 0.04, fy + 0.003, F + 0.33), rot=(0, 0, 180), mat="cream")
    lib.set_parent(sign, bag_obj)
    lib.collider_box("bag", (w, d, h), (gx, BAG_Y, F))

    # spilled kibble on the floor between the bag and the bowl (joins room_static)
    for k, (x, y) in enumerate(((bx + 0.17, by + 0.12), (bx + 0.24, by + 0.2), (bx + 0.12, by + 0.24),
                                (bx - 0.06, by + 0.22), (bx + 0.3, by + 0.14))):
        lump("kib_spill", (x, y, F + 0.012), k + 3)
    return bowl, bag_obj


def build_window():
    # sill inside the window hole (x 0.2..1.6, 0.9..2.1 above the floor), rod, two wavy curtains
    lib.box("sill", (1.6, 0.16, 0.05), (0.9, 3.72, F + 0.85), bevel=0.015, mat="cream")
    lib.tube("curtain_rod", [(-0.1, 3.7, F + 2.26), (1.9, 3.7, F + 2.26)], 0.02, sides=8, mat="steel")
    for x in (-0.1, 1.9):
        lib.blob("rod_end", (0.06, 0.06, 0.06), (x, 3.7, F + 2.26), mat="wood_dark", anchor="center",
                 segments=8, rings=6)
        lib.box("rod_bracket", (0.03, 0.1, 0.03), (x, 3.75, F + 2.245), bevel=0.005, mat="steel")  # into the wall
    for x0, x1 in ((-0.08, 0.3), (1.5, 1.88)):
        n = 8
        front = [(x0 + (x1 - x0) * i / n, 3.69 + 0.035 * math.sin(i * math.pi / 2)) for i in range(n + 1)]
        back = [(x, y + 0.03) for x, y in reversed(front)]
        lib.extrude("curtain", front + back, 1.28, (0, 0, F + 0.96), bevel=0.008, mat="wall_ochre")
        lib.cyl("curtain_ring", 0.022, 0.03, ((x0 + x1) / 2, 3.7, F + 2.2), sides=8, mat="steel")


def build_desk():
    lib.box("desk_top", (1.9, 0.7, 0.05), (2.95, 3.4, T - 0.05), bevel=0.02, mat="wood_dark")
    lib.box("desk_edge", (1.9, 0.02, 0.025), (2.95, 3.045, T - 0.04), bevel=0.006, mat="cream")
    for x in (2.05, 3.85):
        for y in (3.1, 3.7):
            lib.box("desk_leg", (0.05, 0.05, 0.7), (x, y, F), bevel=0.012, mat="plastic_black")
        lib.box("desk_rail", (0.05, 0.6, 0.04), (x, 3.4, F + 0.1), bevel=0.01, mat="plastic_black")
    lib.box("desk_back", (1.75, 0.03, 0.2), (2.95, 3.72, T - 0.28), bevel=0.01, mat="plastic_black")
    # black mat with white contour lines
    lib.box("desk_mat", (1.1, 0.3, 0.02), (2.8, 3.23, T), bevel=0.008, mat="plastic_black")
    for cx, cy, rx, ry, ph in ((2.42, 3.14, 0.08, 0.04, 0.0), (2.42, 3.14, 0.13, 0.06, 1.0),
                               (3.0, 3.3, 0.07, 0.04, 2.0), (3.0, 3.3, 0.12, 0.065, 0.5),
                               (3.28, 3.15, 0.05, 0.04, 1.5)):
        lib.tube("contour", loop(cx, cy, T + 0.02, rx, ry, 0.15, ph=ph), 0.0045, sides=4, smooth=True, mat="cream")

    # monitor on a stand, light bar on top
    lib.box("mon_base", (0.26, 0.17, 0.02), (2.7, 3.6, T), bevel=0.008, mat="plastic_black")
    lib.box("mon_neck", (0.05, 0.03, 0.32), (2.7, 3.645, T + 0.02), bevel=0.01, mat="plastic_black")
    lib.box("mon_panel", (0.68, 0.035, 0.4), (2.7, 3.6, T + 0.22), bevel=0.012, mat="plastic_black")
    lib.box("mon_back", (0.4, 0.04, 0.22), (2.7, 3.63, T + 0.3), bevel=0.02, mat="plastic_black")
    lib.box("lightbar", (0.52, 0.06, 0.032), (2.7, 3.585, T + 0.62), bevel=0.01, mat="fur_charcoal")
    lib.box("lightbar_glow", (0.44, 0.02, 0.008), (2.7, 3.565, T + 0.612), bevel=0.003,
            mat=lib.emit("tube_white", 3.0))
    lib.box("lightbar_clip", (0.06, 0.05, 0.06), (2.7, 3.64, T + 0.58), bevel=0.01, mat="fur_charcoal")
    lib.sign("monitor", (0.6, 0.34), (2.7, 3.6 - 0.0175 - 0.002, T + 0.42), mat=lib.emit("screen_blue", 2.5))
    # small clock under the monitor
    lib.box("clock", (0.17, 0.05, 0.075), (2.7, 3.455, T), bevel=0.012, mat="plastic_black")
    lib.sign("clock", (0.14, 0.05), (2.7, 3.43 - 0.005, T + 0.0375), mat="screen_blue")  # 5 mm proud: no flicker

    # PC tower: glass side faces the open (east) side of the dollhouse, three blue fans on the front
    lib.box("pc_case", (0.3, 0.46, 0.52), (PC[0], PC[1], T), bevel=0.02, mat="plastic_black")
    lib.box("glow_pc", (0.012, 0.38, 0.4), (3.823, 3.47, T + 0.06), bevel=0.004, mat=lib.emit("rgb_magenta", 4.0))
    lib.box("pc_gpu", (0.012, 0.26, 0.05), (3.832, 3.44, T + 0.24), bevel=0.004, mat="fur_charcoal")
    lib.blob("pc_fan_hub", (0.012, 0.09, 0.09), (3.832, 3.58, T + 0.4), mat="fur_charcoal", anchor="center",
             segments=10, rings=6)
    for z in (T + 0.12, T + 0.26, T + 0.4):
        ring = [(3.67 + 0.06 * math.cos(t), 3.235, z + 0.06 * math.sin(t)) for t in (i * math.tau / 10 for i in range(11))]
        lib.tube("pc_fan", ring, 0.009, sides=4, smooth=True, mat="screen_blue")
    lib.box("pc_top_vent", (0.22, 0.36, 0.008), (3.67, 3.47, T + 0.52), bevel=0.003, mat="fur_charcoal")
    lib.blob("pc_sticker", (0.004, 0.05, 0.06), (3.825, 3.33, T + 0.08), mat="auto_yellow", segments=6, rings=4)

    # headphones on a wooden stand
    lib.box("hp_stand_base", (0.13, 0.11, 0.02), (3.3, 3.5, T), bevel=0.008, mat="wood_light")
    lib.box("hp_stand_post", (0.035, 0.03, 0.28), (3.3, 3.5, T + 0.02), bevel=0.008, mat="wood_light")
    lib.box("hp_stand_top", (0.11, 0.05, 0.03), (3.3, 3.5, T + 0.29), bevel=0.01, mat="wood_light")
    lib.tube("hp_band", [(3.215, 3.5, T + 0.2), (3.235, 3.5, T + 0.3), (3.3, 3.5, T + 0.335), (3.365, 3.5, T + 0.3),
                         (3.385, 3.5, T + 0.2)], 0.016, sides=8, smooth=True, mat="plastic_black")
    for x in (3.215, 3.385):
        lib.blob("hp_cup", (0.045, 0.085, 0.1), (x, 3.5, T + 0.18), mat="plastic_black", anchor="center")
        lib.blob("hp_pad", (0.02, 0.07, 0.085), (x + (0.022 if x < 3.3 else -0.022), 3.5, T + 0.18),
                 mat="fur_charcoal", anchor="center", segments=10, rings=6)

    # tripod with a camera at the desk's left, nosily aimed at the bed
    ax, ay, top = 1.84, 3.47, F + 1.02
    for a in (90, 210, 330):
        r = math.radians(a)
        lib.tube("tripod_leg", [(ax, ay, top), (ax + 0.15 * math.cos(r), ay + 0.15 * math.sin(r), F + 0.014)], 0.013,
                 sides=6, mat="plastic_black")
    lib.cyl("tripod_column", 0.018, 0.12, (ax, ay, top - 0.02), mat="plastic_black")
    lib.box("camera_body", (0.12, 0.07, 0.08), (ax, ay, top + 0.1), rot=(0, 0, -35), bevel=0.012, mat="plastic_black")
    lib.cyl("camera_lens", 0.028, 0.06, (ax - 0.04, ay - 0.06, top + 0.14), rot=(90, 0, -35), sides=10,
            mat="fur_charcoal", anchor="center")


def build_keyboard():
    """Detent: a custom board, slate case, cream caps, red escape, yellow enter, a steel knob."""
    kx, ky, kz = 2.68, 3.2, T + 0.02
    parts = [lib.box("kb_case", (0.46, 0.155, 0.026), (kx, ky, kz), bevel=0.01, mat="slate")]
    pitch, cap = 0.031, 0.026
    x0 = kx - 0.215 + cap / 2
    for row in range(4):
        y = ky + 0.048 - row * pitch
        cols = 12 if row < 3 else 0
        for col in range(cols):
            m = "cream"
            if row == 0 and col == 0:
                m = "cloth_red"
            elif row == 1 and col == 11:
                m = "auto_yellow"
            elif col in (0, 11):
                m = "lavender"
            parts.append(lib.box("kb_key", (cap, cap, 0.016), (x0 + col * pitch, y, kz + 0.026), bevel=0.005, mat=m))
        if row == 3:  # bottom row: two mods, the spacebar, two mods
            for cx, w, m in ((x0, cap, "lavender"), (x0 + pitch, cap, "lavender"),
                             (x0 + 5.5 * pitch, 7 * pitch - 0.005, "cream"),
                             (x0 + 10 * pitch, cap, "lavender"), (x0 + 11 * pitch, cap, "lavender")):
                parts.append(lib.box("kb_key", (w, cap, 0.016), (cx, y, kz + 0.026), bevel=0.005, mat=m))
    parts.append(lib.cyl("kb_knob", 0.016, 0.022, (kx + 0.203, ky + 0.048, kz + 0.026), sides=12, bevel=0.005,
                         mat="steel"))
    kb = lib.join(parts, "keyboard")
    lib.zone("keyboard", (0.46, 0.16, 0.04), (kx, ky, kz + 0.044), floor=1)
    lib.point("detent", (kx, ky, kz + 0.1), "card", "Detent", 0.7)
    return kb


def build_dyn():
    # mouse on the mat
    lib.dyn(lib.join([lib.blob("mouse_shell", (0.065, 0.105, 0.042), (3.12, 3.2, T + 0.02), mat="plastic_black"),
                      lib.blob("mouse_wheel", (0.012, 0.022, 0.015), (3.12, 3.225, T + 0.055), mat="steel",
                               anchor="center", segments=8, rings=5)], "mouse"), 0.1)
    # steel bottle near the front edge
    lib.dyn(lib.join([lib.cyl("bottle_body", 0.042, 0.22, (3.44, 3.13, T), sides=14, bevel=0.012, mat="steel"),
                      lib.cyl("bottle_cap", 0.034, 0.045, (3.44, 3.13, T + 0.22), sides=12, bevel=0.01,
                              mat="plastic_black")], "bottle"), 0.7)
    # puzzle cube, three visible faces stickered
    cx, cy, s = 2.13, 3.15, 0.066
    cube = [lib.box("cube_core", (s, s, s), (cx, cy, T), bevel=0.008, mat="plastic_black")]
    st, off = 0.026, s / 4
    for i in (-1, 1):
        for j in (-1, 1):
            cube.append(lib.box("st", (st, st, 0.004), (cx + i * off, cy + j * off, T + s), bevel=0.002,
                                mat="cream"))
            cube.append(lib.box("st", (st, 0.004, st), (cx + i * off, cy - s / 2 - 0.002, T + s / 2 + j * off),
                                anchor="center", bevel=0.002, mat="cloth_red" if i * j > 0 else "leaf_light"))
            cube.append(lib.box("st", (0.004, st, st), (cx + s / 2 + 0.002, cy + i * off, T + s / 2 + j * off),
                                anchor="center", bevel=0.002, mat="auto_yellow" if i * j > 0 else "tarp_blue"))
    lib.dyn(lib.join(cube, "cube"), 0.09)
    # toy snake, coiled on the front right corner of the desk, tail over the edge
    z = T + 0.018
    body = [(3.86, 3.06, z - 0.07), (3.86, 3.075, z), (3.78, 3.12, z), (3.7, 3.08, z), (3.62, 3.13, z),
            (3.56, 3.09, z)]
    lib.dyn(lib.join([lib.tube("snake_body", body, 0.018, sides=8, smooth=True, mat="terracotta"),
                      lib.blob("snake_head", (0.05, 0.035, 0.03), (3.53, 3.1, z), mat="terracotta", anchor="center",
                               segments=10, rings=6),
                      lib.blob("snake_eye", (0.01, 0.01, 0.01), (3.52, 3.085, z + 0.012), mat="plastic_black",
                               anchor="center", segments=6, rings=4),
                      lib.blob("snake_eye", (0.01, 0.01, 0.01), (3.52, 3.115, z + 0.012), mat="plastic_black",
                               anchor="center", segments=6, rings=4)]
                     + [lib.cyl("snake_band", 0.02, 0.012, p, rot=(90, 0, 60), sides=8, bevel=0, mat="auto_yellow",
                                anchor="center") for p in ((3.74, 3.1, z), (3.65, 3.105, z))], "snake"), 0.12)

    # desk chair: five-star base, gas lift, seat, back, arms. Heavy, and it only slides (extra `slide`).
    px, py = 2.95, 2.55
    chair = []
    for k in range(5):
        a = math.radians(90 + k * 72)
        ex, ey = px + 0.28 * math.cos(a), py + 0.28 * math.sin(a)
        chair.append(lib.tube("chair_spoke", [(px, py, F + 0.1), (ex, ey, F + 0.07)], 0.022, sides=6,
                              mat="plastic_black"))
        chair.append(lib.blob("chair_caster", (0.06, 0.06, 0.06), (ex, ey, F), mat="fur_charcoal", segments=8, rings=5))
    chair.append(lib.cyl("chair_lift", 0.03, 0.27, (px, py, F + 0.08), mat="steel"))
    chair.append(lib.box("chair_plate", (0.22, 0.22, 0.03), (px, py, F + 0.34), bevel=0.01, mat="plastic_black"))
    chair.append(lib.box("chair_seat", (0.5, 0.48, 0.08), (px, py, F + 0.37), bevel=0.035, mat="fur_charcoal"))
    chair.append(lib.tube("chair_spine", [(px, py - 0.12, F + 0.37), (px, py - 0.28, F + 0.4),
                                          (px, py - 0.29, F + 0.6)], 0.022, sides=6, mat="plastic_black"))
    chair.append(lib.box("chair_back", (0.46, 0.07, 0.48), (px, py - 0.29, F + 0.56), rot=(-8, 0, 0), bevel=0.03,
                         mat="fur_charcoal"))
    for sx in (-1, 1):
        x = px + sx * 0.25
        chair.append(lib.tube("chair_arm", [(x, py - 0.2, F + 0.42), (x, py - 0.12, F + 0.62),
                                            (x, py + 0.12, F + 0.62)], 0.018, sides=6, mat="plastic_black"))
        chair.append(lib.box("chair_armpad", (0.06, 0.22, 0.03), (x, py, F + 0.61), bevel=0.012, mat="plastic_black"))
    chair_obj = lib.dyn(lib.join(chair, "chair"), 14.0, slide=1)  # slide: the engine never lets it tip
    seat = lib.collider_box("chair_seat", (0.5, 0.48, 0.1), (px, py, F + 0.35))
    back = lib.collider_box("chair_back", (0.46, 0.1, 0.5), (px, py - 0.29, F + 0.56))
    # the star base: without it the cat walks under the seat and never pushes the chair
    base = lib.collider_box("chair_base", (0.5, 0.5, 0.14), (px, py, F))
    lib.set_parent([seat, back, base], chair_obj)


def build_furniture():
    # steel almirah on the west wall (y -1.8..0.0), a suitcase on top
    lib.box("almirah", (0.5, 1.8, 1.9), (-0.25, -0.9, F + 0.06), bevel=0.03, mat="tin")
    lib.box("almirah_plinth", (0.46, 1.74, 0.06), (-0.25, -0.9, F), bevel=0.01, mat="plastic_black")
    lib.box("almirah_seam", (0.01, 0.02, 1.8), (0.005, -0.9, F + 0.1), bevel=0.003, mat="slate")
    for y in (-1.33, -0.47):
        lib.box("almirah_panel", (0.012, 0.7, 0.6), (0.004, y, F + 1.1), bevel=0.006, mat="steel")
    lib.box("almirah_handle", (0.03, 0.025, 0.24), (0.02, -0.96, F + 0.9), bevel=0.008, mat="steel")
    lib.blob("almirah_lock", (0.02, 0.035, 0.035), (0.01, -0.84, F + 1.04), mat="plastic_black", anchor="center",
             segments=8, rings=5)
    lib.box("suitcase", (0.42, 0.66, 0.2), (-0.24, -1.3, F + 1.96), rot=(0, 0, 4), bevel=0.04, mat="tarp_blue")
    lib.tube("suitcase_handle", [(-0.06, -1.36, F + 2.16), (-0.06, -1.36, F + 2.2), (-0.06, -1.22, F + 2.2),
                                 (-0.06, -1.22, F + 2.16)], 0.012, sides=4, mat="plastic_black")

    # closed bathroom door on the west wall (y 0.2..1.1), with a tower bolt
    lib.box("bath_door", (0.04, 0.9, 2.06), (-0.48, 0.65, F + 0.01), bevel=0.012, mat="wood_light")
    for y in (0.17, 1.13):
        lib.box("bath_jamb", (0.06, 0.07, 2.12), (-0.47, y, F), bevel=0.012, mat="wood_dark")
    lib.box("bath_head", (0.06, 1.03, 0.07), (-0.47, 0.65, F + 2.1), bevel=0.012, mat="wood_dark")
    for z in (F + 0.55, F + 1.45):
        lib.box("bath_panel", (0.012, 0.66, 0.7), (-0.455, 0.65, z - 0.35), bevel=0.005, mat="wood_dark")
    lib.blob("bath_knob", (0.05, 0.05, 0.05), (-0.44, 1.0, F + 1.0), mat="steel", anchor="center", segments=8,
             rings=6)
    lib.box("bath_bolt", (0.02, 0.12, 0.03), (-0.45, 1.0, F + 1.7), bevel=0.006, mat="steel")

    # posters above the bed on the west wall (backing boards, signs 2 mm proud, facing +x);
    # home lines this wall with mint to x -0.47, so the boards sit on that face, not inside it
    for pid, y, z, w, h, m in (("poster_a", 2.2, F + 1.45, 0.46, 0.64, "auto_yellow"),
                               ("poster_b", 2.95, F + 1.6, 0.5, 0.36, "wall_sky")):
        lib.box("poster_board", (0.02, w + 0.04, h + 0.04), (-0.46, y, z), anchor="center", bevel=0.006,
                mat="plastic_black")
        lib.sign(pid, (w, h), (-0.446, y, z), rot=(0, 0, 90), mat=m)

    # rug (a dhurrie of stacked ellipses), floor cushion
    for (a, b, h, m) in ((1.15, 0.78, 0.02, "cloth_red"), (1.0, 0.65, 0.026, "cream"), (0.8, 0.48, 0.03, "cloth_red"),
                         (0.45, 0.22, 0.034, "auto_yellow")):
        lib.extrude("rug", ellipse(a, b, 24), h, (2.1, 1.25, F), bevel=0.006, mat=m)
    lib.blob("cushion", (0.56, 0.56, 0.17), (1.3, 0.45, F - 0.012), rot=(0, 0, 20), mat="plum")
    # books by the cushion, a backpack slumped against the almirah
    for k, (m, rz) in enumerate((("tarp_blue", 8), ("auto_yellow", -6), ("leaf_dark", 14))):
        lib.box("book", (0.17, 0.24, 0.04), (1.88, 0.2, F + k * 0.04), rot=(0, 0, rz), bevel=0.01, mat=m)
    lib.blob("backpack", (0.2, 0.32, 0.44), (0.13, -0.35, F), rot=(0, -12, 0), mat="slate")
    lib.blob("backpack_pocket", (0.08, 0.22, 0.2), (0.24, -0.35, F + 0.04), rot=(0, -12, 0), mat="indigo")
    lib.tube("backpack_strap", [(0.08, -0.45, F + 0.38), (0.13, -0.35, F + 0.46), (0.08, -0.25, F + 0.38)], 0.02,
             sides=6, smooth=True, mat="plastic_black")
    # pedestal fan in the south-east corner, turned toward the bed
    lib.cyl("fan_base", 0.19, 0.05, (3.85, -1.3, F), sides=14, bevel=0.02, mat="cream")
    lib.cyl("fan_pole", 0.022, 1.05, (3.85, -1.3, F + 0.05), mat="steel")
    pivot = lib.empty("fan_pivot", (3.85, -1.3, F + 1.17), rot=(0, 0, -138))
    head = [lib.blob("fan_motor", (0.17, 0.22, 0.17), (0, 0.11, 0), mat="cream", anchor="center", parent=pivot),
            lib.blob("fan_badge", (0.07, 0.03, 0.07), (0, -0.13, 0), mat="wall_sky", anchor="center", parent=pivot)]
    for y, r in ((-0.03, 0.24), (-0.12, 0.2)):
        ring = [(r * math.cos(t), y, r * math.sin(t)) for t in (i * math.tau / 16 for i in range(17))]
        head.append(lib.tube("fan_guard", ring, 0.009, sides=4, smooth=True, mat="steel", parent=pivot))
    for a in (0, 90):  # front guard spokes: they hold the badge
        ca, sa = math.cos(math.radians(a)) * 0.2, math.sin(math.radians(a)) * 0.2
        head.append(lib.tube("fan_spoke", [(-ca, -0.12, -sa), (ca, -0.12, sa)], 0.007, sides=4, mat="steel",
                             parent=pivot))
    # the blades are their own node so the engine can spin them: origin on the axis, which is its local Y
    blades = []
    for a in (0, 120, 240):
        ra = math.radians(a)
        blades.append(lib.blob("fan_blade", (0.13, 0.02, 0.2), (0.11 * math.sin(ra), -0.07, 0.11 * math.cos(ra)),
                               rot=(0, a, 0), mat="wall_sky", anchor="center", parent=pivot))
    blades = lib.join(blades, "fan_blades", parent=pivot)
    lib.join(head, "fan_head")
    lib.set_parent(blades, pivot.parent)
    bpy.data.objects.remove(pivot)
    lib.point("fan", (3.62, -1.22, F + 0.4), "fan", "Fan", 0.9)
    lib.blob("cushion_button", (0.05, 0.05, 0.03), (1.3, 0.45, F + 0.14), mat="lavender", segments=8, rings=5)


def build_stage():
    """Stand-in floor and north/west walls for previews only (home owns the real ones). Not exported."""
    stage = lib.empty("stage")
    stage.parent = None
    W, H = 0.2, 2.8
    for name, size, loc in (("st_floor", (5.0, 6.0, 0.1), (1.9, 0.9, F - 0.1)),
                            ("st_n_left", (0.9, W, H), (-0.25, 3.9, F)),
                            ("st_n_right", (2.9, W, H), (3.05, 3.9, F)),
                            ("st_n_low", (1.4, W, 0.9), (0.9, 3.9, F)),
                            ("st_n_high", (1.4, W, 0.7), (0.9, 3.9, F + 2.1)),
                            ("st_w", (W, 6.0, H), (-0.6, 0.9, F))):
        lib.box(name, size, loc, bevel=0.02, mat="concrete" if name == "st_floor" else "lavender", parent=stage)
    return stage


def main():
    lib.reset()
    root = lib.asset("room_root", kind="prop")
    lib.tag(root, floor=1)

    build_bed()
    human = build_human()
    build_bedside()
    build_bedclock()
    build_bowl_corner()
    build_window()
    build_desk()
    build_keyboard()
    build_dyn()
    build_furniture()

    # everything static and untagged becomes one node (one primitive per material)
    keep = ("keyboard", "human", "bedclock", "bowl", "bag_food", "fan_blades")
    static = [o for o in root.children if o.type == "MESH" and not o.name.startswith(lib.PREFIXES)
              and o.name not in keep]
    lib.join(static, "room_static")

    # marks
    lib.empty("spawn_cat_bed", (0.72, 2.95, M + 0.07))  # rot 0: facing -y (south)
    lib.point("about", (0.1, 3.05, M + 0.5), "card", "Yatharth", 1.0)
    lib.point("window", (0.9, 3.55, F + 0.95), "look", "Window", 0.9)
    lib.point("pc", (2.7, 3.35, T + 0.45), "thought", "His PC", 0.8)
    lib.point("locked_bath", (-0.2, 0.65, F + 0.3), "thought", "Bathroom", 0.9)
    # the cat may sit on the PC case (col_pc makes its top solid), looking across the room toward the bed
    lib.point("perch_case", (PC[0], PC[1], T + 0.52 + 0.18), "perch", "Sit on the PC", 1.6)  # reaches the floor in front of the desk
    lib.empty("spawn_perch_case", (PC[0], PC[1], T + 0.53), rot=(0, 0, -35))
    lib.cam("intro_bed", (1.9, 1.5, F + 1.75), (0.35, 3.05, M + 0.15))
    lib.cam("intro_room", (4.25, -1.95, F + 2.75), (1.6, 1.4, F + 0.4), fov=55.0)
    lib.cam("window", (0.9, 4.1, F + 1.5), (0.9, 9.0, F + 1.3))  # just outside the glass, per CONTRACT 4.2
    lib.light("monitor", (2.7, 3.3, T + 0.4), "screen_blue", radius=2.5, intensity=1.0, flicker=1)
    lib.light("pc", (3.95, 3.45, T + 0.25), "rgb_magenta", radius=1.8, intensity=0.9)
    lib.light("nightlamp", (1.55, 3.55, B + 0.3), "amber_window", radius=2.2, intensity=0.5)

    # colliders (the chair's two are children of dyn_chair)
    lib.collider_box("bed", (1.5, 2.1, 0.5), (0.35, 2.65, F))
    lib.collider_box("headboard", (1.5, 0.1, 0.85), (0.35, 3.66, F))
    lib.collider_box("bedside", (0.45, 0.45, 0.55), (1.425, 3.475, F))
    lib.collider_box("desk", (1.9, 0.7, 0.06), (2.95, 3.4, T - 0.06))
    lib.collider_box("almirah", (0.5, 1.8, 1.96), (-0.25, -0.9, F))
    lib.collider_box("pc", (0.3, 0.46, 0.52), (PC[0], PC[1], T))
    lib.collider_box("monitor", (0.68, 0.17, 0.66), (2.7, 3.6, T))

    stage = build_stage()
    prefix = f"tools/blender/out/previews/{NAME}"
    lib.render_preview(prefix, views=("iso", "top"))
    lib.render_preview(prefix + "_bed", views=("iso",), focus=((0.35, 2.85, M + 0.2), 0.85))
    lib.render_preview(prefix + "_head", views=("iso",), focus=((0.05, 3.3, M + 0.25), 0.3))
    lib.render_preview(prefix + "_desk", views=("iso",), focus=((2.95, 3.35, T + 0.25), 0.7))
    lib.render_preview(prefix + "_bedside", views=("iso", "front"), focus=((1.42, 3.45, B + 0.1), 0.38))
    lib.render_preview(prefix + "_glasses", views=("iso",), focus=((1.36, 3.33, B + 0.04), 0.14))
    lib.render_preview(prefix + "_cord", views=("iso", "side"), focus=((1.6, 3.5, F + 0.35), 0.5))
    lib.render_preview(prefix + "_pc", views=("iso",), focus=((PC[0], PC[1], T + 0.3), 0.5))
    lib.render_preview(prefix + "_bowl", views=("iso",), focus=((2.05, -1.8, F + 0.2), 0.45))
    for o in stage.children:  # the stand-in north wall would hide the bag's printed front
        o.hide_render = o.name != "st_floor"
    lib.render_preview(prefix + "_bowlback", views=("back", "top"), focus=((2.05, -1.8, F + 0.2), 0.45))
    for o in stage.children:
        o.hide_render = False
    lib.export_glb(f"public/models/{NAME}.glb", objects=[root])
    lib.save_blend(f"tools/blender/out/{NAME}.blend")


lib.run(main)
