"""A dented blue municipal steel drum, about 0.8 tall, two rolling hoops, a lid sitting askew and rubbish poking
out, on a low wide cast foot. One node, dyn_dustbin, 45 kg: the cat cannot shift it.

Run from the project root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
      --python tools/blender/build_dustbin.py
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh  # noqa: E402
import lib  # noqa: E402
from mathutils import Vector  # noqa: E402

NAME = "dustbin"
R, H = 0.27, 0.7
F = 0.07  # height of the cast foot the drum stands on
DENT = (Vector((0.6, -0.8, 0)).normalized(), 0.35, 0.15, 0.1)  # direction, height, size, depth


def drum():
    """Open-topped drum with a dent, built ring by ring so the dent can push the wall in."""
    n, rings = 18, 9
    d, dz, ds, depth = DENT
    bm = bmesh.new()
    loops = []
    for i in range(rings):
        z = H * i / (rings - 1)
        loop = []
        for j in range(n):
            a = j * math.tau / n
            v = Vector((math.cos(a), math.sin(a), 0))
            push = depth * math.exp(-((v - d).length * R / ds) ** 2 - ((z - dz) / ds) ** 2)
            loop.append(bm.verts.new(v * (R - push) + Vector((0, 0, z))))
        loops.append(loop)
    for a, b in zip(loops, loops[1:]):
        for j in range(n):
            bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    bm.faces.new(list(reversed(loops[0])))
    bm.faces.new(loops[-1])  # closed top: the lid and rubbish sit on it
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return lib._mesh("drum", bm, (0, 0, 0), (0, 0, 0), None, 0.015, "tarp_blue", None, {})


def main():
    lib.reset()
    lib.asset(NAME, kind="prop")
    drum_ = drum()
    drum_.location.z = F
    parts = [drum_, lib.box("foot", (0.66, 0.66, F), (0, 0, 0), bevel=0.02, mat="concrete")]
    for z in (0.22, 0.5):
        parts.append(lib.cyl("hoop", R + 0.018, 0.035, (0, 0, F + z), sides=18, bevel=0.012, mat="steel"))
    ring = [(R * math.cos(a), R * math.sin(a), F + H) for a in (i * math.tau / 18 for i in range(19))]
    parts.append(lib.tube("rim", ring, 0.022, sides=6, mat="steel"))
    top = F + H  # the drum's rim: the rubbish and the lid sit on it
    # rubbish: a bag and a crumpled thing poking out under the lid
    parts.append(lib.blob("bag", (0.24, 0.2, 0.1), (-0.06, 0.04, top - 0.03), mat="fur_white"))
    parts.append(lib.blob("bag_knot", (0.06, 0.06, 0.07), (-0.22, -0.12, top), mat="fur_white", segments=8, rings=5))
    parts.append(lib.blob("rag", (0.14, 0.12, 0.08), (0.12, -0.1, top - 0.01), rot=(0, 0, 30), mat="cloth_red",
                          segments=8, rings=5))
    # lid knocked askew, resting on the rubbish
    parts.append(lib.cyl("lid", R + 0.03, 0.035, (0.09, 0.07, top + 0.045), rot=(-6, 11, 0), sides=18, bevel=0.012,
                         mat="steel"))
    parts.append(lib.box("lid_handle", (0.14, 0.035, 0.035), (0.1, 0.08, top + 0.085), rot=(-6, 11, 0), bevel=0.01,
                         mat="plastic_black"))
    lib.dyn(lib.join(parts, "dyn_" + NAME), 45.0)
    lib.finish(NAME)


lib.run(main)
