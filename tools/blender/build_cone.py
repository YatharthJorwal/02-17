"""A traffic cone, 0.5 tall: orange body, two white bands, a black square foot. One knockable node, dyn_cone.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_cone.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402

NAME = "cone"
lib.PALETTE.update({"cone_orange": "#e8622c"})
B, H, R0, R1 = 0.045, 0.455, 0.15, 0.035  # foot height, body height, body radius bottom and top


def r(z):
    return R0 + (R1 - R0) * (z - B) / H


def main():
    lib.reset()
    lib.asset(NAME, kind="prop")
    parts = [lib.box("foot", (0.36, 0.36, B), bevel=0.015, mat="plastic_black"),
             lib.cyl("body", R0, H, (0, 0, B), radius_top=R1, sides=16, bevel=0.012, mat="cone_orange")]
    for z0, h in ((0.2, 0.07), (0.32, 0.05)):
        parts.append(lib.cyl("band", r(z0) + 0.007, h, (0, 0, z0), radius_top=r(z0 + h) + 0.007, sides=16, bevel=0.0,
                             mat="fur_white"))
    lib.dyn(lib.join(parts, "dyn_" + NAME), 0.8)
    lib.finish(NAME)


lib.run(main)
