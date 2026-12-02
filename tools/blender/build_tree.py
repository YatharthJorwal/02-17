"""A peepal tree on a round brick platform (2.4 across, 0.45 high): a thick twisted trunk of three strands, a canopy
of clay blobs about 6 m up, a red thread round the trunk, and at the front a tiny shrine niche with a lit diya and
marigolds.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_tree.py
Writes public/models/tree.glb, tools/blender/out/tree.blend and previews. The shrine faces -Y.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402

NAME = "tree"
P = 0.45  # platform top


def main():
    lib.reset()
    root = lib.asset(NAME, kind="prop")

    # platform: brick drum, cream coping, a few brick courses picked out
    lib.cyl("platform", 1.2, P + 0.06, (0, 0, -0.12), sides=24, bevel=0.04, mat="terracotta")
    lib.cyl("coping", 1.24, 0.1, (0, 0, P - 0.07), sides=24, bevel=0.03, mat="cream")
    lib.cyl("course", 1.215, 0.04, (0, 0, 0.14), sides=24, bevel=0.01, mat="wall_ochre")
    lib.cyl("earth", 1.06, 0.035, (0, 0, P), sides=24, bevel=0.02, mat="wood_dark")

    # trunk: three strands twisting round each other, root flares, then branches up into the canopy
    for k in range(3):
        a0 = k * math.tau / 3
        pts = [(0.17 * math.cos(a0 + t * 2.2) + 0.12 * t * t, 0.17 * math.sin(a0 + t * 2.2), P + t * 3.0) for t in
               (0, 0.2, 0.4, 0.6, 0.8, 1.0)]
        lib.tube("strand", pts, 0.22, sides=10, smooth=True, mat="wood_dark")
        lib.blob("root", (0.7, 0.3, 0.26), (0.36 * math.cos(a0 + 0.5), 0.36 * math.sin(a0 + 0.5), P - 0.02),
                 rot=(0, 0, math.degrees(a0 + 0.5)), mat="wood_dark")
    for (x, y, z) in ((1.2, 0.3, 4.4), (-1.1, 0.5, 4.5), (0.2, -1.0, 4.2), (-0.1, 0.9, 4.9), (0.3, 0.1, 5.2)):
        lib.tube("branch", [(0, 0, P + 2.6), (x * 0.4, y * 0.4, P + 3.2), (x, y, z)], 0.1, sides=8, smooth=True,
                 mat="wood_dark")
    # red thread wound round the trunk
    for z in (1.25, 1.33, 1.4):
        ring = [(0.4 * math.cos(t), 0.4 * math.sin(t), z + 0.03 * math.sin(2 * t))
                for t in (i * math.tau / 12 for i in range(13))]
        lib.tube("thread", ring, 0.018, sides=4, smooth=True, mat="cloth_red")

    # canopy: big clay blobs, dark below, light on top
    for size, loc, m in (((3.0, 2.6, 1.8), (0.0, 0.0, 3.5), "leaf_dark"),
                         ((2.2, 2.0, 1.6), (1.3, 0.4, 3.9), "leaf_dark"),
                         ((2.2, 2.2, 1.6), (-1.2, 0.5, 4.0), "leaf_light"),
                         ((2.0, 1.8, 1.5), (0.3, -1.1, 3.8), "leaf_light"),
                         ((2.2, 2.0, 1.6), (-0.2, 1.1, 4.4), "leaf_dark"),
                         ((2.4, 2.2, 1.6), (0.3, 0.0, 4.4), "leaf_light"),
                         ((1.6, 1.5, 1.2), (-0.5, -0.5, 4.8), "leaf_dark")):
        lib.blob("leaves", size, loc, mat=m, segments=14, rings=9)

    # shrine niche at the front edge, facing -Y
    sy = -0.78
    lib.box("niche", (0.42, 0.3, 0.44), (0, sy, P), bevel=0.04, mat="cream")
    lib.box("niche_hole", (0.26, 0.04, 0.26), (0, sy - 0.14, P + 0.06), bevel=0.02, mat="plastic_black")
    lib.blob("niche_dome", (0.34, 0.26, 0.2), (0, sy, P + 0.42), mat="cloth_red")
    lib.blob("niche_finial", (0.06, 0.06, 0.1), (0, sy, P + 0.58), mat="auto_yellow", segments=8, rings=5)
    lib.blob("idol", (0.12, 0.08, 0.16), (0, sy - 0.17, P + 0.07), mat="wall_ochre", segments=10, rings=6)
    # diya on the ledge in front, flame glowing
    lib.cyl("diya", 0.07, 0.045, (0.12, sy - 0.3, P), radius_top=0.09, sides=12, bevel=0.015, mat="terracotta")
    flame = lib.blob("glow_diya", (0.05, 0.05, 0.1), (0.12, sy - 0.3, P + 0.04), mat=lib.emit("amber_window", 4.0),
                     segments=8, rings=6)
    # marigolds scattered on the platform, a short garland on the niche
    for x, y in ((-0.18, sy - 0.28), (-0.08, sy - 0.36), (0.28, sy - 0.22), (-0.3, sy - 0.12), (0.22, sy - 0.4)):
        lib.blob("marigold", (0.08, 0.08, 0.06), (x, y, P + 0.03), mat="wall_ochre", segments=8, rings=5)
    for k in range(7):
        t = k / 6
        lib.blob("garland", (0.06, 0.06, 0.06), (-0.2 + 0.4 * t, sy - 0.16, P + 0.4 - 0.12 * math.sin(t * math.pi)),
                 mat="auto_yellow" if k % 2 else "wall_ochre", anchor="center", segments=8, rings=5)

    static = [o for o in root.children if o.type == "MESH" and o is not flame
              and not o.name.startswith(lib.PREFIXES)]
    lib.join(static, "tree_body")

    lib.light("diya", (0.12, sy - 0.35, P + 0.25), "amber_window", radius=2.2, intensity=0.8, flicker=1)
    lib.collider(lib.cyl("platform", 1.24, P + 0.04, sides=12, bevel=0, mat=None), "hull")
    lib.collider_box("trunk", (0.8, 0.8, 3.2), (0, 0, P))

    lib.render_preview(f"tools/blender/out/previews/{NAME}_shrine", views=("iso",), focus=((0, -0.9, 0.7), 0.6))
    lib.finish(NAME)


lib.run(main)
