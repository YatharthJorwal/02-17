"""A red India Post pillar box: black base, red drum, a collar, a domed cap, the letter slot under a little hood,
a white collection-times plate and a door on the front. About 1.2 tall, 0.45 across. Front faces -Y.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_postbox.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402

NAME = "postbox"


def main():
    lib.reset()
    root = lib.asset(NAME, kind="prop")
    lib.cyl("base", 0.25, 0.12, sides=16, bevel=0.03, mat="plastic_black")
    lib.cyl("drum", 0.215, 0.8, (0, 0, 0.12), sides=16, bevel=0.02, mat="cloth_red")
    lib.cyl("band", 0.225, 0.05, (0, 0, 0.3), sides=16, bevel=0.015, mat="cloth_red")
    lib.cyl("collar", 0.245, 0.07, (0, 0, 0.92), sides=16, bevel=0.025, mat="cloth_red")
    lib.blob("cap", (0.48, 0.48, 0.3), (0, 0, 0.92), mat="cloth_red", segments=16, rings=8)
    lib.blob("knob", (0.08, 0.08, 0.08), (0, 0, 1.13), mat="cloth_red", segments=8, rings=6)
    # slot under a hood, just below the collar
    lib.box("slot_hood", (0.22, 0.08, 0.04), (0, -0.225, 0.86), bevel=0.012, mat="cloth_red")
    lib.box("slot", (0.18, 0.04, 0.03), (0, -0.205, 0.825), bevel=0.008, mat="plastic_black")
    # collection-times plate and the door below it
    lib.box("plate", (0.2, 0.03, 0.14), (0, -0.215, 0.62), bevel=0.01, mat="fur_white")
    for z in (0.72, 0.69, 0.66):
        lib.box("plate_line", (0.13, 0.01, 0.012), (0, -0.232, z), bevel=0.003, mat="plastic_black")
    lib.box("door", (0.24, 0.03, 0.22), (0, -0.205, 0.36), bevel=0.012, mat="cloth_red")
    lib.blob("keyhole", (0.03, 0.02, 0.04), (0.08, -0.222, 0.47), mat="auto_yellow", segments=8, rings=5)
    lib.join([o for o in root.children if o.type == "MESH"], "postbox_body")

    lib.point("email", (0, -0.45, 0.8), "card", "A post box", 1.4)
    lib.collider_box("postbox", (0.5, 0.5, 1.2))
    lib.finish(NAME)


lib.run(main)
