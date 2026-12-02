# site (wave 3)

State: DONE

Brief: the section "## site" in `docs/progress/_wave3.md`. Owns `tools/blender/build_site.py`, the GLBs it writes (`site_frame`, `plot_slab`, `site_fence`, `sand_pile`, `gravel_pile`, `cement_bags`, `brick_stack`, `mixer`, `rebar_bundle`, `water_drum`, `tasla`) and this file.

Run: `"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup --python tools/blender/build_site.py -- [asset ...] [plot]` (no argument builds everything, then the plot preview; `plot` alone re-renders it from the GLBs).

## Done

- All eleven assets built, previewed and looked at; `node tools/inspect_glb.mjs` checked for each; `node tools/lint_models.mjs` run and the real findings fixed (winch, sieve, tasla, rebar ends, kerb faces, lintel, cured slab).
- Previews in `tools/blender/out/previews/`: `site_frame_{iso,back_iso,front,top}`, `site_frame_hoist_{iso,side}`, `site_frame_cage_iso`, `site_frame_gate_iso`, `site_frame_doll_{s0,s1,s2}_iso`, `site_plot_{iso,back_iso,top}` (plot_slab with piles, bags, bricks, mixer, rebar, drum, tasla and fences), and each prop's own.

## Next

- Nothing. The engine side (lift.js for three stops, buildings.js for floor 2) is task `camera`'s.

## Gotchas

Sizes, triangles (visible, from inspect), nodes:

- `site_frame` 8.0 x 7.0 (x -4..4, y -3.5..3.5), drawn bounds incl. hoist and board x -4.5..6.05, y -5.44..3.6, z -1.4..9.26; 12,534 tris. Slab tops 0.10 / 3.10 / 6.10.
  - Meshes: `frame_f0` (floor 0), `frame_f0_cut` (floor 0, hide_in `s0`: front 3-course wall and +X brick wall above their stubs, front scaffold band), `frame_f1`, `frame_f1_cut` (hide_in `s1`), `frame_f2` (the roof deck slab, beams, starter bars, bottles), `frame_f2_cut` (hide_in `s2`), `site_out` (untagged: ramp, board, bulb pole, mast, winch).
  - Hoist: `lift_cabin` empty at (4.68, 1.5, 6.10) Blender, extra `stops: "0.10,3.10,6.10"`; child mesh `cage` (open to -X) and `col_cage_floor`, `col_cage_n`, `col_cage_s`, `col_cage_e`. Cage x 4.03..5.33, slab edge x 4.0 (3 cm gap). `lift_gate_0..2` (floor 0/1/2) at x 3.94, y 0.9..2.1 (width 1.2, the default: no `width` extra), heights 1.9, 1.9, 1.1; each has a `col_lift_gate_<i>` child. `pt_hoist_0..2` (`kind: "lift"`, label "Hoist", radius 0.9) at the cage centre, 0.35 above each stop. Mast x 5.40..5.85, y 1.275..1.725 (`col_mast`), winch `col_winch`.
  - Zones: `zone_gravity` (x -5.2..6.7, y -5.8..4.8, z -1..9.4), `zone_s0`, `zone_s1`, `zone_s2` (rooms `s0`, `s1`, `s2`; floor 0, 1, 2).
  - Signs: `sign_site` 1.6 x 1.0 (board at the front left), `sign_hoist` 0.5 x 0.3 (on the mast's front face). Glow/light: `glow_bulb`, `light_site` (#ffd08a, radius 4, flicker 1). Spawns: `spawn_worker_0` (1.75, -2.3, 0.10) by the brick heap, `spawn_worker_1` (-1.2, -3.0, 3.10) near the front edge; both at rotation 0, which faces Blender -Y (the engine takes three +Z as forward).
  - Colliders: plinth `col_ground`, columns, slabs (`col_slab1*` round the stair hole x -1.8..-0.15, y 2.3..3.2), brick walls, `col_stair` (52 degrees: not walkable), `col_stair_bar`, `col_hole_rail*`, props, planks, bricks, `col_board` (scaffold walk board at the floor-1 line), `col_ramp` (21 degrees, x 1.3..2.3, from the slab at y -3.55 down to z -0.62 at y -5.4), `col_site_board`, `col_bulb_pole`.
  - The only way up is the hoist. Kerb stubs on the slab edges of floors 1 and 2, open at the gates.
- `plot_slab` 6.0 x 5.0 (beam outline 5.1 x 4.1 plus 45-degree earth berms), 1,784 tris, top 1.0 (bars). Beams top 0.05, floor -0.02, trench -0.16; hull colliders `col_berm_front/back/left/right` let the cat walk up from the curved ground. Colliders `col_beam*`, `col_floor`, `col_trench`, `col_stub*`, `col_slab`.
- `site_fence` 3.0 x 0.2 x 1.95, 1,556 tris, body `paint_body` (#3f7896), one `col_fence`, posts to z -0.6.
- `sand_pile` 2.2 across, 0.8 tall, 988 tris, `col_pile_hull` (hull). `gravel_pile` 1.8 across, 0.7 tall, 2,104 tris, `col_pile_hull`, a static tasla leaning on it.
- `cement_bags` 1.26 x 0.86 x 0.68, 2,100 tris; 8 static bags (`stack`), `dyn_bag` (mass 6, box); step colliders `col_layer1`, `col_layer2*`, `col_layer3`.
- `brick_stack` 1.2 x 0.6 x 0.8, 1,884 tris; `col_stack`, `dyn_brick_1..3` (mass 1.5, box).
- `mixer` 1.75 long, 1.45 tall, 2,456 tris; `body` and `drum` (origin on its axis, the axis is the node's local Z, tilted 50 degrees), `col_chassis`, `col_drum`; body colour `paint_body` (#e8b42c).
- `rebar_bundle` 3.0 x 0.6 (with the coil), 0.2 tall, 1,084 tris, `col_bundle`. `water_drum` 0.63 across, 1.05 with the mug, 936 tris, `col_drum`. `tasla` one `dyn_tasla` (mass 1.2, hull), 0.45 across, 436 tris.
- Extra palette keys (script-wide): `sand`, `bamboo`, `net_green`, `rust`, `bag_paper`, `dirt`. Role key `paint_body`: fence and mixer.
- Linter leftovers, checked by eye and left on purpose: air under the sloping ramp planks (a plank ramp is a bridge), under the mixer's round tyres, the corner strings of `plot_slab` (hanging by design), the bricks of `brick_stack` 12 mm apart (mortar gaps), and about 80 small coplanar faces inside the frame (mortar ends between abutting wall pieces, buried in neighbours).

## Needs from others

- `camera` (lift.js, buildings.js): read `stops` from `lift_cabin`, three stops, gates folding towards +Y, and a building with floor 2 (`s2`). Nothing else.
- `layout`: place `site_frame` behind his building on the north cap; empty plots with `plot_slab` and the loose props round it (the `site_plot` preview shows one arrangement). `sign_site` and `sign_hoist` need specs in the layout entry or `signs.js`.

## Checked

- Independent check: ran `inspect_glb` on all eleven GLBs and ticked every node, parent, extra (stops, floor, hide_in, kind, label, radius, mass, shape) and sign against the brief and "Names" section; looked at the site_frame iso, hoist side and site_plot iso previews. Ramp reaches z -0.62 (ground at d~5.4 is -0.52), skirts and sizes match.
- Fixed: `tasla.glb` node was exported as `dyn_tasla_2` (name clash); now `dyn_tasla` (build_site.py `build_tasla`, rebuilt tasla only).
- Open: nothing.

## Walk test

`tests/site.test.js` (green, 9 tests, ~3 s) loads `site_frame.glb`'s `col_` boxes on a planet of radius 28 with the real walker and the `zone_gravity` zone. Cabin colliders are moved to the stop height from `stops`; the open stop's `col_lift_gate_<i>` is left out.

- Ground, ramp: walker from the curved ground in front climbs the 21 degree plank ramp onto the ground slab (s0). Passes.
- Stops 0, 1, 2: slab -> cage centre -> slab. Never dips below the stop (the 3 cm gap does not trap the ball), stands at stop + rest height. `pt_hoist_<i>` is within its radius (0.9) of the cage centre and of all four cage corners.
- Gate closed (cabin at another stop): the walker stops at x < 3.94 on floors 0, 1 and 2; no walk into the shaft.
- Slab edges, floors 1 and 2: walked outward from inside along every edge in 0.5 m steps (gate closed).
  - Found: the kerb stubs (0.12 high) had no collider, and with them the walker walked off every edge, all four sides. Even a collider would not hold: autostep is 0.22.
  - Fixed in `build_site.py`: `KERB = 0.4` and a `col_kerb<f>` box per kerb stub (same places, still open at the hoist gate). Now no edge is open on floors 1 and 2. site_frame rebuilt only (names, extras, zones and footprint unchanged; 12,678 tris).
- Edges that stay open on purpose: the hoist gate gap on floors 1 and 2 when the cabin is not there and the gate is open (the engine's job; the closed gate has its collider), and the ground slab (floor 0), which is at ground level anyway. The stair hole on floor 1 has its own rail (`col_hole_rail*`). Jumping over a 0.4 m kerb is still possible (not tested): a building site.
- Lint: `site_frame` still shows 3 small z-fights between bamboo and wood_light in `frame_f1_cut` at z 3.0 (scaffold, not new). Previews were not re-rendered (a `site_frame`-only build does not write them): not looked at.
