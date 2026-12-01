"""A wooden slatted fruit crate, 0.42 cube, full of oranges. One knockable node, dyn_crate.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_crate.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402

NAME = "crate"
lib.PALETTE.update({"cone_orange": "#e8622c"})  # the oranges
S, P = 0.42, 0.045  # crate size, corner post


def main():
    lib.reset()
    lib.asset(NAME, kind="prop")
    h = S / 2 - P / 2
    parts = [lib.box("bottom", (S - 0.02, S - 0.02, 0.03), (0, 0, 0.01), bevel=0, mat="wood_light")]
    for sx in (-1, 1):
        for sy in (-1, 1):
            parts.append(lib.box("post", (P, P, S), (sx * h, sy * h, 0), bevel=0.01, mat="wood_dark"))
    # three slats per side with gaps between them
    for z in (0.03, 0.17, 0.31):
        for sy in (-1, 1):
            parts.append(lib.box("slat", (S - 0.03, 0.022, 0.085), (0, sy * (S / 2 - 0.012), z), bevel=0.006,
                                 mat="wood_light"))
        for sx in (-1, 1):
            parts.append(lib.box("slat", (0.022, S - 0.03, 0.085), (sx * (S / 2 - 0.012), 0, z), bevel=0.006,
                                 mat="wood_light"))
    # oranges heaped above the rim
    for x, y, z in ((-0.1, -0.1, 0.3), (0.0, -0.11, 0.31), (0.11, -0.09, 0.3), (-0.1, 0.0, 0.31), (0.01, 0.0, 0.34),
                    (0.11, 0.02, 0.31), (-0.09, 0.11, 0.3), (0.02, 0.11, 0.31), (0.11, 0.11, 0.3), (0.0, 0.0, 0.38)):
        parts.append(lib.blob("orange", (0.105, 0.105, 0.1), (x, y, z), mat="cone_orange", segments=8, rings=5))
    lib.dyn(lib.join(parts, "dyn_" + NAME), 2.0)
    lib.finish(NAME)


lib.run(main)
