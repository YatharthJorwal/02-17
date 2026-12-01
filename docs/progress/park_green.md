# park_green

## Brief
`docs/progress/_wave2.md` section `## park_green`: `tools/blender/build_park_green.py` -> fountain, park_gate, fence, chhatri, tree_a, tree_b, bush, flowerbed (.glb). Front = Blender -Y, long side along X. tree_a, tree_b, bush, fence: ONE mesh node, at most 3 materials (+ trunk collider).

## State
DONE

## Done
- Garden preview `tools/blender/out/previews/garden_iso.png` looked at.
- Script written; all eight build and pass lib.check(); previews looked at and improved (fountain 4 rounds, gate 2, chhatri 2, trees/bush 2, flowerbed 2).

## Next
- Nothing. Possible polish: fence-to-gate spacing is the layout's job (gate 3.2 wide, fence 3.0).

## Gotchas
- New palette keys (in the script): `water` #4f9fe0 (emits 0.6), `flower_red` #e5512e, `paint_trim` #2e5e4a (role key: park ironwork on gate and fence).
- Run one asset: `blender -b --factory-startup -P tools/blender/build_park_green.py -- fountain`; `-- garden` only re-renders the layout from the saved .blends.
- Bevelled boxes cost ~130 tris each; small parts use bevel=0 to stay in budget.
- `fountain` 4.16 x 4.16 x 3.0 (+0.6 skirt). Visible 4,344 tris. Nodes: `body`, `glow_water` (basin + bowl water surfaces), `jet` (origin at its base, z 2.15), `light_fountain` (r 4, #9fd8ff), `col_rim_0..3` (four straight boxes on the coping; a straight box cannot follow the circle, so at the diagonals the cat steps down onto col_water), `col_water` (hull, top z 0.3: a wading floor so the cat stands in the basin, not under the water disc), `col_centre` (hull r 1.0 to z 1.32: pedestal + lower bowl). Three coins on the water.
- `park_gate` 3.2 wide (3.36 with cap overhang) x 3.22 tall. 3,350 visible tris (3,398 with colliders). Opening 1.6 (x -0.8..0.8), no collider in it; both leaves swung inward (+Y) out of the opening. Nodes: `body`, `glow_gate` (two globe lamps on the pillars), `light_gate` (r 3), `sign_park` 2.2 x 0.5 (front, y -0.035, centre z 2.88), `col_pillar_l/r`, `col_leaf_l/r`. Ironwork on `paint_trim`.
- `fence` 3.0 x 0.25 x 0.9 (kerb to -0.6), origin mid, plain posts at both ends. 474 tris, one mesh `body`, 3 materials (paint_trim, cream kerb, auto_yellow tips). `col_fence` one box.
- `chhatri` 3.2 across x 3.8 tall (front step to y -1.78). 2,906 visible tris. Nodes: `body`, `glow_bulb` (bare bulb under the dome), `light_chhatri` (r 3, amber), `col_plinth` (hull), `col_pillar_0..3`. Bench ring (5 slabs, gap at the front) has no collider.
- `tree_a` 6.5 tall, 680 tris, `body` + `col_trunk` (leans 10 deg to +X). `tree_b` 5.0 tall, 5.5 wide, 876 tris, `body` + `col_trunk`. 3 materials each.
- `bush` 1.1 x 1.1 x 0.9 (sinks 0.1), 276 tris, `body`, 2 materials, no collider.
- `flowerbed` 2.4 x 1.0, 2,608 tris, `body`, no collider (bricks top out at ~0.05).
