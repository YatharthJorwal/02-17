"""His building, "B-2/17": a two-storey Delhi apartment house with a lift, seen from the street and as a dollhouse.
Spec: docs/CONTRACT.md 3 (cut-away, zones) and 4.1 (plan and coordinates). Blender frame: x east, y north, front -Y.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_home.py
Writes public/models/home.glb, tools/blender/out/home.blend and tools/blender/out/previews/home_*.png.
"""
import math
import os
import sys
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402
import bpy  # noqa: E402

NAME = "home"
WALL = "lavender"
STUB = 0.12  # kerb left by a hidden wall (CONTRACT 3, dollhouse)
B = defaultdict(list)  # bucket name -> pieces, joined and tagged at the end
_cols = defaultdict(int)

# one node per (floor, cut, hide_in) combination
BUCKETS = [
    ("f0_shell", dict(floor=0)),
    ("f0_cutwall", dict(floor=0, hide_in="hall0,lift")),
    ("f0_ceil", dict(floor=0, cut="ceil")),
    ("f1_shell", dict(floor=1)),
    ("f1_cutwall", dict(floor=1, hide_in="hall1,room,lift")),
    ("f1_part", dict(floor=1, hide_in="room")),
    ("f1_ceil", dict(floor=1, cut="ceil")),
    ("roof", dict(floor=2, cut="roof")),
]


def bx(bucket, x0, x1, y0, y1, z0, z1, m=WALL, bevel=None):
    o = lib.box("p", (x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, z0), bevel=bevel, mat=m)
    if bucket:
        B[bucket].append(o)
    return o


def add(bucket, o):
    B[bucket].append(o)
    return o


def col(name, x0, x1, y0, y1, z0, z1, parent=None):
    _cols[name] += 1
    if _cols[name] > 1:
        name = f"{name}_{_cols[name]}"
    return lib.collider_box(name, (x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, z0), parent=parent)


def wall(bucket, cut, name, x0, x1, y0, y1, z0, z1, m=WALL, stub=True):
    """Visible wall piece + its collider. With a cut bucket the piece hides, leaving a stub in `bucket`."""
    if cut and stub:
        bx(bucket, x0, x1, y0, y1, z0, z0 + STUB, m)
        bx(cut, x0, x1, y0, y1, z0 + STUB, z1, m)
    else:
        bx(cut or bucket, x0, x1, y0, y1, z0, z1, m)
    col(name, x0, x1, y0, y1, z0, z1)


def face_box(bucket, face, d0, d1, u0, u1, z0, z1, m, bevel=None):
    """Box on the outside of a wall face: d = distance out from the face, u = along it."""
    if face == "s":
        return bx(bucket, u0, u1, -4.0 - d1, -4.0 - d0, z0, z1, m, bevel)
    if face == "n":
        return bx(bucket, u0, u1, 4.0 + d0, 4.0 + d1, z0, z1, m, bevel)
    if face == "e":
        return bx(bucket, 4.5 + d0, 4.5 + d1, u0, u1, z0, z1, m, bevel)
    return bx(bucket, -4.5 - d1, -4.5 - d0, u0, u1, z0, z1, m, bevel)


_curtains = iter(["cloth_red", "plum", "wall_ochre", "tarp_blue", "cloth_red", "plum", "wall_ochre"] * 3)


def window(bucket, face, u, zb, w, h, lit, pane=True, grille=True):
    """Delhi window on a wall face: pane (glowing or dark), cream frame, sill, chhajja sunshade, black grille."""
    u0, u1, zt = u - w / 2, u + w / 2, zb + h
    if pane:
        face_box(bucket, face, 0, 0.03, u0, u1, zb, zt, lib.emit("amber_window") if lit else "navy", 0.005)
        if lit:  # a curtain drawn over part of the glow
            side = u0 if (int(u * 10) % 2) else u1 - w * 0.32
            face_box(bucket, face, 0.03, 0.045, side, side + w * 0.32, zb + 0.04, zt - 0.03, next(_curtains), 0.005)
    face_box(bucket, face, 0, 0.07, u0 - 0.07, u0, zb, zt, "cream", 0.015)
    face_box(bucket, face, 0, 0.07, u1, u1 + 0.07, zb, zt, "cream", 0.015)
    face_box(bucket, face, 0, 0.07, u0 - 0.07, u1 + 0.07, zt, zt + 0.07, "cream", 0.015)
    face_box(bucket, face, 0, 0.15, u0 - 0.12, u1 + 0.12, zb - 0.08, zb, "concrete", 0.02)
    face_box(bucket, face, 0, 0.34, u0 - 0.18, u1 + 0.18, zt + 0.2, zt + 0.28, "cream", 0.025)
    if grille:
        n = max(2, round(w / 0.3))
        for i in range(1, n):
            uu = u0 + i * w / n
            face_box(bucket, face, 0.08, 0.105, uu - 0.012, uu + 0.012, zb, zt, "plastic_black", 0)
        for k in (1,):
            zz = zb + h * k / 2
            face_box(bucket, face, 0.08, 0.11, u0, u1, zz - 0.015, zz + 0.015, "plastic_black", 0)


def closed_door(name, x0, x1, z0, floor):
    """Locked flat door in the hall line wall (y -2.2..-2.0), facing the hall: frame, leaf, padlock, collider."""
    ps = []
    ps.append(bx(None, x0, x0 + 0.07, -2.24, -1.96, z0, z0 + 2.1, "wood_dark", 0.015))
    ps.append(bx(None, x1 - 0.07, x1, -2.24, -1.96, z0, z0 + 2.1, "wood_dark", 0.015))
    ps.append(bx(None, x0, x1, -2.24, -1.96, z0 + 2.03, z0 + 2.12, "wood_dark", 0.015))
    ps.append(bx(None, x0 + 0.07, x1 - 0.07, -2.15, -2.07, z0, z0 + 2.03, "wood_light", 0.02))
    for zz in (z0 + 0.2, z0 + 1.15):  # raised panels on the hall side
        ps.append(bx(None, x0 + 0.17, x1 - 0.17, -2.18, -2.15, zz, zz + 0.75, "wood_light", 0.015))
    ps.append(bx(None, x1 - 0.3, x1 - 0.12, -2.2, -2.15, z0 + 1.02, z0 + 1.08, "steel", 0.01))  # latch
    ps.append(bx(None, x1 - 0.24, x1 - 0.14, -2.25, -2.19, z0 + 0.9, z0 + 1.0, "auto_yellow", 0.012))  # padlock
    ps.append(lib.tube("shackle", [(x1 - 0.22, -2.22, 1.0 + z0), (x1 - 0.22, -2.22, z0 + 1.05),
                                   (x1 - 0.16, -2.22, z0 + 1.05), (x1 - 0.16, -2.22, z0 + 1.0)], 0.01,
                       mat="steel"))
    ps.append(lib.blob("knob", (0.07, 0.06, 0.07), (x1 - 0.2, -2.19, z0 + 1.2), mat="steel", anchor="center"))
    lib.join(ps, name, floor=floor)
    col(name, x0, x1, -2.2, -2.0, z0, z0 + 2.12)


def nameplate(sign_id, bucket, x, z, **props):
    bx(bucket, x - 0.21, x + 0.21, -2.225, -2.2, z - 0.13, z + 0.13, "wood_dark", 0.008)
    lib.sign(sign_id, (0.36, 0.2), (x, -2.228, z), mat="cream", **props)


def gate(gid, z0, floor):
    """Collapsible steel grille gate in the shaft's east opening, closed. The engine slides it along +y."""
    x, y0, y1, h = -2.6, -3.6, -2.4, 2.08
    ps = []
    for i in range(11):
        y = y0 + 0.03 + i * (y1 - y0 - 0.06) / 10
        ps.append(bx(None, x - 0.02, x + 0.02, y - 0.015, y + 0.015, z0 + 0.02, z0 + h, "steel", 0))
    for zz in (z0 + 0.02, z0 + h / 2, z0 + h - 0.05):
        ps.append(bx(None, x - 0.03, x + 0.03, y0, y1, zz, zz + 0.05, "steel", 0.01))
    for lo, hi in ((z0 + 0.12, z0 + 0.98), (z0 + 1.12, z0 + 1.95)):
        pts = [(x, y0 + 0.03 + i * (y1 - y0 - 0.06) / 10, lo if i % 2 == 0 else hi) for i in range(11)]
        ps.append(lib.tube("lattice", pts, 0.012, sides=4, mat="steel"))
    ps.append(bx(None, x - 0.06, x + 0.06, y1 - 0.12, y1 - 0.04, z0 + 0.95, z0 + 1.1, "plastic_black", 0.015))
    g = lib.join(ps, "lift_gate_" + gid, floor=floor)
    lib.origin_to_center(g)
    c = col("lift_gate_" + gid, x - 0.04, x + 0.04, y0, y1, z0, z0 + h)
    lib.set_parent(c, g)
    return g


def side_stairs():
    """East wall. Up toward the street, from a locked grille to the first-floor hall."""
    shell, cut = "f0_shell", "f1_cutwall"
    x0, x1 = 4.5, 5.48
    low, high = -0.45, 3.1
    start, end = 2.54, -2.36
    count = 20
    run, rise = (start - end) / count, (high - low) / count
    iron = "plastic_black"

    # Landings and a cantilevered concrete flight. Leave the space below the steps open.
    bx(shell, x0, x1, start, 3.65, -1.3, low, "slate", 0.02)
    col("stairs_base", x0, x1, start, 3.65, -1.3, low)
    bx(shell, x0, x1, -3.85, end, 2.9, high, "concrete", 0.015)
    col("stairs_top", x0, x1, -3.85, end, 2.9, high)
    for i in range(count):
        y, z = start - i * run, low + (i + 1) * rise
        bx(shell, x0, x1, y - run, y, z - 0.31, z, "concrete", 0.008)
        bx(shell, x0, x1 + 0.01, y - 0.055, y + 0.01, z - 0.04, z + 0.005, "cream", 0.005)
        bx(shell, x1 - 0.07, x1 - 0.04, y - 0.06, y - 0.03, z, z + 1.22, iron, 0)
        col("stairs_edge", x1 - 0.08, x1, y - run, y, z - 0.3, z + 1.22)
    angle = math.atan2(rise, run)
    lib.collider_box("stairs_flight", (x1 - x0, count * math.hypot(run, rise), 0.24),
                     ((x0 + x1) / 2, (start + end) / 2, (high + low) / 2 - 0.06),
                     rot=(-math.degrees(angle), 0, 0), anchor="center")

    # Rail wraps around the top landing. Cut it with the east wall in the hallway view.
    rail = x1 - 0.055
    for i in range(7):
        y = -3.82 + i * 0.22
        bx(cut, rail - 0.02, rail + 0.02, y - 0.02, y + 0.02, high, high + 1.22, iron, 0)
    for i in range(4):
        x = 4.6 + i * 0.21
        bx(cut, x, x + 0.035, -3.84, -3.8, high, high + 1.22, iron, 0)
    for h in (0.38, 1.22):
        add(shell, lib.tube("rail", [(rail, start, low + h + rise), (rail, end + run, high + h)], 0.035, mat=iron))
        add(cut, lib.tube("rail", [(rail, end + run, high + h), (rail, -3.82, high + h),
                                   (x0, -3.82, high + h)], 0.035, mat=iron))
    col("stairs_front", x0, x1, -3.85, -3.78, high, high + 1.22)
    col("stairs_side", rail - 0.04, x1, -3.85, end, high, high + 1.22)

    # Street gate faces the lane. Close the return so the cat cannot slip in behind it.
    for i in range(7):
        x = x0 + i * 0.155
        bx(shell, x, x + 0.04, 3.58, 3.63, low, low + 2.06, iron, 0)
    for h in (0, 0.94, 2.0):
        bx(shell, x0, x1, 3.57, 3.64, low + h, low + h + 0.06, iron, 0)
    col("stairs_return", x0, x1, 3.57, 3.65, low, low + 2.06)
    col("stairs_gate", x1 - 0.08, x1, start, 3.65, low, low + 2.06)

    # The upstairs door backs onto the continuous wall_e1 collider. Show its inner face too.
    def door(bucket, x, y, z, grille=False):
        depth = 0.05 if grille else 0.16
        for u in (y - 0.53, y + 0.46):
            bx(bucket, x - depth, x + depth, u, u + 0.07, z, z + 2.1, iron, 0.008)
        bx(bucket, x - depth, x + depth, y - 0.53, y + 0.53, z + 2.03, z + 2.1, iron, 0.008)
        if grille:
            bx(bucket, x - 0.035, x + 0.035, y - 0.46, y + 0.46, z, z + 0.86, "auto_green", 0.01)
            for i in range(6):
                u = y - 0.35 + i * 0.14
                bx(bucket, x - 0.02, x + 0.02, u - 0.015, u + 0.015, z + 0.84, z + 2.04, iron, 0)
        for side in ([1] if grille else [-1, 1]):
            face = x if grille else (4.5 if side > 0 else 4.3)
            def panel(d, w, a, b, c, e, mat):
                mid = face + side * d
                bx(bucket, mid - w, mid + w, y + a, y + b, z + c, z + e, mat, 0.008)
            if not grille:
                panel(0.025, 0.025, -0.46, 0.46, 0, 2.03, "auto_green")
                for h in (0.15, 1.18):
                    panel(0.06, 0.015, -0.36, 0.36, h, h + 0.7, "tin")
            panel(0.075, 0.025, -0.46, 0.52, 0.97, 1.05, iron)
            panel(0.12, 0.025, 0.25, 0.34, 0.89, 1.01, "steel")
            panel(0.14, 0.04, 0.22, 0.37, 0.8, 0.94, "auto_yellow")
    door(shell, rail, 3.09, low, True)
    door(cut, 4.4, -3.0, high)
    bx("f1_shell", 4.0, 4.28, -3.44, -2.56, high, high + 0.025, "wall_ochre", 0.008)
    lib.point("locked_stairs", (3.94, -3.0, 3.4), "thought", "Stairwell", 0.85)


def main():
    lib.reset()
    root = lib.asset(NAME, kind="building")

    # ------------------------------------------------------------ ground: plinth, skirt, stoop
    bx("f0_shell", -4.6, 4.6, -4.1, 4.1, -1.3, 0.10, "slate", 0.04)  # plinth + skirt to -1.3 (ground at R=28 corners)
    col("ground", -4.6, 4.6, -4.1, 4.1, -1.0, 0.10)
    for x0, x1, y0, y1 in ((-2.5, 4.3, -3.8, -2.2), (2.0, 3.1, -4.0, -3.8), (-2.7, -2.5, -3.6, -2.4)):
        bx("f0_shell", x0, x1, y0, y1, 0.08, 0.105, "terracotta", 0.005)  # red-oxide floor
    # stoop: landing and three steps down to the true ground at R = 28 (d^2/56: 0.65 m at y -5.45);
    # the landing abuts the plinth (no overlap: they would flicker)
    bx("f0_shell", 1.7, 3.4, -4.25, -4.1, -1.3, 0.10, "concrete", 0.03)
    for i, (y0, y1, top) in enumerate(((-4.65, -4.25, -0.09), (-5.05, -4.65, -0.31), (-5.45, -5.05, -0.53))):
        bx("f0_shell", 1.75 + 0.05 * i, 3.35 - 0.05 * i, y0, y1, -1.3, top, "concrete", 0.03)
    bx("f0_shell", 2.15, 2.95, -4.23, -4.05, 0.10, 0.125, "cloth_red", 0.008)  # doormat
    # ramp from the plinth edge (y -4.1) through the treads, its foot 0.07 under the ground at y -5.7
    rise, run = 0.875, 1.6
    ang = math.degrees(math.atan2(rise, run))
    n = (0, -math.sin(math.radians(ang)), math.cos(math.radians(ang)))
    top_mid = (2.55, -4.1 - run / 2, 0.10 - rise / 2)
    lib.collider_box("stoop_ramp", (1.7, math.hypot(rise, run), 0.3),
                     tuple(top_mid[i] - 0.15 * n[i] for i in range(3)), rot=(ang, 0, 0), anchor="center")
    # tulsi chaura beside the stoop
    bx("f0_shell", 3.65, 4.15, -4.7, -4.2, -1.3, 0.25, "terracotta", 0.04)
    bx("f0_shell", 3.6, 4.2, -4.75, -4.15, 0.25, 0.33, "cream", 0.03)
    add("f0_shell", lib.cyl("tulsi_soil", 0.2, 0.05, (3.9, -4.45, 0.33), mat="wood_dark"))
    for i, (dx, dy, s) in enumerate(((0, 0, 0.34), (0.09, 0.07, 0.26), (-0.09, -0.05, 0.28), (0.03, -0.1, 0.22),
                                     (-0.04, 0.08, 0.24), (0, 0.01, 0.2))):
        add("f0_shell", lib.blob("tulsi", (s, s, s * 1.2), (3.9 + dx, -4.45 + dy, 0.36 + 0.13 * (i % 3)),
                                 mat="leaf_dark" if i % 2 else "leaf_light"))
    col("tulsi", 3.6, 4.2, -4.75, -4.15, -0.6, 0.33)

    # ------------------------------------------------------------ walls, floor by floor
    for f in (0, 1):
        z0, zt = 0.10 + 3 * f, 2.96 + 3 * f
        sh, cw = f"f{f}_shell", f"f{f}_cutwall"
        # south (front)
        if f == 0:
            wall(sh, cw, "wall_s0", -4.5, 2.0, -4.0, -3.8, z0, zt)
            wall(sh, cw, "wall_s0", 3.1, 4.5, -4.0, -3.8, z0, zt)
            wall(sh, cw, "wall_s0", 2.0, 3.1, -4.0, -3.8, z0 + 2.1, zt, stub=False)
        else:
            wall(sh, cw, "wall_s1", -4.5, 4.5, -4.0, -3.8, z0, zt)
        # east
        if f == 0:
            wall(sh, cw, "wall_e0", 4.3, 4.5, -3.8, -2.2, z0, zt)
            wall(sh, None, "wall_e0", 4.3, 4.5, -2.2, 3.8, z0, zt)  # the closed flat's side: never hidden
        else:
            wall(sh, cw, "wall_e1", 4.3, 4.5, -3.8, 3.8, z0, zt)
        # west and north
        wall(sh, None, f"wall_w{f}", -4.5, -4.3, -3.8, 3.8, z0, zt)
        if f == 0:
            wall(sh, None, "wall_n0", -4.5, 4.5, 3.8, 4.0, z0, zt)
        else:  # real window hole for his room, x 0.2..1.6, z 4.0..5.2
            wall(sh, None, "wall_n1", -4.5, 0.2, 3.8, 4.0, z0, zt)
            wall(sh, None, "wall_n1", 1.6, 4.5, 3.8, 4.0, z0, zt)
            wall(sh, None, "wall_n1", 0.2, 1.6, 3.8, 4.0, z0, 4.0)
            wall(sh, None, "wall_n1", 0.2, 1.6, 3.8, 4.0, 5.2, zt)
        # hall line y -2.2..-2.0 (lift north wall, flat fronts, his partition)
        if f == 0:
            for a, b in ((-4.3, -1.9), (-1.0, 3.0), (3.9, 4.3)):
                wall(sh, None, "wall_hall0", a, b, -2.2, -2.0, z0, zt)
            for a, b in ((-1.9, -1.0), (3.0, 3.9)):
                wall(sh, None, "wall_hall0", a, b, -2.2, -2.0, z0 + 2.1, zt)
        else:
            for a, b in ((-4.3, -2.0), (-1.1, -0.5)):
                wall(sh, None, "wall_hall1", a, b, -2.2, -2.0, z0, zt)
            wall(sh, None, "wall_hall1", -2.0, -1.1, -2.2, -2.0, z0 + 2.1, zt)
            wall(sh, "f1_part", "wall_part", -0.5, 0.6, -2.2, -2.0, z0, zt)
            wall(sh, "f1_part", "wall_part", 1.5, 4.3, -2.2, -2.0, z0, zt)
            wall(sh, "f1_part", "wall_part", 0.6, 1.5, -2.2, -2.0, z0 + 2.1, zt, stub=False)
            wall(sh, None, "wall_wpart", -0.7, -0.5, -2.0, 3.8, z0, zt)  # neighbour | his room
        # lift shaft east wall around the gate opening
        wall(sh, None, f"wall_shaft{f}", -2.7, -2.5, -3.8, -3.6, z0, zt)
        wall(sh, None, f"wall_shaft{f}", -2.7, -2.5, -2.4, -2.2, z0, zt)
        wall(sh, None, f"wall_shaft{f}", -2.7, -2.5, -3.6, -2.4, z0 + 2.1, zt)

    # his room: mint distemper inside, cream mosaic floor
    for x0, x1, z0, z1 in ((-0.5, 0.2, 3.1, 5.9), (1.6, 4.3, 3.1, 5.9), (0.2, 1.6, 3.1, 4.0), (0.2, 1.6, 5.2, 5.9)):
        bx("f1_shell", x0, x1, 3.77, 3.8, z0, z1, "wall_mint", 0.01)
    bx("f1_shell", -0.5, -0.47, -2.0, 3.77, 3.1, 5.9, "wall_mint", 0.01)
    bx("f1_part", -0.47, 0.6, -2.0, -1.97, 3.1 + STUB, 5.9, "wall_mint", 0.01)
    bx("f1_part", 1.5, 4.27, -2.0, -1.97, 3.1 + STUB, 5.9, "wall_mint", 0.01)
    bx("f1_part", 0.6, 1.5, -2.0, -1.97, 5.2, 5.9, "wall_mint", 0.01)
    bx("f1_cutwall", 4.27, 4.3, -1.97, 3.77, 3.1 + STUB, 5.9, "wall_mint", 0.01)

    # ------------------------------------------------------------ slabs and ceilings
    for x0, x1, y0, y1 in ((-4.5, 4.5, -2.2, 4.0), (-2.7, 4.5, -4.0, -2.2), (-4.5, -4.3, -4.0, -2.2),
                           (-4.3, -2.7, -4.0, -3.8)):  # first-floor slab, lift shaft left open
        bx("f1_shell", x0, x1, y0, y1, 2.96, 3.10, "concrete", 0.01)
        col("slab1", x0, x1, y0, y1, 2.90, 3.10)
    for x0, x1, y0, y1, m in ((-2.5, 4.3, -3.8, -2.2, "terracotta"), (-2.69, -2.5, -3.6, -2.4, "terracotta"),
                              (-0.5, 4.3, -2.0, 3.8, "cream"), (0.6, 1.5, -2.2, -2.0, "cream")):
        bx("f1_shell", x0, x1, y0, y1, 3.08, 3.105, m, 0.005)
    bx("f0_ceil", -2.5, 4.3, -3.8, -2.2, 2.90, 2.96, "cream", 0.01)
    bx("f0_shell", -4.3, 4.3, -2.0, 3.8, 2.90, 2.96, "concrete", 0.01)  # lid over the two closed flats
    for x0, x1, y0, y1 in ((-2.5, 4.3, -3.8, -2.2), (-0.5, 4.3, -2.0, 3.8), (-4.3, -2.7, -3.8, -2.2)):
        bx("f1_ceil", x0, x1, y0, y1, 5.90, 5.96, "cream", 0.01)
    bx("f1_shell", -4.3, -0.7, -2.0, 3.8, 5.90, 5.96, "concrete", 0.01)  # lid over the neighbour's flat
    # cream band at the first-floor slab line
    for x0, x1, y0, y1 in ((-4.57, 4.57, -4.07, -4.0), (-4.57, 4.57, 4.0, 4.07), (4.5, 4.57, -4.0, 4.0),
                           (-4.57, -4.5, -4.0, 4.0)):
        bx("f1_shell", x0, x1, y0, y1, 2.88, 3.14, "cream", 0.02)

    # ------------------------------------------------------------ windows on every face
    W = window
    # front
    W("f0_cutwall", "s", -1.4, 1.0, 1.0, 1.2, True)
    W("f0_cutwall", "s", 0.6, 1.0, 0.9, 1.2, False)
    W("f1_cutwall", "s", -3.5, 4.2, 0.6, 0.9, False)
    W("f1_cutwall", "s", -1.0, 3.9, 1.1, 1.3, True)
    W("f1_cutwall", "s", 3.3, 3.9, 1.0, 1.3, False)
    # east
    W("f0_cutwall", "e", -3.0, 1.2, 0.8, 1.0, True)
    W("f0_shell", "e", -1.55, 0.65, 0.85, 0.8, False)  # under the high end of the flight
    W("f0_shell", "e", 1.65, 1.25, 1.0, 1.0, True)
    side_stairs()
    W("f1_cutwall", "e", 0.3, 3.9, 1.1, 1.3, True)
    W("f1_cutwall", "e", 2.7, 3.9, 0.9, 1.3, True)
    # north
    W("f0_shell", "n", -2.6, 1.0, 1.1, 1.2, False)
    W("f0_shell", "n", 2.6, 1.0, 1.1, 1.2, True)
    W("f1_shell", "n", -2.6, 3.9, 1.1, 1.3, True)
    W("f1_shell", "n", 0.9, 4.0, 1.4, 1.2, False, pane=False, grille=False)  # his window: a real hole
    # west
    W("f0_shell", "w", 1.2, 1.0, 1.1, 1.2, False)
    W("f0_shell", "w", -1.2, 1.0, 1.0, 1.2, True)
    W("f1_shell", "w", 0.6, 3.9, 1.1, 1.3, True)
    W("f1_shell", "w", 2.8, 3.9, 0.9, 1.3, False)

    # window cooler in his east window, AC unit on the front
    cs = "f1_cutwall"
    bx(cs, 4.51, 5.12, -0.15, 0.75, 3.92, 4.95, "tin", 0.05)  # 1 cm off the pane: no flicker
    bx(cs, 4.48, 5.15, -0.18, 0.78, 4.95, 5.03, "cream", 0.02)
    for k in range(5):
        bx(cs, 5.12, 5.15, -0.08, 0.68, 4.0 + k * 0.18, 4.1 + k * 0.18, "cream", 0.01)
    for y in (-0.05, 0.65):
        bx(cs, 4.5, 5.1, y - 0.03, y + 0.03, 3.79, 3.85, "steel", 0.01)
    bx(cs, 1.55, 2.45, -4.4, -4.0, 4.55, 5.1, "cream", 0.04)
    add(cs, lib.cyl("ac_fan", 0.2, 0.03, (2.15, -4.4, 4.82), rot=(90, 0, 0), anchor="center", mat="plastic_black"))
    add(cs, lib.cyl("ac_hub", 0.06, 0.04, (2.15, -4.42, 4.82), rot=(90, 0, 0), anchor="center", mat="tin"))
    for x in (1.65, 2.35):
        bx(cs, x - 0.03, x + 0.03, -4.42, -4.0, 4.49, 4.55, "steel", 0.01)
    add(cs, lib.tube("ac_drip", [(1.7, -4.25, 4.55), (1.7, -4.25, 4.2), (1.75, -4.3, 3.95)], 0.015))

    # ------------------------------------------------------------ doors
    ps = [bx(None, 2.0, 2.08, -4.05, -3.75, 0.10, 2.2, "wood_dark", 0.015),
          bx(None, 3.02, 3.1, -4.05, -3.75, 0.10, 2.2, "wood_dark", 0.015),
          bx(None, 2.0, 3.1, -4.05, -3.75, 2.12, 2.2, "wood_dark", 0.015)]
    for xa, xb in ((2.08, 2.13), (2.97, 3.02)):  # double leaf, swung in against the hall
        ps.append(bx(None, xa, xb, -3.75, -3.24, 0.11, 2.1, "auto_green", 0.015))
        ps.append(bx(None, xa - 0.01, xb + 0.01, -3.68, -3.31, 1.2, 1.9, "wood_light", 0.012))
    ps.append(bx(None, 2.88, 2.97, -3.4, -3.2, 0.105, 0.17, "terracotta", 0.015))  # the brick
    # lemon-and-chilli charm hanging at the door head, outside
    ps.append(lib.tube("thread", [(2.55, -3.98, 2.16), (2.55, -4.07, 2.06), (2.55, -4.07, 1.62)], 0.008, sides=4,
                       mat="cream"))  # nailed into the door head
    ps.append(lib.blob("lemon", (0.14, 0.12, 0.16), (2.55, -4.1, 1.96), mat="auto_yellow", anchor="center"))
    for i, dx in enumerate((-0.06, -0.02, 0.02, 0.06)):
        ps.append(lib.cone("chilli", 0.03, 0.24, (2.55 + dx, -4.1, 1.88 - 0.03 * (i % 2)), rot=(180, 0, 0),
                           mat="leaf_dark", sides=8))
    ps.append(lib.blob("lemon2", (0.12, 0.1, 0.13), (2.55, -4.1, 1.6), mat="auto_yellow", anchor="center"))
    lib.join(ps, "front_door", floor=0)
    col("front_leaf", 2.08, 2.13, -3.75, -3.24, 0.10, 2.1)
    col("front_leaf", 2.97, 3.02, -3.75, -3.24, 0.10, 2.1)

    # his room door: open, hinged at x 0.6, swung into the room; no collider in the gap
    ps = [bx(None, 0.6, 0.66, -2.23, -1.97, 3.10, 5.2, "wood_dark", 0.015),
          bx(None, 1.44, 1.5, -2.23, -1.97, 3.10, 5.2, "wood_dark", 0.015),
          bx(None, 0.6, 1.5, -2.23, -1.97, 5.14, 5.2, "wood_dark", 0.015),
          bx(None, 0.66, 0.71, -1.97, -1.13, 3.13, 5.12, "wood_light", 0.015)]
    ps.append(lib.blob("knob", (0.06, 0.07, 0.06), (0.73, -1.25, 4.15), mat="steel", anchor="center"))
    lib.join(ps, "room_door", floor=1)
    col("room_door_leaf", 0.66, 0.71, -1.97, -1.13, 3.10, 5.12)

    closed_door("door_flat2", -1.9, -1.0, 0.10, 0)
    closed_door("door_flat3", 3.0, 3.9, 0.10, 0)
    closed_door("door_neighbour", -2.0, -1.1, 3.10, 1)
    nameplate("name_2", "f0_shell", -2.2, 1.6, floor=0)
    nameplate("name_3", "f0_shell", 4.1, 1.6, floor=0)
    nameplate("name_1", "f1_shell", -0.8, 4.6, floor=1)
    nameplate("name_home", "f1_part", 1.8, 4.6, floor=1, hide_in="room")
    bx("f1_shell", 0.65, 1.45, -2.75, -2.3, 3.10, 3.125, "plum", 0.008)  # his doormat, hall side
    lib.sign("house", (0.44, 0.3), (3.75, -4.02, 1.75), mat="cream", floor=0, hide_in="hall0,lift")
    bx("f0_cutwall", 3.5, 4.0, -4.01, -4.0, 1.57, 1.93, "auto_yellow", 0.003)

    # ------------------------------------------------------------ hall life
    for f, x, z in ((0, 1.6, 2.6), (1, -1.55, 5.6)):
        bx(f"f{f}_shell", x - 0.65, x + 0.65, -2.26, -2.2, z - 0.05, z + 0.05, "tin", 0.015)
        lib.cyl(f"glow_tube{f}", 0.04, 1.2, (x, -2.3, z), rot=(0, 90, 0), anchor="center", sides=8,
                mat="tube_white", floor=f)
    # ground lobby: electric meter board and letter boxes
    bx("f0_shell", -0.85, 0.45, -2.24, -2.2, 1.35, 2.25, "wood_dark", 0.015)
    for i in range(4):
        x = -0.68 + i * 0.32
        bx("f0_shell", x - 0.11, x + 0.11, -2.32, -2.24, 1.55, 1.9, "cream", 0.02)
        add("f0_shell", lib.cyl("dial", 0.06, 0.02, (x, -2.33, 1.78), rot=(90, 0, 0), anchor="center",
                                mat="plastic_black"))
    for x in (-0.6, -0.3, 0.0, 0.3):
        add("f0_shell", lib.tube("meter_wire", [(x, -2.28, 1.9), (x + 0.05, -2.27, 2.3), (x * 0.5, -2.25, 2.85)],
                                 0.014, smooth=True))
    for i, m in enumerate(("auto_green", "cloth_red", "tarp_blue", "tin")):
        x = 0.85 + i * 0.3
        bx("f0_shell", x - 0.13, x + 0.13, -2.32, -2.2, 1.05, 1.4, m, 0.02)
        bx("f0_shell", x - 0.08, x + 0.08, -2.33, -2.32, 1.3, 1.33, "plastic_black", 0.004)
    # lift call buttons
    for f in (0, 1):
        bx(f"f{f}_shell", -2.5, -2.46, -2.38, -2.24, 1.0 + 3 * f, 1.2 + 3 * f, "steel", 0.01)
        bx(f"f{f}_shell", -2.47, -2.45, -2.33, -2.29, 1.08 + 3 * f, 1.12 + 3 * f, "coral_neon", 0.005)
        lib.sign(f"lift_{f}", (0.5, 0.22), (-2.495, -3.0, 2.55 + 3 * f), rot=(0, 0, 90), mat="cream", floor=f)

    # ------------------------------------------------------------ lift cabin (top stop) and gates
    cabin = lib.empty("lift_cabin", (-3.5, -3.0, 3.10))
    lib.box("lift_floor", (1.56, 1.56, 0.08), (0, 0, -0.08), mat="slate", bevel=0.02, parent=cabin)
    lib.box("lift_wall_n", (1.56, 0.08, 2.2), (0, 0.74, 0), mat="wood_light", bevel=0.02, parent=cabin)
    ww = [lib.box("w", (0.08, 1.4, 2.2), (-0.74, 0, 0), mat="wood_light", bevel=0.02, parent=cabin),
          lib.box("panel", (0.03, 0.18, 0.4), (-0.685, 0.45, 0.95), mat="steel", bevel=0.01, parent=cabin)]
    for k in range(3):
        ww.append(lib.box("btn", (0.02, 0.06, 0.06), (-0.665, 0.45, 1.03 + 0.12 * k), mat="coral_neon", bevel=0.01,
                          parent=cabin))
    lib.join(ww, "lift_wall_w", parent=cabin)
    ws = [lib.box("s", (1.56, 0.08, 0.5), (0, -0.74, 0), mat="wood_light", bevel=0.02, parent=cabin),
          lib.box("s_top", (1.56, 0.08, 0.3), (0, -0.74, 1.9), mat="wood_light", bevel=0.02, parent=cabin)]
    for i in range(9):  # barred upper half: the cat stays visible inside
        ws.append(lib.box("bar", (0.03, 0.03, 1.4), (-0.64 + i * 0.16, -0.74, 0.5), mat="steel", bevel=0,
                          parent=cabin))
    lib.join(ws, "lift_wall_s", parent=cabin)
    ceil = [lib.box("c", (1.56, 1.56, 0.08), (0, 0, 2.2), mat="cream", bevel=0.02, parent=cabin),
            lib.box("lamp", (0.5, 0.12, 0.04), (0, 0, 2.16), mat="tube_white", bevel=0.01, parent=cabin)]
    lib.cut_tag(lib.join(ceil, "lift_ceiling", parent=cabin), None, "ceil")
    for nm, size, loc in (("floor", (1.56, 1.56, 0.08), (0, 0, -0.08)), ("n", (1.56, 0.08, 2.2), (0, 0.74, 0)),
                          ("w", (0.08, 1.4, 2.2), (-0.74, 0, 0)), ("s", (1.56, 0.08, 2.2), (0, -0.74, 0)),
                          ("ceil", (1.56, 1.56, 0.08), (0, 0, 2.2))):
        lib.collider_box("lift_" + nm, size, loc, parent=cabin)
    lib.light("lift", (0, 0, 2.0), "tube_white", radius=2.0, intensity=0.8, parent=cabin)
    gate("0", 0.10, 0)
    gate("1", 3.10, 1)
    lib.point("lift_0", (-3.5, -3.0, 0.45), "lift", "Lift", 0.8)
    lib.point("lift_1", (-3.5, -3.0, 3.45), "lift", "Lift", 0.8)

    # ------------------------------------------------------------ roof assembly (floor 2)
    R = "roof"
    bx(R, -4.5, 4.5, -4.0, 4.0, 5.96, 6.10, "concrete", 0.02)
    col("roof", -4.5, 4.5, -4.0, 4.0, 5.90, 6.10)
    for x0, x1, y0, y1 in ((-4.5, 4.5, -4.0, -3.8), (-4.5, 4.5, 3.8, 4.0), (4.3, 4.5, -3.8, 3.8),
                           (-4.5, -4.3, -3.8, 3.8)):
        bx(R, x0, x1, y0, y1, 6.10, 6.85, WALL)
        col("parapet", x0, x1, y0, y1, 6.10, 6.95)
    for x0, x1, y0, y1 in ((-4.56, 4.56, -4.06, -3.76), (-4.56, 4.56, 3.76, 4.06), (4.26, 4.56, -3.76, 3.76),
                           (-4.56, -4.26, -3.76, 3.76)):
        bx(R, x0, x1, y0, y1, 6.85, 6.95, "cream", 0.02)
    # mumty: the lift machine room over the shaft
    bx(R, -4.3, -2.3, -3.8, -1.7, 6.10, 7.45, WALL)
    bx(R, -4.4, -2.2, -3.9, -1.6, 7.45, 7.55, "cream", 0.03)
    bx(R, -2.3, -2.26, -3.1, -2.35, 6.12, 7.2, "wood_dark", 0.015)
    bx(R, -3.6, -3.0, -1.7, -1.66, 6.7, 7.0, "plastic_black", 0.01)  # vent
    col("mumty", -4.3, -2.3, -3.8, -1.7, 6.10, 7.55)
    # black water tank on a steel stand
    tx, ty = 2.9, 2.6
    for dx in (-0.45, 0.45):
        for dy in (-0.45, 0.45):
            bx(R, tx + dx - 0.04, tx + dx + 0.04, ty + dy - 0.04, ty + dy + 0.04, 6.10, 6.75, "steel", 0.01)
    bx(R, tx - 0.6, tx + 0.6, ty - 0.6, ty + 0.6, 6.75, 6.81, "steel", 0.015)
    add(R, lib.cyl("tank", 0.55, 0.95, (tx, ty, 6.81), sides=16, mat="plastic_black", bevel=0.04))
    for z in (7.0, 7.25, 7.5):
        add(R, lib.cyl("tank_rib", 0.575, 0.05, (tx, ty, z), sides=16, mat="plastic_black", bevel=0.015))
    add(R, lib.blob("tank_top", (1.1, 1.1, 0.3), (tx, ty, 7.62), mat="plastic_black", anchor="center"))
    add(R, lib.cyl("tank_lid", 0.16, 0.08, (tx, ty, 7.75), mat="plastic_black", bevel=0.02))
    add(R, lib.tube("tank_pipe", [(tx - 0.4, ty - 0.3, 6.9), (tx - 0.9, ty - 0.3, 6.6), (tx - 0.9, ty - 0.3, 6.12)],
                    0.035, smooth=True, mat="cream"))
    col("tank", tx - 0.6, tx + 0.6, ty - 0.6, ty + 0.6, 6.10, 7.8)
    # potted plants along the front parapet
    for x, s_ in ((-1.6, 0.42), (-0.9, 0.34), (0.9, 0.38)):
        add(R, lib.cyl("pot", 0.17, 0.28, (x, -3.55, 6.10), radius_top=0.21, mat="terracotta", bevel=0.03))
        add(R, lib.blob("plant", (s_, s_, s_ * 1.1), (x, -3.55, 6.34), mat="leaf_light" if x < 0 else "leaf_dark"))
    # dish on the front-right parapet
    add(R, lib.tube("dish_pole", [(4.0, -3.6, 6.10), (4.0, -3.6, 7.52)], 0.03, mat="steel"))  # from the roof into the dish
    add(R, lib.blob("dish", (0.75, 0.75, 0.16), (4.0, -3.7, 7.55), rot=(60, 0, -20), mat="tin", anchor="center"))
    add(R, lib.tube("dish_arm", [(4.0, -3.72, 7.5), (4.12, -4.05, 7.62)], 0.015, mat="steel"))
    add(R, lib.blob("lnb", (0.08, 0.1, 0.08), (4.13, -4.08, 7.63), mat="plastic_black", anchor="center"))
    # clothesline between two T-poles, with the day's washing
    for x in (-1.8, 2.0):
        add(R, lib.tube("cl_pole", [(x, 0.6, 6.10), (x, 0.6, 7.55)], 0.03, mat="steel"))
        add(R, lib.tube("cl_bar", [(x, 0.35, 7.55), (x, 0.85, 7.55)], 0.025, mat="steel"))
    for yy in (0.4, 0.8):
        a, b = (-1.8, yy, 7.53), (2.0, yy, 7.53)
        add(R, lib.tube("cl_line", lib.sag(a, b, 0.22), 0.008, sides=4, mat="cream"))
    for t, yy, w, h, m in ((0.18, 0.4, 0.5, 0.55, "cloth_red"), (0.36, 0.8, 0.35, 0.7, "tarp_blue"),
                           (0.55, 0.4, 0.6, 0.45, "cream"), (0.75, 0.8, 0.4, 0.6, "wall_ochre")):
        x = -1.8 + 3.8 * t
        z = 7.53 - 0.22 * 4 * t * (1 - t)
        bx(R, x - w / 2, x + w / 2, yy - 0.02, yy + 0.02, z - h, z + 0.01, m, 0.012)
    # cable stubs: overhead wires leaving the roof for the street
    for p0, p1, d in (((4.5, -4.0, 6.7), (5.3, -4.9, 6.35), 0.08), ((4.5, -3.8, 6.6), (5.5, -4.3, 6.4), 0.06),
                      ((-4.5, -4.0, 6.6), (-5.3, -4.9, 6.3), 0.07)):
        add(R, lib.tube("cable", lib.sag(p0, p1, d), 0.018, smooth=True))
    # downpipe on the west face, one piece per floor
    for f, z0, z1 in ((0, -0.7, 3.0), (1, 3.0, 6.1)):
        add(f"f{f}_shell", lib.tube("downpipe", [(-4.6, 3.55, z0), (-4.6, 3.55, z1)], 0.05, sides=8, mat="cream"))
    add(R, lib.tube("downpipe", [(-4.6, 3.55, 6.1), (-4.6, 3.55, 6.5), (-4.4, 3.55, 6.62)], 0.05, sides=8,
                    smooth=True, mat="cream"))
    # stoop bulb over the front door
    bx("f0_cutwall", 2.47, 2.63, -4.1, -4.0, 2.33, 2.5, "tin", 0.02)
    lib.blob("glow_stoop", (0.14, 0.14, 0.16), (2.55, -4.15, 2.28), mat=lib.emit("amber_window"), anchor="center",
             floor=0, hide_in="hall0,lift")

    for name, props in BUCKETS:
        lib.join(B[name], name, **props)

    # ------------------------------------------------------------ zones, points, lights, marks
    lib.zone("gravity", (11.4, 10.4, 9.0), (0, 0, -1.0), floor=0, kind="gravity")
    lib.zone("hall0", (6.7, 1.5, 2.8), (0.9, -3.0, 0.10), floor=0, kind="room", room="hall0")
    lib.zone("hall1", (6.7, 1.5, 2.8), (0.9, -3.0, 3.10), floor=1, kind="room", room="hall1")
    lib.zone("room", (4.7, 5.7, 2.8), (1.9, 0.9, 3.10), floor=1, kind="room", room="room")
    lib.zone("lift", (1.5, 1.5, 5.8), (-3.5, -3.0, 0.10), floor=0, kind="room", room="lift")
    lib.point("locked_1", (-1.55, -2.75, 3.4), "thought", "Neighbour's door", 0.9)
    lib.point("locked_2", (-1.45, -2.75, 0.4), "thought", "Flat 2", 0.9)
    lib.point("locked_3", (3.45, -2.75, 0.4), "thought", "Flat 3", 0.9)
    lib.light("hall0", (1.6, -3.0, 2.5), "tube_white", radius=4.5, intensity=1.0)
    lib.light("hall1", (-1.55, -3.0, 5.5), "tube_white", radius=4.5, intensity=1.0, flicker=1)
    lib.light("stoop", (2.55, -4.6, 2.2), "amber_window", radius=4.0, intensity=1.2)
    lib.empty("spawn_street", (2.55, -6.6, -0.85))  # local +Y (three -Z) faces the stoop
    lib.cam("title", (11.0, -14.5, 7.0), (0.3, -1.0, 3.2), fov=35.0)

    # ------------------------------------------------------------ previews
    prefix = f"tools/blender/out/previews/{NAME}"
    lib.VIEWS["back_iso"] = (-1.0, 1.0, 0.75)  # runtime only; lib.py itself is untouched
    lib.render_preview(prefix, views=("iso", "back_iso", "top", "front"))
    lib.render_preview(prefix + "_stoop", views=("iso",), focus=((2.8, -4.4, 1.2), 1.6))
    for room_id, fl, focus in (("room", 1, ((1.0, -0.5, 4.2), 5.2)), ("hall0", 0, ((0.5, -2.5, 1.4), 5.2))):
        hidden = dollhouse(room_id, fl)
        lib.render_preview(f"{prefix}_doll_{room_id}", views=("iso",), focus=focus)
        for o in hidden:
            o.hide_render = False
    lib.finish(NAME, previews=False)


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


lib.run(main)
