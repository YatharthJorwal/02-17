# Task: blender-pipeline

Prove and document the Blender-to-web asset pipeline. Blender 5.2 runs headless:
`"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup --python tools/blender/build_x.py -- [args]`

## Deliverables

- `tools/blender/lib.py` — written, with a self-test. Read it before anything else; extend it only where the sample needs it.
- `tools/inspect_glb.mjs` — written.
- `tools/blender/build_street_lamp.py` — **to do.** An Indian street light pole: concrete or steel pole, bracket arm, tube-light or sodium lamp head with an emissive lens, a small junction box, a few cable stubs. About 5.5 m tall, clay-rounded. It exports `public/models/street_lamp.glb`, saves `tools/blender/out/street_lamp.blend` and writes previews to `tools/blender/out/previews/`. It carries a `light_lamp` empty and a `col_` box for the pole.
- `docs/research/blender-pipeline.md` — **to do.**

## Checks to actually run

1. Build the lamp headless; confirm exit code and files.
2. `node tools/inspect_glb.mjs public/models/street_lamp.glb`: node names, extras, material names and colours, emissive values, bounding box, and the axis mapping (the asset front faces Blender −Y; confirm what that becomes in glTF).
3. Open the preview PNGs with the Read tool and look. Iterate until it reads as a charming clay street lamp: proportions, bevels, colours. At most three rounds.
4. If `node_modules/three` exists, parse the GLB with three's `GLTFLoader` in a small Node check and print the scene graph.

## The doc must cover

How to run; the `lib.py` API with one example per helper; the verified export settings; what survives export (names, custom properties as extras on empties and meshes, colours, emission strength); how node and mesh names behave after `join`; whether object scale must be applied; the preview render engine that works headless here, with timings; Draco (works or not, off by default); pitfalls; that several Blender processes can run at once.

## Done

- 2026-12-01: `lib.py` with palette, primitives, tagging helpers, `export_glb`, `render_preview`, `finish`, and a self-test that produced `tools/blender/out/selftest.glb`, a Draco variant and two preview PNGs.
- 2026-12-01: `tools/inspect_glb.mjs`.
- 2026-12-01: `build_street_lamp.py` written and built (GLB, .blend, 7 previews exist); iso preview looked at and reads well.
- 2026-12-01: checks 1, 2, 4 run (exit 0, ~4.5 s, inspect_glb + three 0.187 GLTFLoader scene graph OK). `docs/research/blender-pipeline.md` written.

## Next

- DONE (deliverables exist and checks 1, 2, 4 passed; doc written 2026-12-01). Open: the brief names the empty `light_lamp`, the script makes `light_street_lamp` (owner's call). If the parallel agent changes the lamp again, re-run inspect_glb and fix the numbers in the doc's "Names after join" and "Draco" sections.
- (history) TWO agents are on this task at once (seen 01:29: lib.py + build_street_lamp.py rewritten by another while this one checked). Split: the lamp-iterating agent owns lib.py + build_street_lamp.py; the other writes docs/research/blender-pipeline.md. Re-read files before editing.
- Checks 1, 2, 4 passed on the 01:2x build (exit 0, ~4.5 s wall per build, GLTFLoader three 0.187 parses it). Re-run after the last lamp round.
- Write the doc.

## Gotchas

- Front: Blender -Y becomes glTF +Z (lens at Blender y=-1.66 -> glTF z=+1.66). Blender Z up -> glTF +Y.
- join(): node keeps the join name ("body"); three splits a multi-material mesh into a Group "body" with child Meshes "body_1".."body_N", one per material.
- three's GLTFLoader copies extras to userData and adds userData.name; emissive strength arrives as material.emissiveIntensity (KHR_materials_emissive_strength).
- Draco: selftest.glb 51,844 B -> selftest_draco.glb 25,808 B; export works, the web loader needs DRACOLoader + decoder files, so it stays off.
