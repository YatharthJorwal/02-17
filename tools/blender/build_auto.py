"""A parked Delhi auto rickshaw: green body, yellow canvas hood, three wheels, one headlight, a windscreen with a
single wiper, a fare meter by the handlebar, the rear bench seen through the open sides. About 2.6 x 1.3 x 1.7.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_auto.py
Writes public/models/auto.glb, tools/blender/out/auto.blend and tools/blender/out/previews/auto*_*.png.
Front (the single wheel) faces -Y.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402
from build_cars import col, col_preview  # noqa: E402

NAME = "auto"


def side(name, pts, width, mat, x=0.0, bevel=0.05):
    """Side profile (y, z) extruded across X, centred on x."""
    return lib.extrude(name, [(y, z) for y, z in pts], width, (x, 0, 0), plane="xz", rot=(0, 0, 90),
                       bevel=bevel, mat=mat)


def wheel(x, y):
    z = 0.21 - (x * x + y * y) / 56  # on the R = 28 ground, not the flat plane
    lib.cyl("tyre", 0.21, 0.13, (x, y, z), rot=(0, 90, 0), sides=14, bevel=0.04, mat="plastic_black",
            anchor="center")
    lib.cyl("hub", 0.1, 0.15, (x, y, z), rot=(0, 90, 0), sides=10, bevel=0.02, mat="steel", anchor="center")


def cols():
    """The colliders, shared with auto_run (build_wheels.py). The roof starts behind the hood's front lip so a cat on
    the cowl has 0.6 m clear above it to jump up, and ends short of the back so one on the engine deck can too. The
    canvas back wall keeps the cat from walking out through the back."""
    col("bonnet", -1.32, -0.72, 0.99, 0.8)
    col("cab", -0.72, -0.15, 0.75, 1.1)
    col("body", -0.15, 1.2, 0.72, 1.3)
    col("back", 1.2, 1.32, 1.5, 1.3)
    col("deck", 1.32, 1.56, 0.66, 1.3)
    col("roof", -0.7, 1.29, 1.71, 1.36, z0=1.5)


def main():
    lib.reset()
    root = lib.asset(NAME, kind="prop")

    # wheels: one at the front, two at the back
    wheel(0, -1.0)
    for sx in (-1, 1):
        wheel(sx * 0.57, 0.85)
    # front fork and mudguard
    for sx in (-1, 1):
        lib.tube("fork", [(sx * 0.09, -1.0, 0.21), (sx * 0.09, -0.97, 0.5)], 0.025, mat="steel")
    lib.blob("mudguard", (0.2, 0.52, 0.16), (0, -1.0, 0.36), mat="auto_green")

    # front cowl (the bonnet the cat lands on, about 0.95 up), headlight in its face
    side("cowl", [(-1.22, 0.45), (-1.3, 0.62), (-1.29, 0.82), (-1.2, 0.95), (-0.98, 0.99), (-0.74, 0.99),
                  (-0.72, 0.45)], 0.78, "auto_green", bevel=0.07)
    lib.cyl("headlight_rim", 0.11, 0.06, (0, -1.3, 0.74), rot=(90, 0, 0), sides=14, bevel=0.02, mat="steel",
            anchor="center")
    lib.cyl("headlight", 0.08, 0.04, (0, -1.33, 0.74), rot=(90, 0, 0), sides=14, bevel=0.015, mat="cream",
            anchor="center")
    lib.box("cowl_stripe", (0.8, 0.5, 0.05), (0, -1.0, 0.86), bevel=0.02, mat="auto_yellow")
    for sx in (-1, 1):  # indicators
        lib.blob("indicator", (0.07, 0.05, 0.05), (sx * 0.3, -1.27, 0.88), mat="wall_ochre", anchor="center",
                 segments=8, rings=5)

    # floor pan between cowl and tub, driver's seat on a box
    lib.box("floor", (1.1, 1.0, 0.1), (0, -0.25, 0.32), bevel=0.03, mat="plastic_black")
    lib.box("seat_box", (0.5, 0.36, 0.3), (0, -0.3, 0.42), bevel=0.04, mat="auto_green")
    lib.box("driver_seat", (0.58, 0.4, 0.1), (0, -0.3, 0.72), bevel=0.04, mat="plastic_black")

    # windscreen frame, glass and one wiper, leaning back 12 degrees
    lib.box("windscreen", (1.0, 0.03, 0.6), (0, -0.85, 0.97), rot=(-12, 0, 0), bevel=0.01, mat="glass")
    lib.tube("wiper", [(0.12, -0.885, 1.0), (-0.24, -0.83, 1.28)], 0.014, mat="plastic_black")
    lib.blob("wiper_pivot", (0.05, 0.04, 0.05), (0.12, -0.88, 1.0), mat="plastic_black", anchor="center",
             segments=8, rings=5)

    # handlebar on its column, and the fare meter on a stalk to the left
    lib.tube("column", [(0, -0.78, 0.97), (0, -0.66, 1.08)], 0.03, mat="steel")
    lib.tube("handlebar", [(-0.32, -0.64, 1.06), (-0.2, -0.66, 1.1), (0.2, -0.66, 1.1), (0.32, -0.64, 1.06)],
             0.022, sides=8, smooth=True, mat="steel")
    for sx in (-1, 1):
        lib.cyl("grip", 0.03, 0.1, (sx * 0.33, -0.64, 1.06), rot=(0, 90, 0), sides=8, bevel=0.01,
                mat="plastic_black", anchor="center")
    # meter sticks out past the left pillar so it reads from outside
    lib.tube("meter_stalk", [(-0.5, -0.8, 1.1), (-0.6, -0.76, 1.1)], 0.018, mat="steel")
    lib.box("meter", (0.2, 0.12, 0.2), (-0.64, -0.74, 1.02), rot=(0, 0, -25), bevel=0.03, mat="plastic_black")
    lib.box("meter_face", (0.14, 0.02, 0.08), (-0.655, -0.805, 1.1), rot=(0, 0, -25), bevel=0.008,
            mat="cloth_red")
    lib.box("meter_flag", (0.04, 0.04, 0.14), (-0.62, -0.72, 1.22), bevel=0.012, mat="steel")

    # rear tub with an engine deck behind the canvas (the cat's way up from behind), bench seat and backrest
    side("tub", [(-0.15, 0.32), (1.5, 0.32), (1.56, 0.45), (1.56, 0.62), (1.5, 0.66), (0.0, 0.66),
                 (-0.15, 0.5)], 1.3, "auto_green", bevel=0.06)
    lib.box("tub_stripe", (1.33, 1.5, 0.05), (0, 0.75, 0.48), bevel=0.02, mat="auto_yellow")
    lib.box("bench", (1.1, 0.5, 0.12), (0, 0.85, 0.66), bevel=0.05, mat="plastic_black")
    lib.box("backrest", (1.1, 0.12, 0.42), (0, 1.12, 0.78), rot=(-8, 0, 0), bevel=0.05, mat="plastic_black")
    lib.box("tail_plate", (0.4, 0.03, 0.13), (0, 1.575, 0.4), bevel=0.01, mat="auto_yellow")
    for sx in (-1, 1):
        lib.box("taillight", (0.12, 0.04, 0.08), (sx * 0.5, 1.575, 0.52), bevel=0.015, mat="cloth_red")

    # pillars up to the hood
    for x, y, z0, z1 in ((-0.5, -0.84, 0.97, 1.56), (0.5, -0.84, 0.97, 1.56),
                         (-0.62, 0.05, 0.62, 1.56), (0.62, 0.05, 0.62, 1.56),
                         (-0.62, 1.22, 0.62, 1.56), (0.62, 1.22, 0.62, 1.56)):
        lib.tube("pillar", [(x, y, z0), (x, y, z1)], 0.025, mat="steel")
    lib.tube("grab_rail", [(-0.62, 0.05, 1.05), (-0.62, 0.6, 1.08), (-0.62, 1.22, 1.05)], 0.018, mat="steel")
    lib.tube("grab_rail", [(0.62, 0.05, 1.05), (0.62, 0.6, 1.08), (0.62, 1.22, 1.05)], 0.018, mat="steel")

    # yellow canvas hood: a soft roof, the back wall, rolled-up side flaps
    side("hood", [(-0.97, 1.5), (-0.94, 1.6), (-0.78, 1.67), (-0.4, 1.7), (0.9, 1.71), (1.2, 1.67), (1.31, 1.58),
                  (1.31, 1.5), (0.0, 1.47)], 1.36, "auto_yellow", bevel=0.05)
    lib.box("hood_seam", (1.37, 0.05, 0.03), (0, -0.2, 1.685), bevel=0.012, mat="wall_ochre")
    lib.box("hood_seam", (1.37, 0.05, 0.03), (0, 0.55, 1.695), bevel=0.012, mat="wall_ochre")
    lib.box("hood_back", (1.26, 0.06, 0.92), (0, 1.25, 0.64), bevel=0.03, mat="auto_yellow")
    lib.box("rear_window", (0.5, 0.02, 0.18), (0, 1.285, 1.25), bevel=0.01, mat="glass")
    for sx in (-1, 1):
        lib.cyl("flap_roll", 0.05, 1.05, (sx * 0.66, 0.65, 1.47), rot=(90, 0, 0), sides=8, bevel=0.015,
                mat="auto_yellow", anchor="center")
        for y in (0.3, 1.0):
            lib.cyl("flap_tie", 0.056, 0.03, (sx * 0.66, y, 1.47), rot=(90, 0, 0), sides=8, bevel=0.0,
                    mat="plastic_black", anchor="center")

    static = [o for o in root.children if o.type == "MESH" and not o.name.startswith(lib.PREFIXES)]
    lib.join(static, "body")

    cols()

    lib.render_preview(f"tools/blender/out/previews/{NAME}_front", views=("iso",),
                       focus=((0, -0.9, 1.0), 0.6))
    col_preview(f"tools/blender/out/previews/{NAME}_cols", views=("iso", "side"))
    lib.finish(NAME)


if __name__ == "__main__":
    lib.run(main)
