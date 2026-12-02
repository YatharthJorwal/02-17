"""A wooden slatted fruit crate, 0.42 cube, full of oranges. dyn_crate is the crate (a solid lower part and four
walls as col_ children); the top layer of oranges are loose balls, dyn_orange_1..10, so they spill when it is knocked.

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
BED = 0.25  # top of the packed lower part: the loose oranges sit on it


def main():
    lib.reset()
    lib.asset(NAME, kind="prop")
    h = S / 2 - P / 2
    parts = [lib.box("bottom", (S - 0.02, S - 0.02, 0.03), (0, 0, 0.01), bevel=0, mat="wood_light")]
    for sx in (-1, 1):
        for sy in (-1, 1):
            parts.append(lib.box("post", (P, P, S), (sx * h, sy * h, 0), bevel=0.01, mat="wood_dark"))
    # three slats per side with gaps between them, 4 mm inside the posts' faces (no shared plane)
    for z in (0.03, 0.17, 0.31):
        for sy in (-1, 1):
            parts.append(lib.box("slat", (S - 0.03, 0.022, 0.085), (0, sy * (S / 2 - 0.016), z), bevel=0.006,
                                 mat="wood_light"))
        for sx in (-1, 1):
            parts.append(lib.box("slat", (0.022, S - 0.03, 0.085), (sx * (S / 2 - 0.016), 0, z), bevel=0.006,
                                 mat="wood_light"))
    # the lower part of the crate is packed full (straw, seen through the slats) under paper the loose ones sit on
    parts.append(lib.box("straw", (S - 0.07, S - 0.07, BED - 0.05), (0, 0, 0.03), bevel=0.01, mat="wall_ochre"))
    parts.append(lib.box("paper", (S - 0.07, S - 0.07, 0.02), (0, 0, BED - 0.02), bevel=0.005, mat="cream"))
    crate = lib.dyn(lib.join(parts, "dyn_" + NAME), 2.0)
    T = 0.03  # wall collider thickness: the inner faces are at +-(S/2 - T)
    L = 0.15  # wall length: the corners stay open (0.105 wide, an orange's width) so a knocked crate spills, and the cat's ball cannot get in
    cols = [lib.collider_box("crate_body", (S, S, BED))]
    for sx, e in ((-1, "l"), (1, "r")):
        cols.append(lib.collider_box(f"crate_wall_{e}", (T, L, S - BED), (sx * (S / 2 - T / 2), 0, BED)))
    for sy, e in ((-1, "f"), (1, "b")):
        cols.append(lib.collider_box(f"crate_wall_{e}", (L, T, S - BED), (0, sy * (S / 2 - T / 2), BED)))
    lib.set_parent(cols, crate)
    # ten oranges: a 3 x 3 layer on the paper (centres 0.112 apart, balls of radius 0.0525) and one on top in the
    # middle; none touches another, a wall or the bed, so none jumps when the engine wakes it
    z0 = BED + 0.054
    spots = [(x, y, z0) for x in (-0.112, 0, 0.112) for y in (-0.112, 0, 0.112)] + [(0.056, 0.056, z0 + 0.072)]
    for i, (x, y, z) in enumerate(spots, 1):
        lib.dyn(lib.blob(f"orange_{i}", (0.105, 0.105, 0.1), (x, y, z), mat="cone_orange", anchor="center",
                         segments=8, rings=5), 0.2, shape="ball")
    lib.finish(NAME)


lib.run(main)
