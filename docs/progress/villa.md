# Model: villa (wave 3)

State: DONE

Brief: the section "## villa" in `docs/progress/_wave3.md`. Script: `tools/blender/build_villa.py` (one function per asset; `-- <asset> ...` builds some, no argument builds all).

## Done

- Studied the DKCC source in a scratch Blender scene (scratchpad only; nothing copied): stone-pier box with big glass, white band, deep flat roof, balcony, pool, pergola, olives, agave planter with the DKCC plaque.
- `tools/blender/build_villa.py`: one function per asset, `ASSETS` dict; no argument builds all ten, `-- <names>` builds some. All ten GLBs built, `inspect_glb` clean, `lint_models --radius 28`: no floaters, hangs, gaps or door problems on any; villa keeps 44 tiny z-fights (all under 60 cm2, hidden spots).
- Previews looked at and improved: villa iso/front/back_iso/top, dollhouse `villa_doll_v_living`, `_v_bed`, `_v_study`, line-up with home `villa_lineup_front/iso`; every grounds asset iso/front/side/top.

## Next

- Nothing in this task. For layout: place `villa_gate` on the compound edge with `villa_wall` lengths, `villa_sign` beside the gate or the house front-right, pool behind or beside the house, pergola on a terrace, loungers by the pool, olives, agaves, bollards along the path. `details.js` needs `dkcc` (card, link to dkcc-pvt-ltd.netlify.app), `pool` (thought), and the `sign_dkcc` spec in `signs.js` (plaque text "DKCC").

## Gotchas

- Budget: `lib.BEVEL_SEGMENTS = 1` set at runtime in the script (lib untouched) and blobs at 8x6 segments: needed to get under 22k.
- Glass: the `glass` material is made see-through in the script (Alpha 0.32, BLENDED) so the GLB has alphaMode BLEND; Workbench previews still draw it opaque.
- New palette keys: `stone_a` #5e554d, `stone_b` #7c7166 (split stone), `travertine` #d8cdb6, `oak` #b07a48, `bronze` #7d5c36, `pool_water` #4fc3e3. Split stone grout/dark block = `fur_charcoal`; white band = `fur_white`.
- `villa` nodes: buckets `f0_shell` (floor 0), `f0_cut` (floor 0, hide_in v_living,v_dining: front + east glass and piers), `f0_ceil`, `f1_shell`, `f1_cut` (floor 1, hide_in v_bed,v_study,v_deck), `f1_part` (study|bed partition, hide_in v_study), `f1_ceil`, `roof` (floor 2, cut roof); `front_door` (floor 0, open oak pivot leaf), `stair` (floor 0, 16 floating oak treads), `glow_fire`. Zones `zone_gravity`, `zone_v_living`, `zone_v_dining` (floor 0), `zone_v_study`, `zone_v_bed`, `zone_v_deck` (floor 1). `pt_perch` + `spawn_perch` (sofa, looks at the fire), `pt_perch_bed` + `spawn_perch_bed` (bed, looks out to the deck). Lights `light_living`, `light_dining`, `light_bedroom`, `light_entrance`. `cam_villa` at (10.5, -13, 6.5). Colliders: walls, piers, slabs, roof, furniture, `col_entrance_ramp` (front steps, y -3.8 z 0.10 to y -5.45 z -0.62), `col_stair_ramp` (x 0.3 z 0.10 up to x -4.7 z 3.10, 31 deg).
- `villa` size: shell 11.0 x 7.3 (x +-5.5, y -3.3..4.0), plinth 11.6 x 8.3 (y -4.0..4.3) skirt to -1.6, roof 12.0 x 8.8 (y -4.4..4.4) top 6.22, entrance steps out to y -5.35. Deck y -3.48..-1.9 on floor 1.
- Grounds nodes (all "body" = joined static mesh):
  - `villa_sign` 2.5 x 1.1 x 1.0 (skirt -0.3): `sign_dkcc` 1.5 x 0.5 at (0, -0.645, 0.5) facing -Y, `glow_plaque` rim behind it, `pt_dkcc` card "DKCC" r 1.8, `light_dkcc` warm r 2.5, `col_planter` (the cat can jump on it).
  - `villa_gate` 4.6 x 0.85 x 3.06 (skirt -0.4): piers centred x +-1.8 (0.8 wide), oak+bronze lintel, `gate_leaf` open (along +Y at x -1.3), `gate_side` fixed leaf x 0.62..1.32; clear opening x -1.4..0.62 (2.0), no collider in it. `glow_lantern` (both lanterns), `light_gate` r 3, `sign_dkcc` 0.9 x 0.3 on the right pier at (1.8, -0.495, 1.23), `pt_dkcc` r 1.8. Colliders `col_pier`, `col_pier_2`, `col_lintel`, `col_gate_side`, `col_gate_leaf`.
  - `villa_wall` 3.0 x 0.4 x 0.9 (+cap), skirt -0.5, one `col_wall`.
  - `villa_pool` 6.0 x 3.2 water, coping to 6.8 x 4.0 (top z 0.02), water surface -0.13, skirt -0.9: `glow_pool` (pool_water, emit 0.7), `light_pool` #8fdcff r 4, `col_water` top -0.16, `col_coping` x4, `pt_pool` thought "Pool" r 1.6.
  - `villa_pergola` deck 4.4 x 3.4 (skirt -0.4), posts 4.0 x 3.0 apart, 2.68 tall, table + six chairs; `col_deck`, `col_post` x4, `col_table`.
  - `villa_lounger` 0.7 x 1.9, back at +Y raised 35 deg: `pt_perch` + `spawn_perch` (faces -Y), `col_lounger`, `col_lounger_back`.
  - `villa_olive` 2.8 wide, 3.44 tall incl. ring (skirt -0.3): `col_trunk`, `col_ring`.
  - `villa_agave` 1.4 x 0.9 x 0.45 planter, two agaves: `col_planter`.
  - `villa_bollard` 0.16 square, 0.7 tall: `glow_bollard`, `light_bollard` r 2.5, `pt_lamp` kind "lamp" label "Light" r 1.0, `col_bollard`.
- Role keys for repainting: none needed (the villa is one of a kind). Stone tones: `stone_a`, `stone_b`, `fur_charcoal`.
- `villa` numbers: 21,538 tris incl. colliders and zones, 818 KB. `light_*` 4, `glow_fire` the only glow node. Entrance pivot door is open; the doorway x -1.9..-0.3 has no collider.

## Checked

Independent check (no fixes needed):
- `inspect_glb` on all ten GLBs: every node, extra and sign id in the brief and the Names section is present (villa: rooms, zones, cut/hide_in buckets, both perches + spawns, 4 lights, glow_fire, cam_villa, col_entrance_ramp, col_stair_ramp 31 deg; grounds assets as listed under Gotchas).
- `lint_models --radius 28`: no floaters, hangs, gaps or door problems; only 44 small z-fights in the villa (largest 52 cm2, hidden spots, left as is).
- Looked at villa iso/front, living and bed dollhouse, line-up with home, gate iso, lounger side: all read well, scale fits home.
- Still open: glass BLEND alpha and perch spawn facing not seen in the engine; layout/details/signs needs listed in the report.

## Walk test

State: DONE. `npx vitest run tests/villa.test.js`: 6 green. inspect clean, `lint_models villa`: no flags, 0 z-fights, 21,690 tris.

Coordinates: Blender (x right, y back, z up); three.js z = -y.

Done:
- `tests/villa.test.js`: villa.glb's col_ boxes on a planet of R 28, the real walker steered leg by leg in straight lines (no teleports): ground 3 m in front -> entrance ramp -> v_living -> v_dining -> stair foot -> up the stair -> landing -> study middle (zone centre) -> doorway -> v_bed -> slider -> v_deck -> along the deck -> study slider -> landing -> down -> out the front. Rooms checked with the zone_ boxes. Plus: pushing off the stair's open side keeps the cat on the stair; running at rails/glass/walls/stairwell from deck, study and bedroom never drops below F1.
- Why the lead got stuck: (1) the lead's "0.23 m lip" read the ramp box's bottom face; the top face did reach 3.10, but the landing was only 0.6 m wide against the west wall and the stair's open side had no rail, so the cat walked off it. (2) study -> bedroom stopped at the study lounge chair (col_lounge, x -1.65..-0.75, y 0.15..1.05), right on the line from the study middle to the door. (3) "stopped at z 1.14" = the study pot (col_study_pot, y -1.79..-1.31). The glass sliders (1.2 m) and the partition doorway (1.0 m) were always open.
- Fixes in build_villa.py: `ST_BOT, ST_TOP = 0.3, -4.1` (stair now 4.4 run, 34.3 deg); `col_stair_ramp` ends exactly at (ST_TOP, F1) (new `pad` arg to `ramp()`, 0 here) and its foot runs on under the floor; landing x -5.3..-4.1 (1.2 m) is slab `col_slab1_2`; slab, slab1_back, f0_ceil, void_rail all follow ST_TOP/ST_BOT; oak floor at F1 now cut round the stairwell (it used to cover it); new `col_stair_rail` + glass pane, bronze handrail and 4 posts on the stair's open side (y 2.87), all in the `stair` node; the 3 hanging rods are gone. Study lounge chair moved to the shelves corner (-4.0, -1.3) facing the deck, study pot to (0.05, 2.5) by the stairwell rail, bedroom armchair to (4.45, -1.0). void_rail_2 ends at y 3.78 (was z-fighting the back wall plaster).
- New previews `villa_doll_stair_top/iso` (floor 1 with the study cut-away): the treads arrive on the landing by the west wall.

Next: nothing. Footprint, outer colliders, zones, perches, lights, node names unchanged; col_stair_rail is new.

Gotchas:
- The walker jumps 1.15 m and the rails are 1.0 m: the cat can still JUMP off the deck or over the stairwell rail. The test only checks walking and running. If that matters, raise the rail colliders (not the glass) to ~1.4.
- Doorways: study|bed y -0.9..0.1 at x 0.5..0.7 (1.0 m); sliders x -3.0..-1.8 (study) and 2.2..3.4 (bed) in the y -2.1..-1.9 glass (1.2 m). They look the same as glass panes; a player may still aim at glass.