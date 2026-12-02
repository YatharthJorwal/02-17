# gali

State: DONE

Brief: the section "## gali" in `docs/progress/_wave3.md`.
Owns: `tools/blender/build_gali.py`, `public/models/{dog,clothesline,clothesline_b,gali_patch,gali_patch_b,gali_lamp,charpai,stall_covered,thela_covered}.glb`, this file.

## Done

- Read the wave 3 brief, the model brief, the rules, CONTRACT 1-3 and 8, the pipeline doc, lib.py, build_cat.py (part/hang pattern), build_car_cover.py (draped shell), build_bazaar_stalls.py (frame), build_bazaar_props.py (cart).

- `build_gali.py` started: shared helpers (seg, part, tris, done, grid_shell, rrect) and `dog` built and looked at (standing, face close-up, asleep pose). 1,688 tris.
- clothesline (1,004 tris, lowest hem 1.83) and clothesline_b (524 tris, hem 1.88) built and looked at.
- gali_patch (1,648 tris) and gali_patch_b (1,332 tris) built and looked at.
- gali_lamp (1,446), charpai (1,888), stall_covered (2,444), thela_covered (2,180) built and looked at.
- Lane mock-up `tools/blender/out/previews/gali_lane_{iso,lane,top}.png` (two walls 3 m apart, both patches, clothesline, lamp, charpai, dog asleep, cycle) looked at: reads as a gali.
- inspect_glb on all nine: nodes as named, all under 2,500 tris (dog under 1,800). lint_models at R 28: clean except the items below.

## Next

- Nothing. For the engine: see Gotchas for every node, size and colour key.

## Gotchas

- dog: root node `dog_root` (file dog.glb), tree exactly as the brief: body (pivot 0,0.02,0.41 Blender) > head (neck 0,-0.21,0.47) > snout, eye_l/r, ear_l/r; body > tail (0,0.25,0.47), leg_fl/fr (top 0.4), leg_bl/br (top 0.42). About 0.75 long (nose y -0.5 to tail 0.33), 0.5 at the shoulder, head top 0.77 (ears). Colours d_coat #c98d52, d_patch #f0e2c6 (chest, chin, paws, tail tip), d_dark #1c1614 (nose, eyes); inner ears wall_pink. Asleep preview: body down 0.3, front legs x -88, back legs x -95, head x 55 z 40, tail x -95 z -125, eyes scale z 0.15.
- clothesline: poles at x = -1.6 and +1.6 (bamboo, z -0.3..2.7, in a concrete-filled tin), line tied at 2.55 sagging 0.1. Nodes `line` (static), `clothes` (all six garments, origin on the line at its middle (0, 0, 2.45)), `col_pole_l`, `col_pole_r`. Garments: towel cloth_4, kurta cloth_1, half saree cloth_2 (border cloth_1), school shirt cloth_3, vest fur_white, gamchha cloth_1 + cloth_2 checks.
- clothesline_b: wall hook at x = -1.1 (the wall face is the plane x = -1.1; the hook plate sits just inside it), pole at x = +1.1. `line`, `clothes` (shirt cloth_3, towel cloth_4, salwar cloth_2; origin (0, 0, 2.47)), `col_pole_r`.
- gali_patch / gali_patch_b: 2.6 (x) x 3.0 (y, along the lane), skirt to z -0.3. Open drain along +X (x 0.95..1.3, water at -0.06) with a slab across at y +0.35 (patch) / -0.35 (patch_b). patch: raised iron cover at (-0.35, 0.75). patch_b: concrete hump across at y -0.55, puddle at (-0.45, 0.75). Colliders (tops): col_pave_a 0.05, col_pave_b 0.045, col_slab 0.07, col_drain -0.04, col_cover 0.08 / col_hump 0.08. Single static node `paving`.
- Extra palette keys: jute, bulb_warm, brick, rust, puddle, flag_stone (six). Role keys: d_coat, d_patch, d_dark, cloth_1..4, paint_cloth.
- gali_lamp: pole leans 5 deg to -Y and 3 deg to -X (pivot at the origin), z -0.6..3.0, in an upright concrete collar. Nodes `lamp` (static), `glow_bulb` (bulb_warm at 3.0), `light_bulb` (#ffd9a0, radius 3.5, flicker 1, at the bulb about (0.13, -0.85, 2.53)), `pt_lamp` (kind lamp, label Light, radius 1.4, at (0, -0.22, 0.8)), `col_pole` (tilted box).
- charpai: 1.9 (x) x 0.9 x 0.45, pillow at +X, rolled quilt at -X. Nodes `charpai_body`, `col_bed` (whole cot, top 0.45), `pt_perch` (perch, Sit, 1.2, at (0.15, -0.6, 0.5)), `spawn_perch` (0.15, -0.12, 0.42, facing -Y), `spawn_sleep` (0, 0, 0.42, rot z 90: its forward, three +Z, runs from the feet to the pillow at +X). Colours: legs wood_dark lacquered cloth_red + auto_yellow, weave jute + cream, pillow cloth_3, quilt cloth_2 + cloth_1.
- stall_covered: 2.8 (x) x 2.2 x 1.85; tall part x -1.4..0.7, a lower heap of sacks at +X (x 0.7..1.4, top 1.0) so the cat can climb: `col_step` (top 1.0) then `col_body` (top 1.8). Tarp `paint_cloth`, jute ropes, a tyre and a brick on top, a crate poking out at the front. Bamboo poles to z -0.5. One static node `stall`. No light.
- thela_covered: 2.0 (x -1.0 handle bar .. 1.02) x 1.1 x 1.25; bed 1.6 x 1.0 at 0.72, tarp `paint_cloth` over the load. Nodes `thela`, `col_load` (top 1.2), `col_handles`. Legs to z -0.3.
- Lint leftovers, by design: gali_lamp `glow_bulb` "hanging" (it hangs from the arm); thela_covered wheel rims show "gaps" (round tyres, the lowest point touches) and the scale hanging from the handle; stall_covered one "gap" of 0.12 m where the tarp hem rises from the grounded low end to the open front (the legs show under it on purpose).
- Run: `blender --background --factory-startup --python tools/blender/build_gali.py -- [asset ...] [lane]`; no args builds all nine and the mock-up. `lane` needs the .blend files of the nine plus `cycle.blend`.

## Checked

Independent check: ran inspect_glb on all nine GLBs and looked at the lane, dog, stall, thela and patch_b previews. Node names, parents, extras, colour keys and the 3.2 / 2.2 m spacing all match the brief; every asset is under 2,500 tris (dog under 1,800, colliders included stall 2,468). Lowest hems 1.83 / 1.88 m; bulb extras correct; ground drop at asset edges is under 0.05 m. Nothing fixed, nothing open besides the lint leftovers listed in Gotchas. Note for people: spawn_sleep faces +X.
