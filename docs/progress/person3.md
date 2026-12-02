# person3 (wave 3: person parts, perch bench, loose fruit, square-foot sign, heavy dustbin)

State: DONE

Brief: section "## person" in `docs/progress/_wave3.md`.
Owns: `tools/blender/build_person.py`, `build_park_play.py`, `build_bazaar_props.py`, `build_dustbin.py`, `build_crate.py`, their GLBs, this file.

## Done

- `person.glb`: `skirt_sit`, `helmet`, `vest`, `item_broom`, `item_stick`, `item_tasla` added; standing skirt reshaped as a lathe bell that clears the hands and a striding thigh. The second agent pulled the knee blobs and thigh ridges of `skirt_sit` back 0.02 from the drape's front face (they caused spindle artefacts) and lifted the broom's binding off the bristles' top plane. Previews looked at: `person_sit_uncle_{front,side,iso}` (no leg poking through, no gap at the waist), `_sleep_uncle_*`, `_sit_auntie_*`, `_skirt_stand_*`, `_skirt_walk_*`, `_lungi/worker/sweeper/watchman_*`, `_sweep_side`. Compared with HEAD: only the six new nodes, every old node and pivot unchanged. 7,496 triangles.
- `bench.glb`: `pt_perch` (kind perch, label "Sit", radius 1.2) and `spawn_perch` at x -0.5 on the seat (the end away from the kulhad), facing the bench's front. `spawn_sit` unchanged.
- `bin_penguin.glb`: mass 45 (was 9).
- `basket.glb`, `arrow_sign.glb`, `crate.glb`, `dustbin.glb`: see Gotchas. Previews looked at.
- `node tools/lint_models.mjs` at R = 28 on all seven: no floaters, feet on the ground. What remains is by design (see Gotchas).

## Next

- Nothing in this task. For the lint-fix wave: `thela_a`, `thela_b`, `sacks`, `light_string`, `mandi_gate` (same script, `build_bazaar_props.py`) have linter findings this brief did not ask about; left alone.

## Gotchas

- New nodes in `person.glb`: `skirt_sit` (child of `hips`, pivot (0, -0.2, 0.78) Blender; modelled for the engine's `sit` pose: drop -0.42, hips/knees 1.5 rad), `helmet` (head, its own colour `auto_yellow`), `vest` (torso, `p_accent` + white bands), `item_broom`, `item_stick` (both `fore_r`, standing on the ground when the arm hangs), `item_tasla` (head; sits on top of the helmet too).
- `basket.glb`: `dyn_basket` (mass 1.2) is an open lathed bowl; its only collider is its child `col_basket_base` (0.3 x 0.3 x 0.035), so the lemons spill when it tips. `dyn_lemon_1..7` (mass 0.08, `shape: "ball"`, radius 0.05): one in the middle and four round it on the floor, two in pockets above; none overlaps another or the base.
- `crate.glb`: `dyn_crate` (mass 2) has children `col_crate_body` (0.42 square, 0..0.25 high: the straw-packed lower part) and `col_crate_wall_l/r/f/b` (0.03 thick, 0.25..0.42), so the oranges stay in until it tips. `dyn_orange_1..10` (mass 0.2, ball radius 0.0525): 3 x 3 on the paper and one on top.
- `arrow_sign.glb`: the foot is now a square tin, 0.42 square (it matches `col_arrow_foot`, which was already a box). Node list unchanged.
- `dustbin.glb`: `dyn_dustbin` mass 45 (was 4), standing on a 0.66 square, 0.07 tall concrete foot; the drum is 0.07 higher than before.
- Linter leftovers that are by design: in `person`, the broom, stick and phone share a plane at the fist, but a person holds only one of them; `bench` has a 0.12 m "gap" under its leg stretcher bar (the legs reach the ground).

## Needs from others

- None.

## Checked

- Ran inspect_glb on all seven GLBs: every node, parent and extra the brief names is present (six person parts with right parents, bench `pt_perch`/`spawn_perch` at x -0.5, penguin and dustbin mass 45, `dyn_lemon_1..7`, `dyn_orange_1..10` as balls, base and wall colliders). Looked at the sit-uncle, sit-auntie, skirt-walk, basket, crate, dustbin, arrow and bench previews: no poking, no waist gap. Hand-checked that fruit centres do not overlap each other or the colliders. lint_models: no floaters (bench/person findings by design).
- Fixed: nothing needed. Open: fruit untested in the engine.

## Fruit test

- `tests/fruit.test.js` loads the real `basket.glb` / `crate.glb`, runs `parseParts` and `physics.addDynamic` as the game does, and runs the cat at them from 1.2 m for 0.5 s at running speed, then stands it still for 2 s. Needs: basket or crate moved 0.25 m or is tipped over 55 degrees; at least four fruit on the ground outside the host's own box; none through the planet or more than 3 m away. The run is stopped at 0.5 s because a cat that keeps running plows the fruit 3+ m.
- Found: the old basket (low base only) was stepped on or slid with its lemons riding; the crate (closed walls, mass 2) only slides, the oranges stay in.
- `basket.glb`: now four `col_basket_wall_l/r/f/b` (0.26 high, 0.12 long, corners open 0.11 so lemons can leave, the cat's ball cannot enter) and three `col_basket_base`, `_b`, `_c` (0.22 square, 0.035 thick slabs, equal mass share = bottom heavy: with one or two the basket only slides; with four it flips over the fruit). The lemons rest on the floor without touching a wall.
- `crate.glb`: `dyn_crate` IS meant to be knocked (mass 2, dyn_). Its four walls are now 0.15 long (were full length) so the corner oranges can roll out when it is shoved. Nothing else changed.
- Tuning is empirical (physics is chaotic): if a collider or mass changes, rerun the test.
