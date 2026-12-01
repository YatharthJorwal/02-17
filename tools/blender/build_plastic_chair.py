"""The red monobloc plastic chair of every tapri: seat at 0.42, about 0.8 tall, splayed legs, a curved slatted back,
armrests. One knockable node, dyn_plastic_chair, with col_ children for the seat and the back. Back toward +Y.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_plastic_chair.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402

NAME = "plastic_chair"
SEAT = 0.42
M = "cloth_red"


def back_y(x, z):
    """The back curves forward at its edges and leans back as it rises."""
    return 0.2 - 0.05 * (x / 0.22) ** 2 + (z - SEAT) * 0.2


def arc(z, n=7, w=0.22):
    return [(-w + 2 * w * i / (n - 1), back_y(-w + 2 * w * i / (n - 1), z), z) for i in range(n)]


def main():
    lib.reset()
    lib.asset(NAME, kind="prop")
    parts = [lib.box("seat", (0.46, 0.44, 0.04), (0, -0.01, SEAT - 0.04), bevel=0.018, mat=M),
             lib.box("seat_rim", (0.48, 0.46, 0.03), (0, -0.01, SEAT - 0.065), bevel=0.012, mat=M)]
    # splayed legs
    for sx in (-1, 1):
        for sy in (-1, 1):
            parts.append(lib.tube("leg", [(sx * 0.2, sy * 0.19 - 0.01, SEAT - 0.05), (sx * 0.25, sy * 0.25, 0.015)],
                                  0.03, sides=6, mat=M))
            parts.append(lib.blob("foot", (0.07, 0.07, 0.03), (sx * 0.25, sy * 0.25, 0), mat=M, segments=8, rings=4))
    # back: two posts, three curved slats, a thick top rail
    for sx in (-1, 1):
        parts.append(lib.tube("back_post", [(sx * 0.22, back_y(0.22, SEAT), SEAT - 0.03),
                                            (sx * 0.22, back_y(0.22, 0.79), 0.79)], 0.028, sides=6, mat=M))
    for z in (0.5, 0.59, 0.68):
        parts.append(lib.tube("back_slat", arc(z), 0.022, sides=6, smooth=True, mat=M))
    parts.append(lib.tube("top_rail", arc(0.77), 0.035, sides=8, smooth=True, mat=M))
    # armrests from the back posts round to the front legs
    for sx in (-1, 1):
        x = sx * 0.235
        parts.append(lib.tube("arm", [(x, back_y(0.22, 0.6), 0.6), (x, 0.0, 0.6), (x, -0.17, 0.585),
                                      (x * 0.9, -0.2, SEAT - 0.03)], 0.026, sides=6, smooth=True, mat=M))
    chair = lib.dyn(lib.join(parts, "dyn_" + NAME), 1.5)
    seat = lib.collider_box("chair_seat", (0.48, 0.46, 0.07), (0, -0.01, SEAT - 0.07))
    back = lib.collider_box("chair_back", (0.48, 0.08, 0.38), (0, back_y(0, 0.6) - 0.02, SEAT))
    lib.set_parent([seat, back], chair)
    lib.finish(NAME)


lib.run(main)
