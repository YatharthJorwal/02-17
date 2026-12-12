"""The DKCC villa and its grounds (wave 3, docs/progress/_wave3.md "villa"). Our own chunky clay rebuild of the
house on the owner's DKCC site: dark split-stone piers, big glass, a white floor band, a deep timber-lined roof.

One function per asset. Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_villa.py -- [villa villa_sign ...]
No argument builds every asset. Writes public/models/<asset>.glb, tools/blender/out/<asset>.blend and
tools/blender/out/previews/<asset>_*.png.
"""
import math
import os
import random
import sys
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402
import bpy  # noqa: E402

lib.PALETTE.update({
    "stone_a": "#5e554d",     # split stone, warm dark
    "stone_b": "#7c7166",     # split stone, lighter course
    "travertine": "#d8cdb6",  # pale coping, terrace, plaque stone
    "oak": "#b07a48",         # floating stair, soffit, deck, furniture
    "bronze": "#7d5c36",      # door frames, lintel, lamp bodies
    "pool_water": "#4fc3e3",  # the pool, glowing faintly at night
})
STONES = ("stone_a", "stone_a", "stone_b", "stone_b", "fur_charcoal")
STUB = 0.12  # kerb a hidden wall leaves (CONTRACT 3)
G = 0.035    # mortar gap between split-stone blocks
lib.BEVEL_SEGMENTS = 1  # one-segment bevels: still soft in the toon shader, half the triangles (budget 22k)


def blob(*a, **kw):
    """Low-poly clay blob: the budget is 22k triangles for the whole house."""
    kw.setdefault("segments", 8)
    kw.setdefault("rings", 6)
    return lib.blob(*a, **kw)


def glass():
    """The palette's glass, see-through: the engine leaves transparent meshes alone."""
    m = lib.mat("glass")
    m.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.32
    m.diffuse_color = (*m.diffuse_color[:3], 0.32)
    m.surface_render_method = "BLENDED"
    return m


def inherited(o, key):
    while o is not None:
        if key in o.keys():
            return o[key]
        o = o.parent
    return None


def dollhouse(room_id, fl):
    """Hide what the engine's cut-away (CONTRACT 3) hides with the cat in room_id on floor fl."""
    hidden = []
    for o in bpy.context.scene.objects:
        f = inherited(o, "floor")
        if f is None or o.hide_render:
            continue
        hide_in = str(inherited(o, "hide_in") or "").split(",")
        if f > fl or (f == fl and (inherited(o, "cut") == "ceil" or room_id in hide_in)):
            o.hide_render = True
            hidden.append(o)
    return hidden


def ramp(name, x0, x1, top, low, run_axis="y", pad=0.1):
    """Ramp collider whose top surface runs from `top` = (pos, z) down to `low` = (pos, z) along run_axis;
    spans x0..x1 across. 0.3 thick under the visible steps; `pad` longer, split between both ends."""
    (p0, z0), (p1, z1) = top, low
    run, rise = abs(p1 - p0), z0 - z1
    ang = math.atan2(rise, run)
    s = 1 if p1 < p0 else -1  # +1: the low end is towards -axis
    mid = ((p0 + p1) / 2, (z0 + z1) / 2)
    if run_axis == "y":
        n = (0, -s * math.sin(ang), math.cos(ang))
        c = ((x0 + x1) / 2, mid[0] - 0.15 * n[1], mid[1] - 0.15 * n[2])
        return lib.collider_box(name, (x1 - x0, math.hypot(run, rise) + pad, 0.3), c,
                                rot=(s * math.degrees(ang), 0, 0), anchor="center")
    n = (-s * math.sin(ang), 0, math.cos(ang))
    c = (mid[0] - 0.15 * n[0], (x0 + x1) / 2, mid[1] - 0.15 * n[2])
    return lib.collider_box(name, (math.hypot(run, rise) + pad, x1 - x0, 0.3), c,
                            rot=(0, -s * math.degrees(ang), 0), anchor="center")


class Kit:
    """Bucketed pieces (one joined node per floor/cut/hide_in combination) and numbered colliders."""

    def __init__(self, seed=17):
        self.B = defaultdict(list)
        self.n = defaultdict(int)
        self.rng = random.Random(seed)

    def bx(self, bucket, x0, x1, y0, y1, z0, z1, m="stone_a", bevel=None):
        o = lib.box("p", (x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, z0), bevel=bevel, mat=m)
        if bucket:
            self.B[bucket].append(o)
        return o

    def add(self, bucket, o):
        self.B[bucket].append(o)
        return o

    def col(self, name, x0, x1, y0, y1, z0, z1):
        self.n[name] += 1
        if self.n[name] > 1:
            name = f"{name}_{self.n[name]}"
        return lib.collider_box(name, (x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, z0))

    def clad(self, bucket, face, x0, x1, y0, y1, z0, z1, big=1.0):
        """Split-stone blocks in offset courses on one face of the box x0..x1, y0..y1 (they stand proud of it)."""
        r = self.rng
        u0, u1 = (x0, x1) if face in "sn" else (y0, y1)
        z, row = z0, 0
        while z < z1 - 0.06:
            h = min(r.uniform(0.3, 0.44) * big, z1 - z)
            if z1 - z - h < 0.18:
                h = z1 - z
            u = u0
            first = True
            while u < u1 - 0.06:
                ln = r.uniform(0.45, 0.95) * big * (0.55 if first and row % 2 else 1.0)
                if u1 - u - ln < 0.25:
                    ln = u1 - u
                first = False
                d = r.uniform(0.035, 0.07)
                a, b = u + G / 2, u + ln - G / 2
                za, zb = z + G / 2, z + h - G / 2
                m = r.choice(STONES)
                if face == "s":
                    self.bx(bucket, a, b, y0 - d, y0 + 0.01, za, zb, m, 0)
                elif face == "n":
                    self.bx(bucket, a, b, y1 - 0.01, y1 + d, za, zb, m, 0)
                elif face == "w":
                    self.bx(bucket, x0 - d, x0 + 0.01, a, b, za, zb, m, 0)
                else:
                    self.bx(bucket, x1 - 0.01, x1 + d, a, b, za, zb, m, 0)
                u += ln
            z += h
            row += 1

    def solid(self, shell, cut, name, x0, x1, y0, y1, z0, z1, m="stone_a", stub=True):
        """Opaque wall + collider. With a cut bucket it hides, leaving a stub kerb in `shell`."""
        if cut and stub:
            self.bx(shell, x0, x1, y0, y1, z0, z0 + STUB, m)
            self.bx(cut, x0, x1, y0, y1, z0 + STUB, z1, m)
        else:
            self.bx(cut or shell, x0, x1, y0, y1, z0, z1, m)
        self.col(name, x0, x1, y0, y1, z0, z1)

    def glazed(self, shell, cut, name, x0, x1, y0, y1, z0, z1, span=1.3, coll=True):
        """Floor-to-ceiling glass in thin dark frames. The bottom rail is the stub."""
        along_x = (x1 - x0) >= (y1 - y0)
        L0, L1 = (x0, x1) if along_x else (y0, y1)
        c = (y0 + y1) / 2 if along_x else (x0 + x1) / 2
        dst = cut or shell

        def piece(bucket, a, b, t, za, zb, m, bevel=0):
            if along_x:
                return self.bx(bucket, a, b, c - t / 2, c + t / 2, za, zb, m, bevel)
            return self.bx(bucket, c - t / 2, c + t / 2, a, b, za, zb, m, bevel)

        piece(shell if cut else dst, L0, L1, 0.1, z0, z0 + STUB, "plastic_black")
        piece(dst, L0, L1, 0.1, z1 - 0.08, z1, "plastic_black")
        # panes and mullions run 2 cm into both rails so no faces share a plane with a rail
        piece(dst, L0 + 0.02, L1 - 0.02, 0.03, z0 + STUB - 0.02, z1 - 0.06, glass(), 0)
        n = max(1, round((L1 - L0) / span))
        for i in range(n + 1):
            u = L0 + i * (L1 - L0) / n
            piece(dst, max(L0, u - 0.03), min(L1, u + 0.03), 0.1, z0 + STUB - 0.03, z1 - 0.05, "plastic_black")
        if coll:
            self.col(name, x0, x1, y0, y1, z0, z1)

    def pier(self, shell, cut, name, x0, x1, y0, y1, z0, z1, faces):
        """Split-stone pier: dark core, offset blocks on the faces that show."""
        self.solid(shell, cut, name, x0, x1, y0, y1, z0, z1, "fur_charcoal")
        for f in faces:
            self.clad(cut or shell, f, x0, x1, y0, y1, z0 + (STUB if cut else 0), z1)

    def rail(self, bucket, name, x0, x1, y0, y1, z0, h=1.0):
        """Glass balustrade with a bronze cap; collides."""
        along_x = (x1 - x0) >= (y1 - y0)
        if along_x:
            c = (y0 + y1) / 2
            self.bx(bucket, x0 + 0.01, x1 - 0.01, c - 0.015, c + 0.015, z0 + 0.03, z0 + h - 0.06, glass(), 0)
            self.bx(bucket, x0, x1, c - 0.04, c + 0.04, z0 + h - 0.05, z0 + h, "bronze", 0)
            self.bx(bucket, x0, x1, c - 0.04, c + 0.04, z0, z0 + 0.06, "plastic_black", 0)
        else:
            c = (x0 + x1) / 2
            self.bx(bucket, c - 0.015, c + 0.015, y0 + 0.01, y1 - 0.01, z0 + 0.03, z0 + h - 0.06, glass(), 0)
            self.bx(bucket, c - 0.04, c + 0.04, y0, y1, z0 + h - 0.05, z0 + h, "bronze", 0)
            self.bx(bucket, c - 0.04, c + 0.04, y0, y1, z0, z0 + 0.06, "plastic_black", 0)
        self.col(name, x0, x1, y0, y1, z0, z0 + h)

    def join_all(self, buckets):
        for name, props in buckets:
            if self.B[name]:
                lib.join(self.B[name], name, **props)


# ---------------------------------------------------------------- the house

F0, F1, ROOF = 0.10, 3.10, 6.10
CEIL0, CEIL1 = 2.96, 5.95
ST_BOT, ST_TOP = 0.3, -4.1  # stair foot and head (x); the head lands on a 1.2 m landing x -5.3..ST_TOP
LIVING = "v_living,v_dining"
UPPER = "v_bed,v_study"  # the deck looks BACK at the sliders and piers


def chair(k, bucket, x, y, z, turn, m="oak", seat="cream"):
    """Dining chair facing `turn` degrees (0 = faces -Y), modelled in place."""
    ca, sa = math.cos(math.radians(turn)), math.sin(math.radians(turn))

    def at(dx, dy):
        return x + dx * ca - dy * sa, y + dx * sa + dy * ca
    parts = [lib.box("seat", (0.46, 0.44, 0.07), (x, y, z + 0.42), rot=(0, 0, turn), mat=seat, bevel=0.03)]
    for dx, dy in ((-0.19, -0.18), (0.19, -0.18), (-0.19, 0.18), (0.19, 0.18)):
        px, py = at(dx, dy)
        parts.append(lib.box("leg", (0.05, 0.05, 0.42), (px, py, z), mat=m, bevel=0))
    bxx, byy = at(0, 0.2)
    parts.append(lib.box("back", (0.44, 0.06, 0.42), (bxx, byy, z + 0.49), rot=(0, 0, turn), mat=m, bevel=0.025))
    for p in parts:
        k.add(bucket, p)


def villa():
    lib.reset()
    lib.asset("villa", kind="building")
    k = Kit()
    glass()

    # ------------------------------------------------------------ plinth: dry stone, skirt to -1.6
    k.bx("f0_shell", -5.8, 5.8, -4.0, 4.3, -1.6, F0 - 0.02, "fur_charcoal", 0.02)
    k.col("plinth", -5.8, 5.8, -4.0, 4.3, -1.6, F0)
    for f in "swne":
        x0, x1, y0, y1 = -5.8, 5.8, -4.0, 4.3
        if f == "s":  # the entrance steps cover the middle of the front
            k.clad("f0_shell", f, -5.8, -2.75, y0, y1, -0.95, F0 - 0.1, big=1.9)
            k.clad("f0_shell", f, 0.55, 5.8, y0, y1, -0.95, F0 - 0.1, big=1.9)
        else:
            k.clad("f0_shell", f, x0, x1, y0, y1, -0.95, F0 - 0.1, big=1.9)
    # travertine coping round the plinth edge, and the terrace floor in front of the glass
    for x0, x1, y0, y1 in ((-5.85, 5.85, -4.05, -3.75), (-5.85, 5.85, 4.05, 4.35), (-5.85, -5.55, -3.75, 4.05),
                           (5.55, 5.85, -3.75, 4.05)):
        k.bx("f0_shell", x0, x1, y0, y1, F0 - 0.1, F0 + 0.03, "travertine", 0.02)
    k.bx("f0_shell", -5.55, 5.55, -3.75, -3.3, F0 - 0.04, F0 + 0.005, "travertine", 0.01)

    # Even risers across the door width, with the first tread low enough to meet the curved lawn.
    # Both ends of the continuous slope extend slightly into the supporting surfaces.
    for i in range(4):
        yb = -4.0 - i * 0.4
        ya, top = yb - 0.4, F0 - (i + 1) * 0.16
        k.bx("f0_shell", -2.75, 0.55, ya, yb, -1.1, top - 0.055, "stone_a", 0.012)
        k.bx("f0_shell", -2.75, 0.55, ya, yb, top - 0.055, top, "travertine", 0.012)
    ramp("entrance_ramp", -2.75, 0.55, (-3.98, F0), (-5.85, -0.68), pad=0)

    # ------------------------------------------------------------ piers (both floors)
    piers = [  # name, x0, x1, y0, y1, faces that show, floor-0 cut, floor-1 cut
        ("pier_fl", -5.7, -4.9, -3.5, -3.0, "sw", "f0_cut", "f1_cut"),
        ("pier_fm", 0.6, 1.4, -3.5, -3.0, "sew", "f0_cut", "f1_cut"),
        ("pier_fr", 4.9, 5.7, -3.5, -3.0, "se", "f0_cut", "f1_cut"),
        ("pier_bl", -5.7, -4.9, 3.7, 4.2, "nw", None, None),
        ("pier_br", 4.9, 5.7, 3.7, 4.2, "ne", "f0_cut", "f1_cut"),
        ("pier_em", 5.2, 5.7, 0.0, 0.9, "ens", "f0_cut", "f1_cut"),
    ]
    for name, x0, x1, y0, y1, faces, c0, c1 in piers:
        k.pier("f0_shell", c0, name, x0, x1, y0, y1, F0, 2.86, faces)
        k.pier("f1_shell", c1, name, x0, x1, y0, y1, 3.16, CEIL1, faces)
        # the white band wraps nothing: piers run through it in dark stone
        k.bx(c1 or "f1_shell", x0, x1, y0, y1, 2.86, 3.16, "fur_charcoal", 0.01)

    # ------------------------------------------------------------ ground floor walls
    # west: solid stone, plaster inside, the fireplace wall
    k.solid("f0_shell", None, "wall_w0", -5.5, -5.3, -3.0, 3.7, F0, CEIL0)
    k.clad("f0_shell", "w", -5.5, -5.3, -3.0, 3.7, F0, 2.86, big=1.5)
    k.bx("f0_shell", -5.3, -5.28, -3.0, 3.7, F0, CEIL0, "fur_white", 0.005)
    # back: stone behind the stair, glass to the pool behind the kitchen
    k.solid("f0_shell", None, "wall_n0", -4.9, 1.4, 3.8, 4.0, F0, CEIL0)
    k.clad("f0_shell", "n", -4.9, 1.4, 3.8, 4.0, F0, 2.86, big=1.5)
    k.bx("f0_shell", -4.9, 1.4, 3.78, 3.8, F0, CEIL0, "fur_white", 0.005)
    k.glazed("f0_shell", None, "wall_n0", 1.4, 4.9, 3.8, 4.0, F0, CEIL0)
    # front: glass either side of the entrance, hidden from inside
    k.glazed("f0_shell", "f0_cut", "wall_s0", -4.9, -1.9, -3.3, -3.1, F0, CEIL0)
    k.glazed("f0_shell", "f0_cut", "wall_s0", -0.3, 0.6, -3.3, -3.1, F0, CEIL0)
    k.glazed("f0_shell", "f0_cut", "wall_s0", 1.4, 4.9, -3.3, -3.1, F0, CEIL0)
    k.glazed("f0_shell", "f0_cut", "wall_s0", -1.9, -0.3, -3.3, -3.1, 2.5, CEIL0, coll=False)  # transom
    k.col("wall_s0", -1.9, -0.3, -3.3, -3.1, 2.5, CEIL0)
    # east: glass, hidden from inside
    k.glazed("f0_shell", "f0_cut", "wall_e0", 5.3, 5.5, -3.0, 0.0, F0, CEIL0)
    k.glazed("f0_shell", "f0_cut", "wall_e0", 5.3, 5.5, 0.9, 3.7, F0, CEIL0)

    # front door: a tall oak pivot leaf standing open into the hall; bronze frame (never hidden)
    ps = [k.bx(None, -1.99, -1.89, -3.37, -3.03, F0, 2.5, "bronze", 0.01),
          k.bx(None, -0.31, -0.21, -3.37, -3.03, F0, 2.5, "bronze", 0.01),
          k.bx(None, -1.98, -0.22, -3.36, -3.04, 2.44, 2.52, "bronze", 0.01),
          k.bx(None, -0.42, -0.34, -3.04, -1.94, F0 + 0.004, 2.42, "oak", 0.02)]
    for i in range(5):  # vertical grooves on the leaf
        ps.append(k.bx(None, -0.435, -0.425, -2.92 + i * 0.2, -2.9 + i * 0.2, F0 + 0.1, 2.32, "wood_dark", 0))
    ps.append(k.bx(None, -0.46, -0.43, -2.2, -2.15, 0.9, 1.7, "bronze", 0.01))  # long pull handle
    lib.join(ps, "front_door", floor=0)
    k.col("front_leaf", -0.42, -0.34, -3.04, -1.94, F0, 2.42)
    # doormat
    k.bx("f0_shell", -1.6, -0.6, -3.75, -3.35, F0, F0 + 0.02, "wood_dark", 0.005)

    # ------------------------------------------------------------ ground floor: floors and ceiling
    k.bx("f0_shell", -5.3, 5.3, -3.1, 3.8, F0 - 0.03, F0 + 0.005, "travertine", 0.005)
    for x0, x1, y0, y1 in ((-5.3, 5.3, -3.1, 2.52), (-5.3, ST_TOP, 2.52, 3.8), (ST_BOT, 5.3, 2.52, 3.8)):
        k.bx("f0_ceil", x0, x1, y0, y1, 2.9, CEIL0, "fur_white", 0.01)

    # wide stair: 20 oak treads out of the back wall, from ST_BOT up to ST_TOP (34 deg), a ramp collider
    # whose top ends flush with the landing; a glass rail on the open (front) side.
    nst, x_bot = 20, ST_BOT
    run, rise = ST_BOT - ST_TOP, F1 - F0
    tr = []
    for i in range(1, nst + 1):
        ztop = F0 + (i - 0.5) * rise / nst
        xc = x_bot - (i - 0.5) * run / nst
        tr.append(lib.box("tread", (run / nst, 1.27, 0.15), (xc, 3.15, ztop - 0.15), mat="oak", bevel=0.02))
    ang = math.atan2(rise, run)
    deg, slope, nx, nz = math.degrees(ang), math.hypot(run, rise), math.sin(ang), math.cos(ang)
    xm, zm, yr = (ST_BOT + ST_TOP) / 2, (F0 + F1) / 2, 2.51
    tr.append(lib.box("rail_glass", (slope - 0.1, 0.01, 0.8), (xm + nx * 0.48, yr, zm + nz * 0.48), rot=(0, deg, 0),
                      anchor="center", mat=glass(), bevel=0))
    tr.append(lib.tube("handrail", [(ST_BOT, yr, F0 + 0.98), (ST_TOP, yr, F1 + 0.98)], 0.025, mat="bronze"))
    for i in (1, 7, 14, 20):
        x = x_bot - (i - 0.5) * run / nst
        z = F0 + (ST_BOT - x) * rise / run
        tr.append(lib.tube("post", [(x, yr, z - 0.04), (x, yr, z + 0.962)], 0.018, mat="bronze"))
    lib.join(tr, "stair", floor=0)
    ramp("stair_ramp", 2.52, 3.78, (ST_TOP, F1), (x_bot + 0.3, F0 - 0.3 * rise / run), run_axis="x", pad=0)
    lib.collider_box("stair_rail", (slope, 0.08, 1.1), (xm + nx * 0.55, yr, zm + nz * 0.55), rot=(0, deg, 0),
                     anchor="center")

    # ------------------------------------------------------------ v_living: fireplace, sofa, low table, rug
    L = "f0_shell"
    # fireplace: a stone breast on the west wall up to the ceiling, the firebox glowing
    k.bx(L, -5.27, -4.85, -0.6, 1.6, F0, CEIL0 - 0.06, "stone_b", 0.03)
    k.clad(L, "e", -5.27, -4.85, -0.6, 1.6, 1.0, CEIL0 - 0.1)
    k.bx(L, -4.95, -4.65, -0.75, 1.75, F0, F0 + 0.3, "travertine", 0.03)  # hearth bench
    k.bx(L, -4.88, -4.83, -0.25, 1.25, 0.42, 0.95, "fur_charcoal", 0.01)  # firebox mouth
    k.col("fireplace", -5.3, -4.65, -0.75, 1.75, F0, CEIL0)
    k.add(L, lib.cyl("log", 0.07, 0.9, (-4.9, 0.5, 0.5), rot=(90, 0, 0), anchor="center", mat="wood_dark"))
    k.add(L, lib.cyl("log", 0.06, 0.8, (-4.92, 0.45, 0.62), rot=(90, 0, 10), anchor="center", mat="wood_dark"))
    lib.join([blob("flame", (0.08, 0.95, 0.32), (-4.86, 0.5, 0.48), mat=lib.emit("amber_window")),
              blob("flame2", (0.06, 0.5, 0.42), (-4.85, 0.35, 0.5), mat=lib.emit("coral_neon", 2.0))],
             "glow_fire", floor=0)
    for x in (-4.95, -4.75):  # vases on the hearth
        k.add(L, lib.cyl("vase", 0.08, 0.36, (x + 0.05, -0.55 + (x + 4.95) * 3, F0 + 0.3), radius_top=0.05,
                         mat="travertine" if x < -4.8 else "fur_charcoal"))
    # rug, low table, sofa facing the fire
    k.bx(L, -4.4, -1.7, -0.8, 1.9, F0 + 0.006, F0 + 0.022, "plum", 0.006)
    k.bx(L, -4.3, -1.8, -0.7, 1.8, F0 + 0.018, F0 + 0.027, "lavender", 0.003)
    k.bx(L, -3.9, -3.0, 0.05, 1.05, F0 + 0.02, F0 + 0.34, "oak", 0.04)
    k.add(L, lib.cyl("bowl", 0.14, 0.08, (-3.5, 0.6, F0 + 0.34), radius_top=0.18, mat="travertine"))
    k.add(L, lib.box("book", (0.3, 0.22, 0.05), (-3.3, 0.25, F0 + 0.34), rot=(0, 0, 12), mat="cloth_red"))
    k.col("low_table", -3.9, -3.0, 0.05, 1.05, F0, F0 + 0.34)
    sofa = [lib.box("base", (0.95, 2.6, 0.3), (-2.15, 0.55, F0 + 0.022), mat="travertine", bevel=0.05),
            lib.box("back", (0.28, 2.6, 0.75), (-1.79, 0.55, F0 + 0.022), mat="travertine", bevel=0.08)]
    for y in (-0.82, 1.92):
        sofa.append(lib.box("arm", (0.95, 0.22, 0.58), (-2.15, y, F0 + 0.022), mat="travertine", bevel=0.07))
    for y in (0.0, 1.1):
        sofa.append(lib.box("cushion", (0.7, 1.06, 0.16), (-2.27, y, F0 + 0.32), mat="fur_white", bevel=0.06))
        sofa.append(lib.box("backcush", (0.22, 0.95, 0.5), (-1.96, y, F0 + 0.4), rot=(0, -12, 0), mat="fur_white",
                            bevel=0.08))
    sofa.append(blob("pillow", (0.14, 0.42, 0.38), (-2.3, -0.5, F0 + 0.46), rot=(0, -15, 10), mat="wall_ochre"))
    sofa.append(blob("pillow", (0.14, 0.4, 0.36), (-2.3, 1.62, F0 + 0.46), rot=(0, -15, -10), mat="plum"))
    for p in sofa:
        k.add(L, p)
    k.col("sofa", -2.62, -1.65, -0.93, 2.03, F0, F0 + 0.5)
    k.col("sofa_back", -1.93, -1.65, -0.93, 2.03, F0, F0 + 0.8)
    lib.point("perch", (-2.3, 0.55, 0.9), "perch", "Sit", 1.2)
    lib.empty("spawn_perch", (-2.3, 0.55, F0 + 0.51), rot=(0, 0, 90))  # looks at the fire
    # floor lamp and a tall plant
    k.add(L, lib.tube("lamp_pole", [(-1.75, 2.35, F0), (-1.75, 2.35, 1.55), (-2.15, 2.0, 1.75)], 0.02, mat="bronze"))
    k.add(L, lib.cyl("lamp_base", 0.16, 0.04, (-1.75, 2.35, F0), mat="bronze"))
    k.add(L, lib.cyl("lamp_shade", 0.2, 0.26, (-2.15, 2.0, 1.55), radius_top=0.13, mat=lib.emit("amber_window")))
    k.add(L, lib.cyl("pot", 0.24, 0.5, (-4.75, -2.55, F0), radius_top=0.28, mat="fur_charcoal"))
    for dx, dy, dz, s in ((0, 0, 0.42, 0.6), (0.12, -0.08, 0.85, 0.45), (-0.1, 0.1, 1.12, 0.38)):
        k.add(L, blob("plant", (s, s, s * 1.2), (-4.75 + dx, -2.55 + dy, F0 + dz), mat="leaf_dark"))
    k.col("pot", -5.0, -4.5, -2.8, -2.3, F0, F0 + 0.5)

    # ------------------------------------------------------------ v_dining: long table, kitchen
    D = "f0_shell"
    k.bx(D, 1.9, 4.5, -1.45, -0.45, F0 + 0.72, F0 + 0.8, "oak", 0.03)
    for x in (2.2, 4.2):
        k.bx(D, x - 0.08, x + 0.08, -1.2, -0.7, F0, F0 + 0.72, "fur_charcoal", 0.02)
    k.col("dining_table", 1.9, 4.5, -1.45, -0.45, F0 + 0.72, F0 + 0.8)
    k.col("dining_leg", 2.12, 4.28, -1.2, -0.7, F0, F0 + 0.72)
    for x in (2.45, 3.2, 3.95):
        chair(k, D, x, -1.85, F0, 180)
        chair(k, D, x, -0.05, F0, 0)
    k.add(D, lib.cyl("runner_vase", 0.09, 0.3, (3.2, -0.95, F0 + 0.8), radius_top=0.05, mat="travertine"))
    k.add(D, blob("branch", (0.3, 0.2, 0.35), (3.2, -0.95, F0 + 1.02), mat="leaf_light"))
    # kitchen: back counter under the pool window, an island with a pale top, two pendants, a tall fridge
    k.bx(D, 1.5, 4.5, 3.2, 3.78, F0, F0 + 0.86, "fur_charcoal", 0.02)
    k.bx(D, 1.48, 4.52, 3.15, 3.78, F0 + 0.86, F0 + 0.92, "travertine", 0.015)
    k.col("counter", 1.48, 4.52, 3.15, 3.78, F0, F0 + 0.92)
    k.bx(D, 4.6, 5.28, 3.0, 3.78, F0, 2.4, "steel", 0.03)
    k.bx(D, 4.58, 4.6, 3.1, 3.7, 1.2, 1.9, "plastic_black", 0.005)
    k.col("fridge", 4.6, 5.28, 3.0, 3.78, F0, 2.4)
    k.bx(D, 2.0, 4.3, 1.5, 2.3, F0, F0 + 0.86, "oak", 0.03)
    k.bx(D, 1.95, 4.35, 1.45, 2.35, F0 + 0.86, F0 + 0.94, "travertine", 0.02)
    k.col("island", 1.95, 4.35, 1.45, 2.35, F0, F0 + 0.94)
    k.add(D, lib.cyl("tap", 0.025, 0.3, (3.0, 3.6, F0 + 0.92), mat="bronze"))
    k.add(D, lib.cyl("kettle", 0.1, 0.2, (2.0, 3.45, F0 + 0.92), radius_top=0.07, mat="steel"))
    k.add(D, lib.cyl("fruit_bowl", 0.18, 0.08, (3.6, 1.9, F0 + 0.94), radius_top=0.22, mat="fur_charcoal"))
    for dx, dy, m in ((-0.06, 0, "auto_yellow"), (0.07, 0.05, "cloth_red"), (0.02, -0.08, "leaf_light")):
        k.add(D, blob("fruit", (0.1, 0.1, 0.1), (3.6 + dx, 1.9 + dy, F0 + 0.99), mat=m))
    for x in (2.6, 3.7):
        k.add(D, lib.tube("cord", [(x, 1.9, CEIL0 - 0.06), (x, 1.9, 2.0)], 0.008, mat="plastic_black"))
        k.add(D, lib.cyl("pendant", 0.16, 0.22, (x, 1.9, 1.8), radius_top=0.05, mat="bronze"))
        k.add(D, blob("bulb", (0.12, 0.12, 0.08), (x, 1.9, 1.8), mat=lib.emit("amber_window"), anchor="center"))
    for x in (2.4, 3.2, 3.9):  # stools at the island
        k.add(D, lib.cyl("stool", 0.18, 0.06, (x, 1.12, F0 + 0.66), mat="oak"))
        k.add(D, lib.cyl("stool_leg", 0.035, 0.66, (x, 1.12, F0), mat="bronze"))

    # ------------------------------------------------------------ first floor: slab, band, deck
    for x0, x1, y0, y1 in ((-5.5, 5.5, -3.48, 2.52), (-5.5, ST_TOP, 2.52, 4.0), (ST_BOT, 5.5, 2.52, 4.0)):
        k.bx("f1_shell", x0, x1, y0, y1, CEIL0, F1 - 0.005, "concrete", 0.01)
        k.col("slab1", x0, x1, y0, y1, 2.9, F1)
    k.col("slab1_back", ST_TOP, ST_BOT, 3.8, 4.0, 2.9, F1)  # under the back wall over the stair
    # white floor band round the outside, between the piers
    for x0, x1, y0, y1 in ((-4.9, 0.6, -3.58, -3.5), (1.4, 4.9, -3.58, -3.5), (-5.58, -5.5, -3.0, 3.7),
                           (-4.9, 4.9, 4.0, 4.08)):
        k.bx("f1_shell", x0, x1, y0, y1, 2.86, 3.16, "fur_white", 0.02)
    for y0, y1 in ((-3.0, 0.0), (0.9, 3.7)):
        k.bx("f1_cut", 5.5, 5.58, y0, y1, 2.86, 3.16, "fur_white", 0.02)
    # floors: oak indoors and on the deck
    for x0, x1, y0, y1 in ((-5.3, 5.3, -1.9, 2.52), (-5.3, ST_TOP, 2.52, 3.8), (ST_BOT, 5.3, 2.52, 3.8)):
        k.bx("f1_shell", x0, x1, y0, y1, F1 - 0.02, F1 + 0.005, "oak", 0.005)  # round the stairwell
    k.bx("f1_shell", -5.5, 5.5, -3.48, -1.9, F1 - 0.02, F1 + 0.005, "oak", 0.005)
    for i in range(1, 11):  # deck boards
        x = -5.5 + i * 1.0
        k.bx("f1_shell", x - 0.01, x + 0.01, -3.5, -2.1, F1 + 0.004, F1 + 0.008, "wood_dark", 0)
    # deck rails: glass between the front piers and at both ends
    k.rail("f1_shell", "deck_rail", -4.9, 0.6, -3.5, -3.42, F1)
    k.rail("f1_shell", "deck_rail", 1.4, 4.9, -3.5, -3.42, F1)
    k.rail("f1_shell", "deck_rail", -5.5, -5.42, -3.0, -2.1, F1)
    k.rail("f1_shell", "deck_rail", 5.42, 5.5, -3.0, -2.1, F1)
    # rail round the stair void
    k.rail("f1_shell", "void_rail", ST_TOP, ST_BOT, 2.48, 2.56, F1)
    k.rail("f1_shell", "void_rail", ST_BOT - 0.04, ST_BOT + 0.04, 2.52, 3.78, F1)

    # ------------------------------------------------------------ first floor walls
    k.solid("f1_shell", None, "wall_w1", -5.5, -5.3, -2.1, 3.7, F1, CEIL1)
    k.clad("f1_shell", "w", -5.5, -5.3, -2.1, 3.7, 3.16, CEIL1, big=1.5)
    k.bx("f1_shell", -5.3, -5.28, -1.9, 3.7, F1, CEIL1, "fur_white", 0.005)
    k.solid("f1_shell", None, "wall_n1", -4.9, 4.9, 3.8, 4.0, F1, CEIL1)
    k.clad("f1_shell", "n", -4.9, 4.9, 3.8, 4.0, 3.16, CEIL1, big=1.5)
    k.bx("f1_shell", -4.9, 4.9, 3.78, 3.8, F1, CEIL1, "fur_white", 0.005)
    # front glass behind the deck, with an open slider into each room
    k.glazed("f1_shell", "f1_cut", "wall_s1", -5.3, -3.0, -2.1, -1.9, F1, CEIL1)
    k.glazed("f1_shell", "f1_cut", "wall_s1", -1.8, 2.2, -2.1, -1.9, F1, CEIL1)
    k.glazed("f1_shell", "f1_cut", "wall_s1", 3.4, 5.3, -2.1, -1.9, F1, CEIL1)
    for a, b in ((-3.0, -1.8), (2.2, 3.4)):
        k.glazed("f1_shell", "f1_cut", "wall_s1", a, b, -2.1, -1.9, 5.3, CEIL1)
    k.glazed("f1_shell", "f1_cut", "wall_e1", 5.3, 5.5, -2.1, 0.0, F1, CEIL1)
    k.glazed("f1_shell", "f1_cut", "wall_e1", 5.3, 5.5, 0.9, 3.7, F1, CEIL1)
    # partition study | bedroom with a doorway, hidden from the study
    k.solid("f1_shell", "f1_part", "wall_part", 0.5, 0.7, -1.9, -0.9, F1, CEIL1, "fur_white")
    k.solid("f1_shell", "f1_part", "wall_part", 0.5, 0.7, 0.1, 3.8, F1, CEIL1, "fur_white")
    k.solid("f1_shell", "f1_part", "wall_part", 0.5, 0.7, -0.9, 0.1, 5.2, CEIL1, "fur_white", stub=False)
    # sheer curtains bunched at the east glass of the bedroom
    for y0, y1 in ((-1.85, -1.35), (3.1, 3.7)):
        for i in range(3):
            yy = y0 + (i + 0.5) * (y1 - y0) / 3
            k.add("f1_cut", lib.cyl("curtain", 0.1, 2.6, (5.18, yy, F1 + 0.1), sides=8, mat="fur_white"))
    k.bx("f1_cut", 5.24, 5.28, -1.9, 3.7, 5.75, 5.8, "bronze", 0.005)

    # ------------------------------------------------------------ v_bed: wide bed, rug, side tables
    BD = "f1_shell"
    k.bx(BD, 1.7, 4.5, 0.6, 3.15, F1 + 0.006, F1 + 0.022, "lavender", 0.006)
    k.bx(BD, 2.0, 4.2, 1.45, 3.65, F1, F1 + 0.3, "oak", 0.03)
    k.bx(BD, 2.05, 4.15, 1.5, 3.6, F1 + 0.3, F1 + 0.55, "fur_white", 0.07)
    k.bx(BD, 2.02, 4.18, 1.48, 2.7, F1 + 0.53, F1 + 0.6, "wall_sky", 0.03)  # throw over the foot
    k.bx(BD, 1.9, 4.3, 3.65, 3.78, F1, F1 + 1.15, "oak", 0.03)  # headboard panel
    for x in (2.55, 3.65):
        k.add(BD, blob("pillow", (0.85, 0.38, 0.2), (x, 3.35, F1 + 0.53), mat="fur_white"))
    for x in (1.55, 4.65):
        k.bx(BD, x - 0.28, x + 0.28, 3.2, 3.75, F1, F1 + 0.48, "fur_charcoal", 0.03)
        k.add(BD, lib.cyl("lamp", 0.11, 0.3, (x, 3.48, F1 + 0.48), radius_top=0.08, mat=lib.emit("amber_window")))
    k.col("bed", 2.0, 4.2, 1.45, 3.65, F1, F1 + 0.55)
    k.col("headboard", 1.9, 4.3, 3.65, 3.78, F1, F1 + 1.15)
    lib.point("perch_bed", (3.1, 2.1, F1 + 1.0), "perch", "Sit", 1.2)
    lib.empty("spawn_perch_bed", (3.1, 2.1, F1 + 0.6), rot=(0, 0, 180))  # looks out at the deck
    # a bench at the foot of the bed and an armchair in the corner
    k.bx(BD, 2.2, 4.0, 0.9, 1.3, F1 + 0.32, F1 + 0.42, "travertine", 0.03)
    for x in (2.3, 3.9):
        k.bx(BD, x - 0.04, x + 0.04, 0.95, 1.25, F1, F1 + 0.32, "bronze", 0.01)
    k.col("bed_bench", 2.2, 4.0, 0.9, 1.3, F1, F1 + 0.42)
    # armchair in the far corner, clear of the doorway from the study
    k.add(BD, lib.box("armchair", (0.8, 0.8, 0.42), (4.45, -1.0, F1), rot=(0, 0, -30), mat="wall_ochre", bevel=0.08))
    k.add(BD, lib.box("armchair_back", (0.8, 0.22, 0.8), (4.62, -0.71, F1), rot=(0, 0, -30), mat="wall_ochre",
                      bevel=0.08))
    k.col("armchair", 4.0, 4.9, -1.45, -0.55, F1, F1 + 0.42)
    k.bx(BD, 0.7, 1.3, 0.4, 2.6, F1, F1 + 2.3, "oak", 0.03)  # wardrobe against the partition
    k.bx(BD, 1.3, 1.32, 1.49, 1.51, F1 + 0.3, F1 + 2.1, "wood_dark", 0)
    for y in (1.42, 1.58):
        k.bx(BD, 1.3, 1.34, y - 0.015, y + 0.015, F1 + 1.0, F1 + 1.5, "bronze", 0)
    k.col("wardrobe", 0.7, 1.3, 0.4, 2.6, F1, F1 + 2.3)
    k.bx(BD, 2.3, 3.9, 3.74, 3.775, F1 + 1.4, F1 + 2.3, "wall_ochre", 0)  # a big warm canvas over the bed
    k.bx(BD, 2.6, 3.3, 3.73, 3.74, F1 + 1.55, F1 + 2.1, "terracotta", 0)

    # ------------------------------------------------------------ v_study: desk, shelves, a reading chair
    S = "f1_shell"
    k.bx(S, -5.28, -4.5, -0.3, 1.6, F1 + 0.72, F1 + 0.78, "oak", 0.02)
    for y in (-0.2, 1.5):
        k.bx(S, -5.25, -4.55, y - 0.04, y + 0.04, F1, F1 + 0.72, "fur_charcoal", 0.01)
    k.col("desk", -5.28, -4.5, -0.3, 1.6, F1, F1 + 0.78)
    k.bx(S, -5.0, -4.7, 0.4, 0.9, F1 + 0.78, F1 + 0.8, "plastic_black", 0.005)  # laptop base
    k.add(S, lib.box("laptop_lid", (0.32, 0.02, 0.24), (-5.0, 0.65, F1 + 0.8), rot=(0, 0, 90), mat="steel",
                     bevel=0.005))
    k.add(S, lib.tube("desk_lamp", [(-5.15, 1.35, F1 + 0.78), (-5.0, 1.3, F1 + 1.25), (-4.75, 1.25, F1 + 1.2)], 0.015,
                      mat="bronze"))
    k.add(S, lib.cone("lamp_head", 0.08, 0.13, (-4.75, 1.25, F1 + 1.08), mat=lib.emit("amber_window")))
    chair(k, S, -4.2, 0.65, F1, -90, seat="fur_charcoal")
    # shelves on the west wall by the front glass, full of books, facing the room
    k.bx(S, -5.275, -5.2, -1.85, -0.5, F1 + 0.005, F1 + 2.2, "fur_charcoal", 0.01)
    for y0, y1 in ((-1.85, -1.8), (-0.55, -0.5)):
        k.bx(S, -5.2, -4.94, y0, y1, F1, F1 + 2.2, "oak", 0.01)
    k.bx(S, -5.2, -4.94, -1.8, -0.55, F1 + 2.15, F1 + 2.2, "oak", 0.01)
    k.col("shelves", -5.3, -4.94, -1.85, -0.5, F1, F1 + 2.2)
    r = random.Random(5)
    for s_ in range(4):
        z = F1 + 0.1 + s_ * 0.52
        k.bx(S, -5.2, -4.95, -1.8, -0.55, z - 0.03, z, "oak", 0)
        y = -1.76
        while y < -0.66:
            w = r.uniform(0.04, 0.09)
            h = r.uniform(0.22, 0.38)
            k.bx(S, -5.19, -4.99, y, y + w, z, z + h, r.choice(("cloth_red", "tarp_blue", "cream", "wall_ochre",
                                                                "auto_green", "plum")), 0)
            y += w + 0.012
            if r.random() < 0.15:
                y += 0.18
    k.bx(S, -1.6, -0.2, -1.2, 1.8, F1 + 0.006, F1 + 0.022, "wall_sky", 0.006)  # rug
    # reading chair by the shelves, looking out at the deck; the plant in the corner by the stairwell rail
    # (both clear of the lines landing -> door -> bedroom and study -> slider -> deck)
    k.add(S, lib.box("lounge", (0.85, 0.85, 0.4), (-4.0, -1.3, F1), rot=(0, 0, 25), mat="fur_charcoal", bevel=0.08))
    k.add(S, lib.box("lounge_back", (0.85, 0.2, 0.75), (-4.1, -0.95, F1), rot=(0, 0, 25), mat="fur_charcoal",
                     bevel=0.08))
    k.col("lounge", -4.45, -3.55, -1.75, -0.85, F1, F1 + 0.4)
    k.add(S, lib.cyl("pot", 0.2, 0.42, (0.05, 2.17, F1), radius_top=0.24, mat="travertine"))
    k.add(S, blob("plant", (0.55, 0.55, 0.75), (0.05, 2.17, F1 + 0.42), mat="leaf_light"))
    k.col("study_pot", -0.19, 0.29, 1.93, 2.41, F1, F1 + 0.42)

    # ------------------------------------------------------------ v_deck: two chairs, a side table, planters
    DK = "f1_shell"
    for x, t in ((-3.8, 20), (-2.6, -20)):
        chair(k, DK, x, -2.75, F1, t, seat="wall_ochre")
    k.add(DK, lib.cyl("side_table", 0.25, 0.48, (-3.2, -2.55, F1), mat="bronze"))
    k.col("deck_table", -3.45, -2.95, -2.8, -2.3, F1, F1 + 0.48)
    for x in (2.3, 3.9):
        k.bx(DK, x - 0.45, x + 0.45, -3.38, -2.98, F1, F1 + 0.45, "fur_charcoal", 0.03)
        for dx in (-0.25, 0.0, 0.25):
            k.add(DK, blob("grass", (0.3, 0.26, 0.45), (x + dx, -3.18, F1 + 0.4), mat="leaf_light"))
        k.col("deck_planter", x - 0.45, x + 0.45, -3.38, -2.98, F1, F1 + 0.45)

    # ------------------------------------------------------------ first-floor ceiling, roof
    k.bx("f1_ceil", -5.3, 5.3, -1.9, 3.8, 5.87, CEIL1 - 0.01, "fur_white", 0.01)
    RF = "roof"
    k.bx(RF, -6.0, 6.0, -4.4, 4.4, CEIL1, ROOF, "fur_charcoal", 0.02)
    k.bx(RF, -6.0, 6.0, -4.4, 4.4, ROOF, ROOF + 0.12, "stone_a", 0.04)  # gravel top
    k.bx(RF, -6.05, 6.05, -4.45, 4.45, CEIL1 + 0.02, ROOF + 0.08, "fur_charcoal", 0.03)  # fascia
    for x0, x1, y0, y1 in ((-6.0, 6.0, -4.4, -1.9), (-6.0, -5.5, -1.9, 4.4), (5.5, 6.0, -1.9, 4.4),
                           (-5.5, 5.5, 4.0, 4.4)):  # timber-lined soffit, the overhang's underside
        k.bx(RF, x0, x1, y0, y1, CEIL1 - 0.04, CEIL1 + 0.01, "oak", 0.005)
    for i in range(1, 16):  # soffit battens over the deck
        x = -6.0 + i * 0.75
        k.bx(RF, x - 0.02, x + 0.02, -4.39, -1.91, CEIL1 - 0.07, CEIL1 - 0.03, "wood_dark", 0)
    k.col("roof", -6.05, 6.05, -4.45, 4.45, CEIL1 - 0.04, ROOF + 0.12)
    k.bx(RF, 2.0, 3.6, 1.0, 2.6, ROOF + 0.12, ROOF + 0.5, "concrete", 0.04)  # a low skylight box
    k.bx(RF, 2.1, 3.5, 1.1, 2.5, ROOF + 0.5, ROOF + 0.54, "glass", 0.0)
    k.col("skylight", 2.0, 3.6, 1.0, 2.6, ROOF + 0.12, ROOF + 0.54)
    # recessed downlights in the soffit over the entrance and the deck
    for x in (-3.5, -1.1, 3.37):  # off the battens' x so no bottoms share a plane
        k.add(RF, lib.cyl("downlight", 0.07, 0.03, (x, -3.95, CEIL1 - 0.07), mat=lib.emit("amber_window")))

    k.join_all([
        ("f0_shell", dict(floor=0)),
        ("f0_cut", dict(floor=0, hide_in=LIVING)),
        ("f0_ceil", dict(floor=0, cut="ceil")),
        ("f1_shell", dict(floor=1)),
        ("f1_cut", dict(floor=1, hide_in=UPPER)),
        ("f1_part", dict(floor=1, hide_in="v_study")),
        ("f1_ceil", dict(floor=1, cut="ceil")),
        ("roof", dict(floor=2, cut="roof")),
    ])

    # ------------------------------------------------------------ zones, lights, marks
    lib.zone("gravity", (14.4, 11.8, 7.6), (0, -0.4, -1.0), floor=0, kind="gravity")
    # Keep the cutaway active from the first rise through the landing.
    lib.zone("entry", (3.28, 2.72, 3.35), (-1.1, -4.31, -0.68), floor=0, kind="room", room="v_living")
    lib.zone("stair", (5.98, 1.32, 3.0), (-2.18, 3.14, F0), floor=0, kind="room", room="v_living")
    lib.zone("v_living", (6.15, 6.7, 2.8), (-2.15, 0.3, F0), floor=0, kind="room", room="v_living")
    lib.zone("v_dining", (4.15, 6.7, 2.8), (3.125, 0.3, F0), floor=0, kind="room", room="v_dining")
    lib.zone("v_study", (5.6, 5.5, 2.75), (-2.4, 0.9, F1), floor=1, kind="room", room="v_study")
    lib.zone("v_bed", (4.4, 5.5, 2.75), (3.0, 0.9, F1), floor=1, kind="room", room="v_bed")
    lib.zone("v_deck", (10.8, 1.3, 2.75), (0, -2.8, F1), floor=1, kind="room", room="v_deck")
    lib.light("living", (-3.0, 0.5, 2.5), "amber_window", radius=5.0, intensity=1.0)
    lib.light("dining", (3.2, 0.6, 2.5), "amber_window", radius=5.0, intensity=1.0)
    lib.light("bedroom", (3.0, 1.0, 5.5), "amber_window", radius=4.5, intensity=0.9)
    lib.light("entrance", (-1.1, -3.9, 2.6), "amber_window", radius=3.5, intensity=1.1)
    lib.cam("villa", (10.5, -13.0, 6.5), (0.0, 0.0, 2.6), fov=35.0)

    # ------------------------------------------------------------ previews
    prefix = "tools/blender/out/previews/villa"
    lib.VIEWS["back_iso"] = (-1.0, 1.0, 0.75)
    lib.render_preview(prefix, views=("iso", "front", "back_iso", "top"))
    for room_id, fl, focus in (("v_living", 0, ((0, 0.3, 1.4), 6.4)), ("v_bed", 1, ((0, 0, 4.4), 6.4)),
                               ("v_study", 1, ((-2.4, 0.8, 4.4), 4.0))):
        hidden = dollhouse(room_id, fl)
        lib.render_preview(f"{prefix}_doll_{room_id}", views=("iso",), focus=focus)
        if room_id == "v_study":  # the stairwell from above: the stair must arrive on the landing
            lib.render_preview(f"{prefix}_doll_stair", views=("top", "iso"), focus=((-2.2, 2.6, 3.0), 3.2))
        for o in hidden:
            o.hide_render = False
    lib.finish("villa", previews=False)
    lineup()


def lineup():
    """Line-up preview: the villa beside his building (home.glb), for scale. Imported after export."""
    path = os.path.join(lib.ROOT, "public", "models", "home.glb")
    if not os.path.exists(path):
        return
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    for o in set(bpy.data.objects) - before:
        if o.parent is None:
            o.location.x -= 11.5
        if o.name.startswith(("col_", "zone_")):
            o.hide_render = True
    lib.render_preview("tools/blender/out/previews/villa_lineup", views=("front", "iso"))


# ---------------------------------------------------------------- the grounds

def agave(x, y, z, size=1.0, seed=0):
    """A blue-green rosette: stiff pointed leaves fanning out from the middle. Returns the pieces."""
    r = random.Random(seed)
    parts = []
    for ring, (n, tilt, ln) in enumerate(((7, 62, 0.62), (6, 38, 0.58), (4, 12, 0.5))):
        for i in range(n):
            yaw = i * 360 / n + ring * 23 + r.uniform(-8, 8)
            parts.append(lib.cone("leaf", 0.075 * size, ln * size * r.uniform(0.85, 1.1), (x, y, z),
                                  rot=(tilt + r.uniform(-6, 6), 0, yaw), sides=5,
                                  mat="auto_green" if ring < 2 else "wall_mint", bevel=0))
    return parts


def stone_box(k, bucket, x0, x1, y0, y1, z0, z1, faces="swne", top="travertine", big=1.0, rim=0.0):
    """Dry-stone block: dark core, split-stone courses on its faces, a pale cap (only a rim this wide if rim)."""
    zt = z1 - 0.06 if top else z1
    k.bx(bucket, x0, x1, y0, y1, z0, zt, "fur_charcoal", 0.02)
    for f in faces:
        k.clad(bucket, f, x0, x1, y0, y1, z0 + 0.15, zt, big)
    if top and rim:
        a, b, c, d = x0 - 0.04, x1 + 0.04, y0 - 0.04, y1 + 0.04
        for p in ((a, b, c, c + rim), (a, b, d - rim, d), (a, a + rim, c + rim, d - rim), (b - rim, b, c + rim, d - rim)):
            k.bx(bucket, *p, z1 - 0.07, z1, top, 0.02)
    elif top:
        k.bx(bucket, x0 - 0.04, x1 + 0.04, y0 - 0.04, y1 + 0.04, z1 - 0.07, z1, top, 0.02)


def villa_sign():
    lib.reset()
    lib.asset("villa_sign", kind="prop")
    k = Kit(3)
    stone_box(k, "body", -1.2, 1.2, -0.5, 0.5, -0.3, 1.0, big=0.9, rim=0.16)
    k.bx("body", -1.1, 1.1, -0.4, 0.4, 0.9, 0.95, "wood_dark", 0.01)  # soil
    for x, sz, sd in ((-0.55, 1.35, 1), (0.5, 1.1, 2)):
        for p in agave(x, 0.05, 0.93, sz, sd):
            k.add("body", p)
    for x, y in ((0.05, -0.2), (-0.05, 0.22), (0.95, 0.15)):  # tufts of dry grass
        for t in (-25, 0, 25):
            k.add("body", lib.cone("tuft", 0.03, 0.3, (x, y, 0.93), rot=(t, 0, 40 + t * 2), sides=4, bevel=0,
                                   mat="wall_ochre"))
    # back-lit plaque: travertine board, a glowing rim behind it, the painted face
    k.bx("body", -0.78, 0.78, -0.64, -0.58, 0.22, 0.78, "travertine", 0.01)
    lib.box("glow_plaque", (1.66, 0.015, 0.62), (0, -0.578, 0.19), bevel=0, mat=lib.emit("amber_window", 2.5))
    lib.sign("dkcc", (1.5, 0.5), (0, -0.645, 0.5), mat="cream")
    k.join_all([("body", {})])
    k.col("planter", -1.24, 1.24, -0.54, 0.54, -0.3, 1.0)
    lib.point("dkcc", (0, -0.9, 0.5), "card", "DKCC", 1.8)
    lib.light("dkcc", (0, -0.9, 0.4), "amber_window", radius=2.5, intensity=1.0)
    lib.finish("villa_sign")


def villa_gate():
    lib.reset()
    lib.asset("villa_gate", kind="building")
    k = Kit(9)
    for x in (-1.8, 1.8):  # two split-stone piers, centres 3.6 apart
        stone_box(k, "body", x - 0.4, x + 0.4, -0.35, 0.35, -0.4, 2.7, top=None)
        k.col("pier", x - 0.4, x + 0.4, -0.35, 0.35, -0.4, 2.7)
    # flat lintel: an oak beam in a bronze band
    k.bx("body", -2.3, 2.3, -0.4, 0.4, 2.7, 2.98, "oak", 0.03)
    k.bx("body", -2.32, 2.32, -0.42, 0.42, 2.98, 3.06, "bronze", 0.02)
    k.bx("body", -2.32, 2.32, -0.42, 0.42, 2.64, 2.72, "bronze", 0.01)
    k.col("lintel", -2.3, 2.3, -0.4, 0.4, 2.7, 3.06)
    # Fixed side leaf on the right. Leave 10% of the 2.8 m opening clear,
    # widening the slit to 52 cm at paw level so the cat can slip through.
    side = [k.bx(None, 0.62, 1.32, -0.05, 0.05, -0.1, 2.2, "bronze", 0.01)]
    for i in range(5):
        x = 0.72 + i * 0.13
        side.append(k.bx(None, x - 0.025, x + 0.025, -0.08, -0.05, 0.1, 2.1, "oak", 0))
    lib.join(side, "gate_side")
    k.col("gate_side", 0.62, 1.32, -0.05, 0.05, -0.1, 2.2)
    leaf = []
    for name, left, right, bottom in (("gate_leaf", -1.39, 0.10, -0.15), ("gate_latch", 0.10, 0.34, 0.52)):
        leaf.append(k.bx(None, left, right, -0.05, 0.05, bottom, 2.2, "bronze", 0.01))
        k.col(name, left, right, -0.08, 0.05, bottom, 2.2)
    for i in range(13):
        x = -1.30 + i * 0.13
        leaf.append(k.bx(None, x - 0.03, x + 0.03, -0.08, -0.05, 0.10 if x < 0.10 else 0.58, 2.1, "oak", 0))
    lib.join(leaf, "gate_leaf")
    k.bx("body", -1.4, 0.62, -0.35, 0.35, -0.05, 0.02, "travertine", 0.01)  # threshold
    # lanterns on the piers' fronts
    glows = []
    for x in (-1.8, 1.8):
        k.bx("body", x - 0.12, x + 0.12, -0.5, -0.35, 1.75, 2.15, "bronze", 0.02)
        k.bx("body", x - 0.14, x + 0.14, -0.52, -0.33, 2.15, 2.2, "bronze", 0.01)
        glows.append(lib.box("lamp", (0.16, 0.04, 0.3), (x, -0.51, 1.8), bevel=0.005, mat=lib.emit("amber_window")))
    lib.join(glows, "glow_lantern")
    # the plaque on the right pier, back-lit
    k.bx("body", 1.33, 2.27, -0.49, -0.43, 1.05, 1.41, "travertine", 0.01)
    lib.box("glow_plaque", (1.0, 0.015, 0.4), (1.8, -0.428, 1.03), bevel=0, mat=lib.emit("amber_window"))
    lib.sign("dkcc", (0.9, 0.3), (1.8, -0.495, 1.23), mat="cream")
    k.join_all([("body", {})])
    lib.point("dkcc", (1.8, -0.9, 1.0), "card", "DKCC", 1.8)
    lib.light("gate", (0, -0.9, 2.2), "amber_window", radius=3.0, intensity=1.0)
    lib.finish("villa_gate")


def villa_wall():
    lib.reset()
    lib.asset("villa_wall", kind="building")
    k = Kit(21)
    stone_box(k, "body", -1.5, 1.5, -0.2, 0.2, -0.5, 0.9, faces="sn", big=1.1)
    k.join_all([("body", {})])
    k.col("wall", -1.5, 1.5, -0.24, 0.24, -0.5, 0.9)
    lib.finish("villa_wall")


def villa_pool():
    lib.reset()
    lib.asset("villa_pool", kind="building")
    k = Kit(4)
    # sunk basin: stone sides down to the skirt, a pale lining, water clear of the spherical ground at the centre
    k.bx("body", -3.4, 3.4, -2.0, 2.0, -0.9, -0.36, "stone_a", 0.02)  # basin floor
    for x0, x1, y0, y1 in ((-3.4, 3.4, -2.0, -1.6), (-3.4, 3.4, 1.6, 2.0), (-3.4, -3.0, -1.6, 1.6),
                           (3.0, 3.4, -1.6, 1.6)):
        k.bx("body", x0, x1, y0, y1, -0.9, 0.14, "stone_a", 0.02)
        k.bx("body", x0 - 0.04 * (x0 < -3.3), x1 + 0.04 * (x1 > 3.3), y0 - 0.04 * (y0 < -1.9),
             y1 + 0.04 * (y1 > 1.9), 0.13, 0.2, "travertine", 0.02)
        k.col("coping", x0, x1, y0, y1, -0.9, 0.2)
    k.bx("body", -2.99, 2.99, -1.59, 1.59, -0.37, 0.02, "wall_sky", 0)
    # The cat stands on submerged tiles, never on the animated surface.
    k.col("basin", -3, 3, -1.6, 1.6, -0.36, 0.02)
    for s in (-1, 1):
        y = s * 2.24
        k.bx("body", -2.1, 2.1, y - 0.2, y + 0.2, -0.35, 0.035, "travertine", 0.015)
        # Autostep is unreliable against a radial approach to this flat edge.
        ramp("pool_step_" + ("n" if s > 0 else "s"), -2.1, 2.1, (s * 1.98, 0.2), (s * 2.64, -0.19), pad=0)
    for x0, x1, y0, y1 in ((-3.0, 3.0, -1.6, -1.585), (-3.0, 3.0, 1.585, 1.6), (-3.0, -2.985, -1.585, 1.585),
                           (2.985, 3.0, -1.585, 1.585)):
        k.bx("body", x0, x1, y0, y1, -0.36, 0.07, "wall_sky", 0)
    # corner steps and a steel ladder
    for w, z in ((0.9, 0.08), (0.6, 0.14)):
        k.col("steps", 2.97 - w, 2.97, -1.57, -1.57 + w, -0.35, z)
        k.bx("body", 2.97 - w, 2.97, -1.57, -1.57 + w, -0.35, z, "travertine", 0.02)
    for y in (0.95, 1.35):
        k.add("body", lib.tube("ladder", [(-2.85, y, -0.3), (-2.85, y, 0.25), (-3.12, y, 0.45), (-3.2, y, 0.15)],
                               0.025, smooth=True, mat="steel"))
    k.join_all([("body", {})])
    lib.point("pool", (0, -1.8, 0.4), "thought", "Pool", 1.6)
    lib.light("pool", (0, 0, 0.3), "#8fdcff", radius=4.0, intensity=0.9)
    lib.finish("villa_pool")


def villa_pergola():
    lib.reset()
    lib.asset("villa_pergola", kind="building")
    k = Kit(6)
    k.bx("body", -2.2, 2.2, -1.7, 1.7, -0.4, 0.06, "travertine", 0.02)  # stone deck it stands on
    k.col("deck", -2.2, 2.2, -1.7, 1.7, -0.4, 0.06)
    for x in (-2.0, 2.0):
        for y in (-1.5, 1.5):
            k.bx("body", x - 0.08, x + 0.08, y - 0.08, y + 0.08, 0.06, 2.45, "oak", 0.02)
            k.bx("body", x - 0.11, x + 0.11, y - 0.11, y + 0.11, 0.06, 0.12, "bronze", 0.01)
            k.col("post", x - 0.08, x + 0.08, y - 0.08, y + 0.08, 0.06, 2.45)
    for y in (-1.5, 1.5):
        k.bx("body", -2.1, 2.1, y - 0.07, y + 0.07, 2.45, 2.6, "oak", 0.02)
    for i in range(11):
        x = -1.9 + i * 0.38
        k.bx("body", x - 0.03, x + 0.03, -1.65, 1.65, 2.6, 2.68, "oak", 0)
    # the table with six chairs and a runner
    k.bx("body", -1.1, 1.1, -0.45, 0.45, 0.78, 0.86, "oak", 0.03)
    for x in (-0.8, 0.8):
        k.bx("body", x - 0.06, x + 0.06, -0.3, 0.3, 0.06, 0.78, "fur_charcoal", 0.01)
    k.col("table", -1.1, 1.1, -0.45, 0.45, 0.78, 0.86)
    k.bx("body", -0.9, 0.9, -0.12, 0.12, 0.86, 0.87, "cream", 0)
    for x in (-0.7, 0.0, 0.7):
        chair(k, "body", x, -0.85, 0.06, 180)
        chair(k, "body", x, 0.85, 0.06, 0)
    k.add("body", lib.cyl("vase", 0.08, 0.28, (0.0, 0.0, 0.87), radius_top=0.05, mat="fur_charcoal"))
    k.add("body", blob("twigs", (0.3, 0.2, 0.32), (0.0, 0.0, 1.1), mat="wall_mint"))
    k.join_all([("body", {})])
    lib.finish("villa_pergola")


def villa_lounger():
    lib.reset()
    lib.asset("villa_lounger", kind="prop")
    k = Kit(7)
    k.bx("body", -0.35, 0.35, -0.95, 0.95, 0.15, 0.24, "oak", 0.02)
    for x in (-0.3, 0.3):
        for y in (-0.88, 0.88):
            k.bx("body", x - 0.04, x + 0.04, y - 0.04, y + 0.04, -0.06, 0.15, "oak", 0.01)
    k.bx("body", -0.32, 0.32, -0.92, 0.3, 0.24, 0.34, "fur_white", 0.04)  # seat cushion
    back = lib.empty("pivot", (0, 0.3, 0.3), rot=(35, 0, 0))
    parts = [lib.box("backrest", (0.7, 0.66, 0.06), (0, 0.33, 0), mat="oak", bevel=0.02, parent=back),
             lib.box("backcush", (0.64, 0.62, 0.1), (0, 0.33, 0.06), mat="fur_white", bevel=0.04, parent=back)]
    lib.set_parent(parts, None)
    bpy.data.objects.remove(back)
    for p in parts:
        k.add("body", p)
    for x in (-0.3, 0.3):  # struts propping the backrest
        k.add("body", lib.tube("strut", [(x, 0.88, 0.22), (x, 0.66, 0.6)], 0.025, mat="bronze"))
    k.add("body", lib.box("towel", (0.5, 0.3, 0.03), (0.0, -0.65, 0.34), rot=(0, 0, 8), mat="wall_sky", bevel=0.01))
    k.join_all([("body", {})])
    k.col("lounger", -0.35, 0.35, -0.95, 0.95, -0.06, 0.34)
    k.col("lounger_back", -0.35, 0.35, 0.3, 0.9, 0.34, 0.72)
    lib.point("perch", (0, -0.3, 0.8), "perch", "Sit", 1.2)
    lib.empty("spawn_perch", (0, -0.3, 0.35), rot=(0, 0, 180))
    lib.finish("villa_lounger")


def villa_olive():
    lib.reset()
    lib.asset("villa_olive", kind="prop")
    k = Kit(8)
    for i in range(10):  # a ring of rough stones round the bed
        a = i * math.tau / 10
        k.add("body", lib.box("ring", (0.42, 0.24, 0.28), (0.62 * math.cos(a), 0.62 * math.sin(a), -0.15),
                              rot=(0, 0, math.degrees(a) + 90), mat=STONES[i % 5], bevel=0.04))
    k.add("body", lib.cyl("soil", 0.58, 0.18, (0, 0, -0.12), mat="wood_dark", sides=10))
    # a gnarled trunk: two twisting stems that part at knee height
    for stem in (((0, 0, -0.1), (0.1, 0.04, 0.5), (0.22, 0.0, 1.0), (0.35, 0.1, 1.5)),
                 ((0, 0, -0.1), (-0.06, 0.02, 0.5), (-0.2, 0.08, 1.05), (-0.3, -0.05, 1.55))):
        k.add("body", lib.tube("trunk", list(stem), 0.12, sides=8, smooth=True, mat="wood_dark"))
    k.add("body", blob("knot", (0.36, 0.3, 0.5), (0.0, 0.02, 0.15), mat="wood_dark"))
    for a, end in (((0.35, 0.1, 1.5), (0.8, 0.3, 2.0)), ((0.35, 0.1, 1.5), (0.2, -0.5, 2.1)),
                   ((-0.3, -0.05, 1.55), (-0.8, -0.2, 2.0)), ((-0.3, -0.05, 1.55), (-0.1, 0.5, 2.2))):
        k.add("body", lib.tube("branch", [a, end], 0.06, sides=6, mat="wood_dark"))
    r = random.Random(11)
    for x, y, z, s_ in ((0.8, 0.3, 2.15, 1.15), (-0.8, -0.2, 2.1, 1.1), (0.2, -0.6, 2.25, 1.05),
                        (-0.15, 0.6, 2.3, 1.05), (0.0, 0.0, 2.55, 1.2), (0.55, -0.15, 2.6, 0.8),
                        (-0.5, 0.25, 2.6, 0.8), (0.1, 0.1, 2.9, 0.75)):
        k.add("body", blob("crown", (1.15 * s_, 1.0 * s_, 0.62 * s_), (x, y, z - 0.3 * s_),
                           mat="wall_mint" if r.random() < 0.6 else "leaf_dark", segments=10, rings=7))
    k.join_all([("body", {})])
    k.col("trunk", -0.15, 0.15, -0.15, 0.15, -0.2, 2.0)
    k.col("ring", -0.75, 0.75, -0.75, 0.75, -0.3, 0.13)
    lib.finish("villa_olive")


def villa_agave():
    lib.reset()
    lib.asset("villa_agave", kind="prop")
    k = Kit(12)
    stone_box(k, "body", -0.7, 0.7, -0.45, 0.45, -0.2, 0.45, big=0.8, rim=0.14)
    k.bx("body", -0.6, 0.6, -0.35, 0.35, 0.36, 0.41, "wood_dark", 0.01)
    for x, sz, sd in ((-0.33, 0.95, 4), (0.35, 0.8, 5)):
        for p in agave(x, 0.0, 0.4, sz, sd):
            k.add("body", p)
    k.join_all([("body", {})])
    k.col("planter", -0.74, 0.74, -0.49, 0.49, -0.2, 0.45)
    lib.finish("villa_agave")


def villa_bollard():
    lib.reset()
    lib.asset("villa_bollard", kind="prop")
    k = Kit(13)
    k.bx("body", -0.07, 0.07, -0.07, 0.07, -0.1, 0.48, "bronze", 0.02)
    k.bx("body", -0.08, 0.08, -0.08, 0.08, 0.6, 0.7, "bronze", 0.02)
    for x0, x1 in ((-0.07, -0.05), (0.05, 0.07)):
        k.bx("body", x0, x1, -0.07, 0.07, 0.48, 0.6, "bronze", 0)
    k.bx("body", -0.11, 0.11, -0.11, 0.11, -0.1, 0.02, "travertine", 0.02)
    lib.box("glow_bollard", (0.1, 0.12, 0.12), (0, 0, 0.48), bevel=0.005, mat=lib.emit("amber_window"))
    k.join_all([("body", {})])
    k.col("bollard", -0.08, 0.08, -0.08, 0.08, -0.1, 0.7)
    lib.point("lamp", (0, -0.3, 0.5), "lamp", "Light", 1.0)
    lib.light("bollard", (0, 0, 0.55), "amber_window", radius=2.5, intensity=0.9)
    lib.finish("villa_bollard")


ASSETS = {"villa": villa, "villa_sign": villa_sign, "villa_gate": villa_gate, "villa_wall": villa_wall,
          "villa_pool": villa_pool, "villa_pergola": villa_pergola, "villa_lounger": villa_lounger,
          "villa_olive": villa_olive, "villa_agave": villa_agave, "villa_bollard": villa_bollard}


def main():
    for name in lib.argv() or list(ASSETS):
        ASSETS[name]()


lib.run(main)
