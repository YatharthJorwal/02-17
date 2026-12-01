# Blender to web pipeline

Verified 2026-12-01 on Blender 5.2 (glTF exporter "Khronos glTF Blender I/O v5.2.41"), three 0.187.0, Windows 11.
Sample asset: `tools/blender/build_street_lamp.py` -> `public/models/street_lamp.glb`.

## How to run

From the project root:

```
"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup --python tools/blender/build_street_lamp.py -- [args]
node tools/inspect_glb.mjs public/models/street_lamp.glb
```

- Exit code: `lib.run(main)` turns any exception into exit 1. Without it Blender exits 0 even when the script throws.
- `--factory-startup` keeps user add-ons and prefs out, so builds are the same on any machine.
- Lib self-check: `... --python tools/blender/lib.py` builds every helper into `tools/blender/out/selftest.glb` (+ `selftest_draco.glb`, two previews) and prints `[lib] selftest OK`.
- A lamp build takes about 4.5 s wall time, Blender start-up included. Previews take 0.07 to 0.8 s per batch.
- Several Blender processes can run at once: two builds of the lamp ran in parallel here and both exited 0. They must write to different output files.
- Script arguments after `--` come back from `lib.argv()`.

## Asset script shape

```python
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib

def main():
    lib.reset()
    root = lib.asset("street_lamp", kind="prop")   # root empty; bevel 0.01 (prop) or 0.03 (building)
    ...
    lib.finish("street_lamp")   # previews, GLB, .blend

lib.run(main)
```

Contract: metres, Z up, origin at the centre of the footprint on the ground, front faces Blender -Y. Rotations are Euler XYZ in degrees. Sizes are full dimensions. Object scale is always 1.

## lib.py API, one example each

Scene and materials:

- `reset()`: empty factory scene, metric, no `.blend1` backups. Call first.
- `asset("street_lamp", kind="prop")`: root empty. Later objects with `parent=None` become its children.
- `argv()`: `["--seed", "3"]` from `... -- --seed 3`.
- `run(main)`: exit 1 on exception.
- `mat("steel")`: the one shared flat Principled material named after a `PALETTE` key (roughness 0.9, metallic 0). Keys in `EMISSIVE` glow at their default strength.
- `emit("amber_window", 3.0)`: the same material made to glow at 3.0. One strength per key per file; asking for a second strength raises.

Meshes (all bevelled at hard edges > 50 degrees, smooth-shaded with weighted normals):

- `box("jbox", (0.28, 0.15, 0.36), (0, -0.16, 1.62), bevel=0.02, mat="tin")`: anchor `"base"` puts `loc` at the bottom-face centre; `anchor="center"` at the middle.
- `cyl("pole_low", 0.085, 2.3, (0, 0, 0.42), mat="steel")`: Z cylinder, 12 sides default; `radius_top=` tapers it.
- `cone("cone", 0.3, 0.6, (1, -3, 0), mat="cloth_red")`: point up.
- `blob("head", (0.36, 0.78, 0.22), (0, -1.62, 5.37), mat="tin", anchor="center")`: scaled UV sphere, fully smooth.
- `extrude("arch", [(-0.5, 0), (0.5, 0), (0.5, 1.2), (0, 1.6), (-0.5, 1.2)], 0.2, (0, -2.2, 0), plane="xz")`: outline seen from the front, extruded along Y. `plane="xy"`: footprint extruded up.
- `tube("arm", [(0, 0, 4.95), (0, -0.4, 5.27), (0, -1.4, 5.37)], 0.04, sides=8, smooth=True, mat="steel")`: wires, pipes, arms.
- `sag((-2, -2, 2.8), (2, -2, 2.8), 0.4)`: points of a hanging cable, fed to `tube`.
- `plane("decal", (1, 1), (0, -4, 0.01), mat="asphalt", facing="up")`: quad with 0..1 UVs.
- `sign("sticker", (0.1, 0.1), (-0.03, -0.2565, 1.84), mat="auto_yellow")`: `sign_<id>` plane the engine paints a texture onto.
- `join([a, b], "body")`: merge static meshes into one node, keeping material slots.

Tags (custom properties become glTF extras):

- `tag(obj, note="danger sticker")`: any props.
- `cut_tag(wall, 0, "s")`: dollhouse cut-away, `floor` int + `cut` in n/s/e/w/roof/ceil/none.
- `empty("spawn_cat", (0, -5, 0), rot=(0, 0, 180))`: also `cam_<id>` and groups.
- `point("street_lamp", (0, -0.7, 1.0), "inspect", "Street light", 1.6)`: `pt_<id>` with kind, label, radius.
- `light("street_lamp", (0, -1.66, 5.1), "amber_window", radius=7.0, intensity=1.0, flicker=1)`: `light_<id>` marker; colour stored as `#rrggbb`. The engine makes the light; no Blender light is exported.
- `collider_box("pole", (0.2, 0.2, 5.0), (0, 0, 0.42))`: `col_pole`, `shape="box"`, no material, hidden in previews.
- `collider(cyl("drum_hull", 0.3, 0.8, sides=8, bevel=0, mat=None), "hull")`: any mesh as `col_`, shape box/hull/trimesh.
- `zone("room", (3.6, 3.6, 2.8), floor=0, room="kitchen")`: `zone_<name>` volume.
- `dyn(join([...], "pot"), mass=2.5)`: `dyn_pot`, origin moved to the centre of mass.
- `origin_to_center(obj)`: used by `dyn`.
- `set_parent([drum, pot], grp)`: re-parent keeping world transforms.

Output:

- `check()`: raises on names outside `A-Z a-z 0-9 _ -`, scale != 1, materials not in `PALETTE`, and missing tag props. `export_glb` calls it.
- `export_glb("public/models/x.glb", objects=None, draco=False)`.
- `save_blend("tools/blender/out/x.blend")`.
- `render_preview("tools/blender/out/previews/x_head", views=("iso", "side"), focus=((0, -0.85, 5.0), 1.0))`: views iso/front/back/side/top; `focus` frames a close-up.
- `finish("x")`: previews -> `tools/blender/out/previews/x_*.png`, GLB -> `public/models/x.glb`, `.blend` -> `tools/blender/out/x.blend`.

## Verified export settings

```python
bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=objects is not None,
    export_yup=True, export_extras=True, export_apply=True,
    export_materials="EXPORT", export_texcoords=True, export_normals=True, export_tangents=False,
    export_vertex_color="NONE", export_cameras=False, export_lights=False,
    export_animations=False, export_skins=False, export_morph=False,
    export_draco_mesh_compression_enable=draco)
```

## Axis mapping

Blender (x, y, z) becomes glTF (x, z, -y). Blender Z up is glTF +Y. The asset front, Blender -Y, is glTF and three.js **+Z**. Measured: the lamp lens at Blender y = -1.66 is at glTF z = +1.66; the selftest `axis_front` empty at Blender (0, -1, 0) is at glTF (0, 0, 1). The lamp's bounding box spans glTF y 0 to 5.49 m, so the origin sits on the ground.

## What survives export

- Node names: exactly the Blender object names. The mesh name is the same (lib sets `data.name = obj.name`).
- Custom properties: as `extras` on both empties (`pt_`, `light_`) and meshes (`col_` shape, `cut`/`floor`, `dyn_` mass, `sign_` note). Ints stay ints; bools are stored as 0/1 by `tag`.
- In three (`GLTFLoader.parse`): extras land in `object.userData`, which also gets `userData.name`.
- Material names: exactly the PALETTE keys. Base colour arrives as linear RGB (for example steel `#8a93a0` -> (0.254, 0.292, 0.352)), so three shows the palette hex.
- Emission: emissive colour = base colour, factor (1, 0.451, 0.107) for amber_window; the strength goes out as `KHR_materials_emissive_strength` and three reads it as `material.emissiveIntensity` (3 for the lamp lens).
- Not exported: cameras, Blender lights, animation, vertex colours, tangents.

## Names after join

`join(objs, "body")` gives one node `body` with one mesh `body`, one glTF primitive per material (the lamp body: 8 to 9 primitives, about 5,300 triangles). three's GLTFLoader turns a multi-primitive mesh into a `Group "body"` with child Meshes `body_1` .. `body_N`, one per material, in material-slot order. Find by `getObjectByName("body")` and traverse; do not look up `body_3` by name, its index follows slot order. A single-material mesh stays one `Mesh` with the node name. Joined objects lose their own names and custom properties: tag the joined result (`cut_tag(merged, 0, "s")` works).

## Object scale

Must be 1. `check()` rejects any scaled object, so `export_glb` fails on one (the selftest proves it). Geometry is built at real size; `export_apply=True` only applies modifiers. Keeping scale 1 means three's colliders and `col_` box bounds read straight from the mesh bounds and node transform.

## Preview renders

Workbench (`BLENDER_WORKBENCH`) renders headless with `--background` here, with no GPU setup: `paint.sl` studio light, material colours, cavity on, an inverted-hull ink outline, indigo `#1b1a3a` background, orthographic camera framed on all renderable meshes. Timings on the lamp: 4 views 0.25 s, 2 close-ups 0.81 s (first render warms up), 1 close-up 0.07 s. Previews show flat palette colours, not the night look; the web engine does the grading. Eevee and Cycles were not needed and not timed.

## Draco

Works in the exporter: selftest 51,844 B -> 25,808 B with `draco=True` (extension `KHR_draco_mesh_compression`). Off by default: the GLB then needs three's `DRACOLoader` plus decoder files at runtime, and our files are small (lamp 106 to 132 KB).

## Pitfalls

- Object names: only `A-Z a-z 0-9 _ -`. three's GLTFLoader strips spaces and `. : / [ ]` from node names, so `Lamp.001` would not be found as written.
- Blender auto-renames duplicates (`band`, `band_2`, ...); lib refuses duplicate tagged names (`col_`, `pt_`, `light_` ...) instead.
- Joining into an empty mesh leaves an empty first material slot; `join` pops it.
- Curve-built meshes (`tube`) still export a `TEXCOORD_0` (inspect shows `uv` on `pipe`, `wire`) even though lib removes the UV layers. Harmless, a few bytes.
- `emit()` is per material, not per object: two lenses that should glow differently need two palette keys.
- Without `lib.run`, a failing script still exits 0 and leaves the previous GLB in place.
- Two agents or processes writing the same output file will overwrite each other; give each build its own name.
- `--factory-startup` is needed for repeatable output; user prefs can change units and add-ons.
