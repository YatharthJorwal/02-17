# How to build a model (shared by every model task)

Read this once, then your own `docs/progress/<task>.md`.

## Read first

1. `docs/CONTRACT.md` sections 1 to 3, and your asset's part of section 4. The contract is exact: coordinates, node names and extras there are what the engine will look for.
2. `docs/BRIEF.md` for the look and the mood.
3. `docs/research/blender-pipeline.md` for `lib.py` and how to run a build.
4. `tools/blender/build_street_lamp.py` and its preview `tools/blender/out/previews/street_lamp_iso.png`. That lamp is the quality bar: soft clay, chunky, a few loving details, readable colours.
5. The reference images your task names, in `docs/refs/`.

## Steps

1. Write `tools/blender/build_<name>.py` in the shape shown in the pipeline doc, ending in `lib.finish("<name>")` inside `lib.run(main)`.
2. Build it headless. Fix until it exits 0.
3. Open the preview PNGs with the Read tool and look. Add close-up previews with `render_preview(..., focus=...)` where detail matters. Improve and rebuild. Stop after **six look-and-improve rounds at most**; usage is tight.
4. Run `node tools/inspect_glb.mjs public/models/<name>.glb` and tick off every node and extra your task's acceptance list names.
5. After each milestone (script runs, first good preview, acceptance passes), rewrite Done, Next and Gotchas in your progress file. Set its State line to DONE at the end.

## Rules

- `tools/blender/lib.py` is shared: do not edit it. If a helper is missing, write a small local function in your script. If lib has a bug, work around it and note it under Gotchas.
- Colours: use `PALETTE` keys. If you truly need another colour, add it at the top of your script with `lib.PALETTE.update({"bed_sheet": "#hex"})`, six at most, and list them in your progress file.
- Emissive strength is per palette key per file (see Pitfalls in the pipeline doc).
- Join static pieces that share the same `floor`, `cut` and `hide_in` so the file has few nodes, and tag the joined result. Keep separate anything the contract names, anything `dyn_`, and anything the engine must move.
- Clay, not CAD: chunky proportions, rounded edges, nothing razor thin (0.02 m minimum thickness), slightly exaggerated sizes on small props so they read from a dollhouse camera 9 m away.
- Write only your own script, your `.glb`, your outputs under `tools/blender/out/`, and your progress file.

## Learned from the first batch

- Point `kind` is one of `card`, `thought`, `look`, `lift`. A point that opens a link is a `card`.
- A mesh that is not a camera mark must not be named `cam_...` (nor `pt_`, `light_`, `col_` and so on): `lib` treats those names as marks.
- A `dyn_` prop may have `col_` box children; the engine then uses them as its collider (good for a chair: seat and back). Without them, the prop's own bounds are its collider.
- To pose a part at an angle, model it upright under a temporary pivot empty, rotate the pivot, join, delete the pivot.
- The engine draws hard-edged pools of light around `light_` marks and has no shadows. Give a light a radius that suits what it is: 2 to 3 m for a bulb, 5 to 6 m for a street lamp. Two lights per asset at most.
- The engine is running: the first three models load and the cat walks through them. Your model will be seen from about 4 m behind a cat that is 0.3 m tall, at night. Shapes must read at that size; fine surface detail will not.

## Final message

At most 200 words: files written, triangle count and file size, which acceptance items pass, anything the engine builder must know, anything not done.
