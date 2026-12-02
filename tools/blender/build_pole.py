"""A concrete electricity pole, about 7 m: tapered square shaft on a collar, two cross-arms with insulators, a grey
transformer box at 3 m, a tangle of black cable stubs that end in the air (the engine draws no wires), and a bundle
of old posters wrapped round the base.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_pole.py
The transformer hangs on the front (-Y).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402

NAME = "pole"
H = 7.0


def stub(a, direction, length=1.0, drop=0.35):
    """A cable leaving point a along (dx, dy), sagging, cut off in the air."""
    dx, dy = direction
    pts = [(a[0] + dx * length * t, a[1] + dy * length * t, a[2] - drop * t * t) for t in (0, 0.25, 0.5, 0.75, 1)]
    lib.tube("cable", pts, 0.02, sides=4, mat="plastic_black")


def main():
    lib.reset()
    root = lib.asset(NAME, kind="prop")

    lib.cyl("collar", 0.3, 0.3, (0, 0, -0.05), sides=4, rot=(0, 0, 45), bevel=0.04, mat="concrete")
    lib.cyl("shaft", 0.2, H - 0.2, (0, 0, 0.2), radius_top=0.12, sides=4, rot=(0, 0, 45), bevel=0.025,
            mat="concrete")
    lib.cyl("cap", 0.1, 0.08, (0, 0, H), sides=4, rot=(0, 0, 45), bevel=0.02, mat="concrete")
    # bolt holes / climbing steps up one side
    for z in range(4, 12):
        lib.box("step", (0.12, 0.05, 0.04), (0.1616 - 0.00415 * z, 0.0, z * 0.5), rot=(0, 0, 90), bevel=0, mat="steel")

    # two cross-arms with insulators; cables leave them and stop after a metre
    for z, w in ((6.6, 1.5), (5.9, 1.2)):
        lib.box("crossarm", (w, 0.1, 0.1), (0, 0, z), bevel=0.02, mat="steel")
        lib.tube("brace", [(-w * 0.3, 0, z), (0, 0, z - 0.45), (w * 0.3, 0, z)], 0.02, mat="steel")
        for x in (-w / 2 + 0.08, 0.0 if w > 1.3 else None, w / 2 - 0.08):
            if x is None:
                continue
            lib.cyl("insulator", 0.05, 0.12, (x, 0, z + 0.1), sides=8, bevel=0, mat="cream")
            lib.blob("insulator_cap", (0.1, 0.1, 0.08), (x, 0, z + 0.2), mat="cream", segments=8, rings=5)
            top = (x, 0, z + 0.25)
            stub(top, (0.15, -1), 1.0, 0.25)
            stub(top, (-0.1, 1), 1.1, 0.3)

    # transformer box on brackets, cooling fins, bushings with cables up to the lower arm
    for z in (2.85, 3.55):
        lib.box("bracket", (0.12, 0.5, 0.06), (0, -0.25, z), bevel=0.015, mat="steel")
    lib.box("transformer", (0.62, 0.42, 0.72), (0, -0.5, 2.9), bevel=0.04, mat="tin")
    lib.box("tx_lid", (0.7, 0.5, 0.06), (0, -0.5, 3.62), bevel=0.02, mat="slate")
    for k in range(5):
        lib.box("fin", (0.03, 0.08, 0.55), (-0.24 + k * 0.12, -0.74, 2.98), bevel=0, mat="slate")
    lib.box("tx_plate", (0.02, 0.2, 0.12), (0.315, -0.5, 3.3), bevel=0.006, mat="auto_yellow")
    for x in (-0.2, 0.0, 0.2):
        lib.cyl("bushing", 0.04, 0.16, (x, -0.5, 3.68), sides=8, bevel=0.01, mat="cream")
        lib.tube("tx_cable", [(x, -0.5, 3.84), (x * 1.5, -0.35, 4.6), (x * 2.5, -0.05, 5.85)], 0.018,
                 sides=4, smooth=True, mat="plastic_black")
    # the tangle: loose loops and stubs round the pole between the box and the arms
    for k, (r, z) in enumerate(((0.12, 4.4), (0.105, 4.7), (0.12, 5.1))):
        ring = [(r * math.cos(a) + 0.04 * k, r * math.sin(a), z + 0.12 * math.sin(2 * a + k))
                for a in (i * math.tau / 8 for i in range(9))]
        lib.tube("tangle", ring, 0.018, sides=4, smooth=True, mat="plastic_black")
    for z, d in ((4.5, (1, 0.3)), (4.9, (-1, -0.2)), (5.2, (0.6, 0.8)), (4.2, (-0.5, -0.9))):
        stub((d[0] * 0.08, d[1] * 0.08, z), d, 0.9, 0.4)
    lib.tube("down_cable", [(0.14, 0.05, 4.3), (0.14, 0.06, 3.0), (0.13, 0.07, 1.9)], 0.016, mat="plastic_black")
    lib.box("meter_box", (0.24, 0.14, 0.32), (0.0, 0.18, 1.75), bevel=0.02, mat="slate")

    # old posters wrapped round the base, layer over layer
    for k, (z, h, m, rz) in enumerate(((0.4, 0.5, "wall_pink", 2), (0.75, 0.55, "auto_yellow", -3),
                                        (1.15, 0.45, "cream", 4), (0.55, 0.33, "wall_sky", -2),
                                        (1.5, 0.3, "wall_pink", 1))):
        s = 0.29 + 0.006 * k
        lib.box("poster", (s, s, h), (0, 0, z), rot=(0, 0, rz), bevel=0.008, mat=m)

    lib.join([o for o in root.children if o.type == "MESH"], "pole_body")
    lib.collider_box("shaft", (0.34, 0.34, H))
    lib.collider_box("transformer", (0.7, 0.55, 0.8), (0, -0.5, 2.85))
    lib.render_preview(f"tools/blender/out/previews/{NAME}_box", views=("iso",), focus=((0, -0.3, 3.3), 0.9))
    lib.finish(NAME)


lib.run(main)
