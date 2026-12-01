# bazaar_props

## Brief
See `docs/progress/_wave2.md` section `## bazaar_props`. Script `tools/blender/build_bazaar_props.py` (`-- <asset>...` builds some; `street` renders the road preview; no argument builds all). Front is Blender -Y; string and gate span the street along X.

## State
DONE (2026-12-01).

## Done
- All 8 GLBs written in `public/models/`, `.blend` + previews in `tools/blender/out/`, each looked at.
- Street preview `tools/blender/out/previews/bazaar_street_{iso,front}.png`: gate and string over a 4 m grey road with the small props on the verges. Looked at.

## Next
- Nothing. Engine side: place them in `layout.js`, give `sign_mandi`, `sign_arrow`, `sign_barricade` specs in `signs.js` (not my files).

## Gotchas
Sizes are Blender x (width) × y (depth) × z (height). Tri counts include colliders.

| asset | tris | size m | nodes |
|---|---|---|---|
| thela_a | 2,856 | 2.63 × 1.36 × 1.45 (bed 2.0 × 1.1 at 0.78) | `thela_a_body`, `col_bed` (to z 0.88), `col_handles` |
| thela_b | 2,864 | 2.63 × 1.36 × 1.12 | `thela_b_body`, `glow_coals`, `light_coals` (#ff8a3a, r 2, flicker 1), `col_bed`, `col_handles` |
| sacks | 2,100 | 1.59 × 0.88 × 0.88 | `sacks_body`, `col_step_low` (1.55×1.0×0.45), `col_step_high` (0.8×0.52×0.8) |
| light_string | 3,752 | 7.64 (poles 6.0 apart, guy ropes outside) × 0.37 × 3.9 | root `bulb_string`, `string_body`, `glow_bulbs`, `light_string` (#ffc68a, r 4.5, at 0,0,3), `col_pole_l/r` |
| basket | 1,344 | 0.48 × 0.47 × 0.36 | `dyn_basket` mass 1.2, shape hull |
| mandi_gate | 3,834 | 6.25 × 0.74 × 4.45 (towers ±2.75, poles to −1.0) | `gate_body`, `sign_mandi` 4.0×0.7 at z 3.25 facing −Y, `col_tower_l/r` |
| arrow_sign | 574 | 0.93 × 0.42 × 1.04 | `dyn_arrow_sign` mass 2.5, origin z 0.22; children `col_arrow_foot/post/board`, `sign_arrow` 0.62×0.22 facing −Y |
| barricade | 1,506 | 1.5 × 0.57 × 1.03 | `dyn_barricade` mass 6, origin z 0.35; children `col_barr_foot_l/r`, `col_barr_frame`, `sign_barricade` 1.1×0.3 facing −Y |

- Palette added (6): jute, onion, lemon, cane, marigold, bulb_green. Role keys: `paint_body` = cart side boards (thelas), `paint_cloth` = gate tower cloth. Gate banner `cloth_red`, bands `auto_yellow`.
- light_string's root empty is `bulb_string`: a root called `light_string` would be read by the engine as a light (prefix `light`) and clash with the `light_string` node.
- dyn origins lowered on purpose (`lower_origin`): arrow_sign to 0.22 (cement-filled tin foot), barricade to 0.35 (cast feet). The volume centroid would be 0.32 / 0.53 m.
- Carts: wheels sink to z −0.065; two prop legs at the handle end go to −0.5. Light_string poles to −0.5, gate poles to −1.0.
- Tri costs: bevelled box 108, unbevelled 12; cyl8 bevelled 92 / plain 28; blob 8×5 64; ring tube 14 pts sides 4 116. Carts hit 3,000 fast: only visible boards are bevelled.
