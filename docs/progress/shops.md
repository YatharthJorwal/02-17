# shops (wave 3)

State: DONE

Brief: the section "## shops" in `docs/progress/_wave3.md`. Owns `tools/blender/build_room.py`, `build_fillers2.py`, `build_tapri.py`, their GLBs, this file.

"Before" copies of the three GLBs, their inspect output and .blend files are in the session scratchpad (not in the repo); `git show HEAD:public/models/<name>.glb` gives the same files.

## Done

- **Tapri** (`build_tapri.py`, `tapri.glb` rebuilt, exit 0, 21,978 tris, 26 nodes): no coplanar same-facing overlapping faces left (checked with a scratch Blender script over the saved .blend: 27 pairs before, 0 after); `col_matka`, `col_step` added; nothing else renamed or removed. Previews looked at (iso, step close-up, matka, counter): one round.

- **Room** (`build_room.py`, `room.glb` rebuilt, 54 nodes, 31,992 tris): `dyn_chair` extras `{"mass":14,"slide":1}`; glasses remodelled (rim tube r 0.006, superellipse rims, leaning 24 deg toward the camera, slim temples folded behind); charging cable r 0.007 off the phone, over the table's east edge, hanging loop, up to a charger in a socket on the north wall (x 1.70, z F+0.30); `pt_perch_case` (label "Sit on the PC", r 1.2) + `spawn_perch_case` on the case top (z T+0.53, yaw -35: looks across the room toward the bed); `col_pc` already made the top solid. Inspect diff: only those two nodes added, nothing lost. Previews looked at: `room_glasses_iso`, `room_bedside_iso`, `room_cord_iso/side`, `room_pc_iso`.

- **Sweet shop** (`build_fillers2.py -- f`, `filler_f.glb` rebuilt, 18 nodes, 9,904 tris): see Gotchas. Previews looked at (`filler_f_iso/front`, plus scratch close-ups of the counter with the glass removed, the counter top and the stool): two rounds.
- **Lint pass** (`node tools/lint_models.mjs room filler_f tapri`): fixed what the new work caused (glow strips and counter-top things hanging 1.5 cm over the glass, `sign_qr_f` in its stand's plane) and the tapri lip overhang (plinth now 3.08 x 2.48, 1 cm wider than the lip all round). Left, with reasons, under Gotchas.
- Node names compared with `git show HEAD:public/models/<name>.glb` for all three: nothing lost. Added: tapri `col_matka`, `col_step`; filler_f `col_guard_kadhai`, `col_guard_shop`, `sign_menu_f`, `sign_qr_f`, `spawn_sit_f`; room `pt_perch_case`, `spawn_perch_case`.

## Next

- Nothing. For the layout task: `src/content/signs.js` needs `qr_f` and `menu_f` (its own brief); the second sweet shop's copies need their own ids through the layout entry's `signs`.

## Gotchas

### Tapri: what changed

- The buzzing floor: `plinth` (concrete) and `plinth_lip` (pavement) had their tops in the same plane, z = 0.12, over the whole floor. The plinth now stops at 0.10; the lip (0.07 to 0.12) is the floor.
- Other coplanar pairs separated: roof ribs against the sheet's end faces (ribs 1 cm longer), counter panel against stripe (different widths and depths), calendar against its red header, the pan against the chai in it (chai 1 cm over the rim), the biscuit stacks inside the jars (now six-sided and 2 cm forward, so no face is parallel to a jar face), stove prongs, right rail against the posts, back rail against a side plank, posts against planks at the floor, awning valance ends, milk packet bands. `sign_tapri` is 4 mm proud of its board (was 2).
- The water pot was already static (part of `tapri_body`); it had no collider, so the cat walked through it. `col_matka` 0.44 x 0.44, z -0.2 to 0.77 (top at the lid; the cat can jump on it).
- R = 28: bamboo poles to z = -0.3 (were -0.12; the ground is 0.11 lower there), bench legs to -0.25, stool legs to -0.22, pot stand to -0.22, dustbin tin to -0.2.
- New: a stone doorstep slab at the gap by the counter (x 0.84..1.40, y -1.53..-1.23, top 0.05) with `col_step`: at R = 28 the plinth edge there is a 0.17 to 0.18 m riser.
- Not touched: positions of the bench, `auren_glasses`, `pt_auren`, the lights, the glasses `dyn_glass_1..4` (their chai disc is 4 mm thicker).

### Sweet shop (filler_f): what changed

- Counter: wood base 0.165..0.38, two white shelves (tops 0.40 and 0.67) each with five tin trays of sweets (lower: laddoo, pista barfi, jalebi, gulab jamun, kaju katli; upper: rasgulla, red barfi, orange katli, pink barfi, yellow laddoo), clear glass front, sides and top in a new material `counter_glass` (#cfe8f0, alpha 0.22, glTF `alphaMode: BLEND`, so the engine leaves it unmerged and see-through), steel corner posts and top frame (top 0.99, `col_counter` unchanged: the cat can stand on it). `glow_counter` (same name) is now two thin tube-light strips at the back under each shelf (z 0.62, 0.92). Workbench previews draw the glass opaque; the scratch close-up deletes it to show what is behind.
- Counter top: `sign_qr_f` 0.22 x 0.3 on a white acrylic standee at x 0.75, y -2.837, centre z 1.175, faces -Y. `sign_menu_f` 0.3 x 0.42 at x -2.2 on a dark wood easel, leaning back 14 deg, centre (y -2.741, z 1.219), faces -Y and a little up.
- Stool (wood, seat 0.605) at (2.95, -2.95), east of the kadhai at the street edge of the shop floor, clear of the balcony column. `spawn_sit_f` at (2.95, -2.95, 0.605), rot 0 = facing -Y, the street.
- `col_guard_shop` x -3.1..3.5, y -2.47..-2.37, z -1..2.8: a wall right behind the counter top and across the open east end, so the cat cannot get behind the counter (or into the shop). `col_guard_kadhai` x 1.55..2.55, y -3.45..-2.65, z 0.94..2.3 over the stove (its top is out of the cat's reach from the counter: 0.99 + 1.15 < 2.3).
- R = 28: the plinth (own box now, not `bf.plinth`) skirts to -1.2 (corners 4.8 m out drop 0.41). Stove base -0.4 at 3.9 m (drop 0.27). Nothing loose outside the plinth.
- The old counter-top trays are gone; the old opaque glowing box under the counter top is gone.

### Linter leftovers (looked at, not changed)

- room: 18 coplanar pairs, all back faces pressed against home's walls (almirah, bath door, poster boards, window sill) or bottoms of the stacked rug layers on the floor: opposite-facing or never seen. Two "hanging" (a wall-mounted piece and the window dressing), by design.
- filler_f: `paint_wall`/`paint_band` and `paint_band`/`terracotta` pairs near the west shop wall (x -3.1..-3.47), the saree hem bands and awning stripe ends: pre-existing, small or hidden inside the wall; left for the lint-fix wave. The awning "hangs" on its struts by design.
- tapri: two one-cell "gaps" are the slanted matka-stand leg and the dustbin's flare passing through a cell above the ground; their feet reach -0.22 / -0.2. `glow_stove` flame bits share a plane (5 cm2, emissive, both glow): harmless.

## Needs from others

- (none yet)

## Checked

Checker pass: inspected all three GLBs (node names, extras, materials, collider extents), viewed filler_f_front, room_bedside_iso, room_pc_iso. Verified: chair mass 14 + slide 1; pt_perch_case/spawn_perch_case sit on col_pc top (4.37 vs spawn 4.38); filler_f has spawn_sit_f, both col_guard_*, sign_qr_f, sign_menu_f, counter_glass BLEND alpha 0.22; tapri col_matka/col_step present, no node lost. Fixed nothing. Open: not seen glass in the running game; layout needs qr_f/menu_f in signs.js.
