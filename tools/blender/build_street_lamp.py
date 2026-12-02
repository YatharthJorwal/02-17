"""Sample asset: a Delhi mohalla street light. Stepped steel pole on a concrete footing, kerb-paint
bands, sodium lamp head on a curved bracket arm, junction box, cross-arm with cable stubs. About 5.5 m.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_street_lamp.py
Writes public/models/street_lamp.glb, tools/blender/out/street_lamp.blend and
tools/blender/out/previews/street_lamp*_*.png. The lamp head hangs over the front (-Y).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402

NAME = "street_lamp"


def main():
    lib.reset()
    root = lib.asset(NAME, kind="prop")

    # footing
    lib.box("footing", (0.7, 0.7, 0.42), (0, 0, -0.12), bevel=0.07, mat="concrete")
    lib.box("plinth", (0.48, 0.48, 0.18), (0, 0, 0.3), bevel=0.05, mat="concrete")

    # stepped tubular pole with collars at the steps (thicker than life: clay proportions)
    lib.cyl("pole_low", 0.11, 2.2, (0, 0, 0.48), mat="steel")
    lib.cyl("collar_low", 0.145, 0.11, (0, 0, 2.62), bevel=0.03, mat="steel")
    lib.cyl("pole_mid", 0.088, 1.7, (0, 0, 2.68), mat="steel")
    lib.cyl("collar_mid", 0.118, 0.1, (0, 0, 4.33), bevel=0.028, mat="steel")
    lib.cyl("pole_top", 0.068, 0.92, (0, 0, 4.38), mat="steel")
    lib.blob("pole_cap", (0.2, 0.2, 0.16), (0, 0, 5.27), mat="steel")
    # kerb paint: black and yellow bands
    for i in range(4):
        lib.cyl("band", 0.125, 0.26, (0, 0, 0.48 + i * 0.26), bevel=0.025,
                mat="plastic_black" if i % 2 == 0 else "auto_yellow")

    # bracket arm towards the street, with a stay rod and two clamps
    lib.tube("arm", [(0, 0, 4.95), (0, -0.42, 5.27), (0, -0.95, 5.4), (0, -1.35, 5.36)], 0.05, sides=8,
             smooth=True, mat="steel")
    lib.tube("stay", [(0, 0, 4.6), (0, -0.8, 5.32)], 0.02, mat="steel")
    for z in (4.56, 4.91):
        lib.cyl("clamp", 0.09, 0.08, (0, 0, z), bevel=0.02, mat="plastic_black")

    # sodium lamp head: clay shell with a glowing bowl underneath
    lib.blob("head", (0.5, 1.0, 0.3), (0, -1.72, 5.36), mat="tin", rot=(-6, 0, 0), anchor="center")
    lib.cyl("head_neck", 0.075, 0.2, (0, -1.28, 5.37), rot=(96, 0, 0), bevel=0.02, mat="plastic_black",
            anchor="center")
    lens = lib.blob("glow_lamp", (0.38, 0.72, 0.26), (0, -1.77, 5.28), mat=lib.emit("amber_window", 3.0),
                    rot=(-6, 0, 0), anchor="center")

    # junction box strapped to the front of the pole
    lib.box("jbox", (0.4, 0.2, 0.5), (0, -0.21, 1.62), bevel=0.03, mat="tin")
    lib.box("jbox_door", (0.3, 0.03, 0.38), (0, -0.315, 1.67), bevel=0.012, mat="slate")
    lib.box("jbox_hood", (0.48, 0.3, 0.045), (0, -0.22, 2.13), rot=(-12, 0, 0), bevel=0.015, mat="tin")
    lib.blob("jbox_knob", (0.05, 0.04, 0.05), (0.1, -0.335, 1.8), mat="plastic_black", anchor="center", segments=8,
             rings=5)
    for z in (1.72, 2.0):
        lib.cyl("strap", 0.12, 0.04, (0, 0, z), bevel=0, mat="plastic_black")
    lib.sign("sticker", (0.13, 0.13), (-0.05, -0.3375, 1.93), mat="auto_yellow", note="danger sticker")
    # conduit down into the footing and a cable up the pole to the arm
    lib.tube("conduit", [(0.1, -0.21, 1.64), (0.1, -0.17, 1.3), (0.1, -0.16, 0.45)], 0.026, mat="plastic_black")
    lib.tube("riser", [(-0.08, -0.18, 2.1), (-0.07, -0.125, 2.7), (-0.05, -0.105, 4.4), (-0.03, -0.08, 4.9)],
             0.016, mat="plastic_black")

    # cross-arm with two insulators and cut-off cable stubs (the engine strings real wires between poles)
    lib.box("crossarm", (1.2, 0.09, 0.09), (0, 0.1, 4.7), bevel=0.015, mat="wood_dark")
    for sx in (-1, 1):
        x = sx * 0.48
        lib.cyl("insulator", 0.055, 0.12, (x, 0.1, 4.79), sides=10, bevel=0.015, mat="cream")
        lib.blob("insulator_cap", (0.095, 0.095, 0.08), (x, 0.1, 4.89), mat="cream", segments=10, rings=6)
        lib.tube("cable_stub", [(x + sx * 1.0 * t, 0.1, 4.87 - 0.3 * t * t) for t in (0, 0.25, 0.5, 0.75, 1)],
                 0.016, mat="plastic_black")
    # the coil of spare cable every Delhi pole wears
    for k, r in enumerate((0.21, 0.18)):
        ring = [(r * math.cos(a) + 0.03 * k, 0.11 + 0.025 * k, 3.4 + r * 1.15 * math.sin(a) - 0.04 * k)
                for a in (i * math.tau / 6 for i in range(7))]
        lib.tube("coil", ring, 0.017, smooth=True, mat="plastic_black")
    lib.tube("coil_tail", [(0.0, 0.12, 3.62), (0.03, 0.11, 4.1), (0.02, 0.1, 4.66)], 0.014, mat="plastic_black")
    # a kite that never came down, caught on the left cable
    lib.tube("kite_string", [(-1.2, 0.1, 4.72), (-1.16, 0.08, 4.5), (-1.1, 0.055, 4.2)], 0.006, sides=4, mat="cream")
    lib.extrude("kite", [(0, 0.2), (0.17, 0.04), (0, -0.27), (-0.17, 0.04)], 0.012, (-1.1, 0.05, 4.3), plane="xz",
                rot=(6, 10, 18), bevel=0, mat="cloth_red")
    lib.tube("kite_tail", [(-1.09, 0.05, 4.05), (-1.09, 0.06, 3.95), (-1.02, 0.05, 3.85), (-1.06, 0.06, 3.75)], 0.008,
             sides=4, mat="cream")

    # everything static becomes one mesh (one primitive per material); the lens stays a node of its own
    # (glow_lamp) so the engine can halo and flicker it
    static = [o for o in root.children if o.type == "MESH" and o is not lens and not o.name.startswith(lib.PREFIXES)]
    lib.join(static, "body")

    # tags for the engine
    lib.point("lamp", (0, -0.8, 1.0), "thought", "Street light", 1.6)
    lib.light("lamp", (0, -1.77, 5.05), "amber_window", radius=7.0, intensity=1.0, flicker=1)
    lib.collider_box("footing", (0.7, 0.7, 0.48))
    lib.collider_box("pole", (0.24, 0.24, 4.9), (0, 0, 0.48))
    lib.collider_box("jbox", (0.44, 0.26, 0.56), (0, -0.21, 1.62))

    prefix = f"tools/blender/out/previews/{NAME}"
    lib.render_preview(prefix + "_head", views=("iso", "side"), focus=((0, -0.85, 4.95), 1.1))
    lib.render_preview(prefix + "_base", views=("iso",), focus=((0, -0.1, 1.15), 1.2))
    lib.finish(NAME)


lib.run(main)
