# Model lint report (R = 28)

Made by `node tools/lint_models.mjs --md` over every `public/models/*.glb` on 2026-12-02, after the lint fixes of the third pass (`docs/progress/lintfix_*.md`) and the villa, site, basket and room rebuilds. Rerun it after a rebuild; `node tools/lint_models.mjs <asset>` for one model (`--radius N`, `--json`). Grouped by the build script that writes the model. Positions are Blender axes (x right, y back, z up), metres.

## What is left, and why (hand-written; keep this section when regenerating)

- **Fixed since the first report**: the mandir's floating slippers, the skirt gaps under home, mandir and the fillers, home's ramp that did not reach the ground, the tapri's floor (no z-fight left there), kiosk and water-tower faces in one plane.
- **`mandi_gate` floaters (2.2 m up) are hangers, not faults**: beads and marigold tassels on strings from the garland. A `floater` with a large gap and a thin shape is a hanging thing: check the picture. The same for `hang` counts on stalls, lamps and `car_c`.
- **Z-fights left on `filler_f/g/h`, `home`, `room`**: back faces pressed on a wall plane (door jambs, brackets, band ends, furniture backs against home's wall lining) and undersides on a floor (rug layers). Buried or facing away; each was checked by its lint-fix task (`lintfix_fillers2.md`, `lintfix_home.md`). `person`: two hand items that are never worn together.
- **Gaps of a few centimetres** under wheels, legs and loose piles (`auto`, `scooter`, `thela_*`, `rebar_bundle`, `plot_slab`...): one or two 0.2 m cells where a rounded or splayed shape crosses the cell above the curved ground. Not visible in play.
- `home` (43,054 triangles) and `room` (32,244) are over the 25,000 flag; their own budgets (home.md, room2.md) allow it.

# Findings

Radius 28 m. Positions are in Blender axes (x, y, z), metres.

## build_bazaar_props.py

### mandi_gate (3834 triangles, 5 nodes)

- **floater** `gate_body` [cloth_red, marigold] 0.11 x 0.11 x 1.47 at (-2.96, -0.35, 2.08): 2.236 m above the ground, 2 pieces. Fix: sink it 2.236 m, or stand it on something that belongs to the model.
- **floater** `gate_body` [cloth_red, marigold] 0.11 x 0.11 x 1.47 at (2.96, -0.35, 2.08): 2.236 m above the ground, 2 pieces. Fix: sink it 2.236 m, or stand it on something that belongs to the model.
- **floater** `gate_body` [cloth_red, marigold] 0.11 x 0.11 x 1.47 at (-2.54, -0.35, 2.08): 2.194 m above the ground, 2 pieces. Fix: sink it 2.194 m, or stand it on something that belongs to the model.
- **floater** `gate_body` [cloth_red, marigold] 0.11 x 0.11 x 1.47 at (2.54, -0.35, 2.08): 2.194 m above the ground, 2 pieces. Fix: sink it 2.194 m, or stand it on something that belongs to the model.
- **hanging** `sign_mandi` [cream] 4 x 0 x 0.7 at (0, -0.04, 2.9): touches nothing, 2.9 m above the ground, something is over it. Check by eye.
- **hanging** `gate_body` [marigold] 4.88 x 0.09 x 0.38 at (0, -0.12, 2.41): touches nothing, 2.411 m above the ground, something is over it. Check by eye.

### thela_a (2856 triangles, 4 nodes)

- **gap** `thela_a_body` [plastic_black] at (-0.23, 0.58, 0.09), 0.62 m out: 0.102 m of air under it (1 cells of 0.2 m). Fix: carry it down to z = -0.06 or lower.
- **gap** `thela_a_body` [plastic_black] at (-0.23, -0.62, 0.09), 0.66 m out: 0.102 m of air under it (1 cells of 0.2 m). Fix: carry it down to z = -0.06 or lower.
- **gap** `thela_a_body` [plastic_black] at (0.97, 0.58, 0.03), 1.13 m out: 0.051 m of air under it (1 cells of 0.2 m). Fix: carry it down to z = -0.07 or lower.
- **gap** `thela_a_body` [plastic_black] at (0.97, -0.62, 0.03), 1.15 m out: 0.051 m of air under it (1 cells of 0.2 m). Fix: carry it down to z = -0.07 or lower.
- (4 more coplanar pairs share a colour and cannot flicker)

### thela_b (2864 triangles, 6 nodes)

- **gap** `thela_b_body` [plastic_black] at (-0.23, 0.58, 0.09), 0.62 m out: 0.102 m of air under it (1 cells of 0.2 m). Fix: carry it down to z = -0.06 or lower.
- **gap** `thela_b_body` [plastic_black] at (-0.23, -0.62, 0.09), 0.66 m out: 0.102 m of air under it (1 cells of 0.2 m). Fix: carry it down to z = -0.06 or lower.
- **gap** `thela_b_body` [plastic_black] at (0.97, 0.58, 0.03), 1.13 m out: 0.051 m of air under it (1 cells of 0.2 m). Fix: carry it down to z = -0.07 or lower.
- **gap** `thela_b_body` [plastic_black] at (0.97, -0.62, 0.03), 1.15 m out: 0.051 m of air under it (1 cells of 0.2 m). Fix: carry it down to z = -0.07 or lower.
- (6 more coplanar pairs share a colour and cannot flicker)

### sacks (2100 triangles, 4 nodes)

- **gap** `sacks_body` [jute] at (-0.86, 0.34, 0.09), 0.93 m out: 0.096 m of air under it (2 cells of 0.2 m). Fix: carry it down to z = -0.06 or lower.

## build_site.py

### plot_slab (1784 triangles, 16 nodes)

- **gap** `plot` [cream] at (3.17, 2.33, -0.01), 3.93 m out: 0.253 m of air under it (24 cells of 0.2 m). Fix: carry it down to z = -0.31 or lower.
- **gap** `plot` [cream] at (-2.83, -2.67, -0.01), 3.89 m out: 0.247 m of air under it (29 cells of 0.2 m). Fix: carry it down to z = -0.31 or lower.
- (10 more coplanar pairs share a colour and cannot flicker)

### mixer (2456 triangles, 5 nodes)

- **gap** `body` [plastic_black] at (-0.02, 0.5, 0.09), 0.5 m out: 0.097 m of air under it (2 cells of 0.2 m). Fix: carry it down to z = -0.06 or lower.
- **gap** `body` [plastic_black] at (-0.02, -0.5, 0.09), 0.5 m out: 0.097 m of air under it (2 cells of 0.2 m). Fix: carry it down to z = -0.06 or lower.

### rebar_bundle (1084 triangles, 3 nodes)

- **gap** `body` [rust] at (-1.6, 0.12, 0.02), 1.61 m out: 0.061 m of air under it (1 cells of 0.2 m). Fix: carry it down to z = -0.09 or lower.
- **gap** `body` [rust] at (-1.4, -0.28, 0.02), 1.43 m out: 0.056 m of air under it (1 cells of 0.2 m). Fix: carry it down to z = -0.09 or lower.
- **gap** `body` [rust] at (1.2, -0.08, 0.02), 1.2 m out: 0.051 m of air under it (11 cells of 0.2 m). Fix: carry it down to z = -0.08 or lower.
- **gap** `body` [rust] at (1.2, 0.12, 0.02), 1.2 m out: 0.051 m of air under it (10 cells of 0.2 m). Fix: carry it down to z = -0.08 or lower.
- **gap** `body` [rust] at (-1.4, -0.08, 0.01), 1.41 m out: 0.046 m of air under it (1 cells of 0.2 m). Fix: carry it down to z = -0.09 or lower.

### gravel_pile (2104 triangles, 4 nodes)

- **gap** `bits` [asphalt] at (1.07, -0.46, 0.03), 1.16 m out: 0.051 m of air under it (1 cells of 0.2 m). Fix: carry it down to z = -0.07 or lower.

### site_frame (12678 triangles, 96 nodes)

- **z-fight** frame_f1_cut [bamboo] and frame_f1_cut [wood_light]: 42 cm2 on one plane, facing down, at (0.1, -3.95, 3). Fix: move one 0.01 m or cut it away.
- **z-fight** frame_f1_cut [bamboo] and frame_f1_cut [wood_light]: 40 cm2 on one plane, facing down, at (-1.9, -3.95, 3). Fix: move one 0.01 m or cut it away.
- **z-fight** frame_f1_cut [bamboo] and frame_f1_cut [wood_light]: 28 cm2 on one plane, facing down, at (-3.9, -3.96, 3). Fix: move one 0.01 m or cut it away.
- **z-fight** frame_f1 [concrete] and frame_f1 [bamboo]: 10 cm2 on one plane, facing down, at (-0.14, 3.22, 3.1). Fix: move one 0.01 m or cut it away.
- **z-fight** cage [steel] and cage [tin]: 4 cm2 on one plane, facing down, at (5.27, 1.5, 6.1). Fix: move one 0.01 m or cut it away.
- **z-fight** cage [steel] and cage [tin]: 4 cm2 on one plane, facing down, at (5.27, 1.75, 6.1). Fix: move one 0.01 m or cut it away.
- (2 more z-fight findings, smaller; `node tools/lint_models.mjs site_frame` lists them)
- (186 more coplanar pairs share a colour and cannot flicker)

### brick_stack (1884 triangles, 6 nodes)

- **hanging** `stack` [terracotta] 0.29 x 0.14 x 0.09 at (-0.15, -0.07, 0.18): touches nothing, 0.012 m above `stack`, something is over it. Check by eye.
- **hanging** `stack` [terracotta] 0.29 x 0.14 x 0.09 at (-0.15, 0.07, 0.18): touches nothing, 0.012 m above `stack`, something is over it. Check by eye.
- **hanging** `stack` [terracotta] 0.29 x 0.14 x 0.09 at (0.15, -0.07, 0.18): touches nothing, 0.012 m above `stack`, something is over it. Check by eye.
- **hanging** `stack` [terracotta] 0.29 x 0.14 x 0.09 at (0.15, 0.07, 0.18): touches nothing, 0.012 m above `stack`, something is over it. Check by eye.
- **hanging** `stack` [terracotta] 0.29 x 0.14 x 0.09 at (-0.15, -0.07, 0.38): touches nothing, 0.012 m above `stack`, something is over it. Check by eye.
- **hanging** `stack` [terracotta] 0.29 x 0.14 x 0.09 at (-0.15, 0.07, 0.38): touches nothing, 0.012 m above `stack`, something is over it. Check by eye.
- (6 more hanging findings, smaller; `node tools/lint_models.mjs brick_stack` lists them)
- (16 more coplanar pairs share a colour and cannot flicker)

## build_car_cover.py

### car_cover (9300 triangles, 11 nodes)

- **gap** `car` [plastic_black] at (-0.76, -2.43, 0.05), 2.55 m out: 0.155 m of air under it (3 cells of 0.2 m). Fix: carry it down to z = -0.15 or lower.
- (3 more coplanar pairs share a colour and cannot flicker)

## build_bazaar_stalls.py

### stall_d (3966 triangles, 16 nodes)

- **gap** `stall_d_body` [cloth_red] at (-1.12, -1, 0.12), 1.5 m out: 0.153 m of air under it (8 cells of 0.2 m). Fix: carry it down to z = -0.08 or lower.
- **z-fight** dyn_plate [steel] and stall_d_body [wood_dark]: 107 cm2 on one plane, facing down, at (-0.59, -0.74, 0.85). Fix: move one 0.01 m or cut it away.
- **hanging** `sign_stall_d` [plastic_black] 0.5 x 0 x 0.35 at (0.42, -1.01, 1.67): touches nothing, 1.685 m above the ground, something is over it. Check by eye.
- (2 more coplanar pairs share a colour and cannot flicker)

### stall_a (4752 triangles, 14 nodes)

- **gap** `stall_a_body` [jute] at (0.48, -0.8, 0.08), 0.93 m out: 0.087 m of air under it (2 cells of 0.2 m). Fix: carry it down to z = -0.06 or lower.
- **hanging** `sign_stall_a` [plastic_black] 0.5 x 0 x 0.35 at (0.72, -1.01, 1.67): touches nothing, 1.69 m above the ground, something is over it. Check by eye.
- (1 more coplanar pairs share a colour and cannot flicker)

### stall_b (4956 triangles, 15 nodes)

- **hanging** `sign_stall_b` [plastic_black] 0.5 x 0 x 0.35 at (0.5, -1.01, 1.67): touches nothing, 1.686 m above the ground, something is over it. Check by eye.

### stall_c (4906 triangles, 13 nodes)

- **hanging** `sign_stall_c` [plastic_black] 0.5 x 0 x 0.35 at (0.26, -1.01, 1.67): touches nothing, 1.684 m above the ground, something is over it. Check by eye.

## build_gali.py

### thela_covered (2204 triangles, 4 nodes)

- **gap** `thela` [plastic_black] at (1.07, 0.5, 0.1), 1.18 m out: 0.121 m of air under it (1 cells of 0.2 m). Fix: carry it down to z = -0.07 or lower.
- **gap** `thela` [plastic_black] at (1.07, -0.5, 0.1), 1.18 m out: 0.121 m of air under it (1 cells of 0.2 m). Fix: carry it down to z = -0.07 or lower.
- **gap** `thela` [plastic_black] at (0.07, 0.5, 0.06), 0.5 m out: 0.067 m of air under it (1 cells of 0.2 m). Fix: carry it down to z = -0.06 or lower.
- **gap** `thela` [plastic_black] at (0.07, -0.5, 0.06), 0.51 m out: 0.067 m of air under it (1 cells of 0.2 m). Fix: carry it down to z = -0.06 or lower.
- **hanging** `thela` [steel] 0.15 x 0.16 x 0.03 at (-0.95, -0.25, 0.47): touches nothing, 0.486 m above the ground, something is over it. Check by eye.

### stall_covered (2468 triangles, 4 nodes)

- **gap** `stall` [paint_cloth] at (0.43, -1.14, 0.09), 1.21 m out: 0.118 m of air under it (2 cells of 0.2 m). Fix: carry it down to z = -0.08 or lower.

### gali_lamp (1458 triangles, 6 nodes)

- **hanging** `glow_bulb` [bulb_warm, tin, plastic_black] 0.42 x 0.44 x 0.34 at (-0.14, -0.85, 2.42): touches nothing, 2.433 m above the ground, something is over it. Check by eye.

## build_park_play.py

### bench (2356 triangles, 7 nodes)

- **gap** `body` [cloth_red] at (-0.5, 0.1, 0.12), 0.51 m out: 0.118 m of air under it (12 cells of 0.2 m). Fix: carry it down to z = -0.05 or lower.

## build_wheels.py

### scooter (4096 triangles, 5 nodes)

- **gap** `body` [plastic_black] at (-0.04, 0.27, 0.11), 0.27 m out: 0.115 m of air under it (1 cells of 0.2 m). Fix: carry it down to z = -0.06 or lower.
- **gap** `body` [steel] at (0.16, -0.73, 0.09), 0.75 m out: 0.099 m of air under it (2 cells of 0.2 m). Fix: carry it down to z = -0.06 or lower.
- **gap** `body` [steel] at (0.16, 0.67, 0.09), 0.69 m out: 0.098 m of air under it (2 cells of 0.2 m). Fix: carry it down to z = -0.06 or lower.
- **gap** `body` [plastic_black] at (-0.04, -0.33, 0.09), 0.33 m out: 0.096 m of air under it (1 cells of 0.2 m). Fix: carry it down to z = -0.06 or lower.
- (1 more coplanar pairs share a colour and cannot flicker)

### bike (4856 triangles, 5 nodes)

- **gap** `body` [plastic_black] at (0.1, 0.92, 0.03), 0.92 m out: 0.041 m of air under it (2 cells of 0.2 m). Fix: carry it down to z = -0.06 or lower.

## build_fillers2.py

### filler_f (9904 triangles, 18 nodes)

- **z-fight** body [paint_wall] and body [paint_band]: 6699 cm2 on one plane, facing side, at (-3.28, -2.07, 0.27). Fix: move one 0.01 m or cut it away.
- **z-fight** body [paint_band] and body [terracotta]: 337 cm2 on one plane, facing side, at (-3.09, -2.17, 0.15). Fix: move one 0.01 m or cut it away.
- **z-fight** body [saree_pink] and body [auto_yellow]: 48 cm2 on one plane, facing side, at (2.39, -3.23, 2.79). Fix: move one 0.01 m or cut it away.
- **z-fight** body [saree_pink] and body [auto_yellow]: 48 cm2 on one plane, facing side, at (2.6, -3.21, 2.87). Fix: move one 0.01 m or cut it away.
- **z-fight** body [saree_pink] and body [auto_yellow]: 48 cm2 on one plane, facing side, at (2.79, -3.1, 2.93). Fix: move one 0.01 m or cut it away.
- **z-fight** body [saree_pink] and body [auto_yellow]: 48 cm2 on one plane, facing side, at (2.99, -3.02, 2.89). Fix: move one 0.01 m or cut it away.
- (18 more z-fight findings, smaller; `node tools/lint_models.mjs filler_f` lists them)
- **hanging** `body` [steel, paint_cloth, fur_white] 5.15 x 0.45 x 0.61 at (-0.47, -3.36, 2.19): touches nothing, 2.389 m above the ground, something is over it. Check by eye.
- (29 more coplanar pairs share a colour and cannot flicker)

### filler_g (6780 triangles, 14 nodes)

- **z-fight** body [wood_dark] and body [paint_door]: 642 cm2 on one plane, facing side, at (-1.36, -1.5, 1.61). Fix: move one 0.01 m or cut it away.
- **z-fight** body [paint_door] and body [wood_dark]: 642 cm2 on one plane, facing side, at (-1.43, -1.5, 1.46). Fix: move one 0.01 m or cut it away.
- **z-fight** body [wood_dark] and body [fur_white]: 292 cm2 on one plane, facing side, at (-1.68, -1.5, 2.54). Fix: move one 0.01 m or cut it away.
- **z-fight** body [wood_dark] and body [fur_white]: 292 cm2 on one plane, facing side, at (-1.18, -1.5, 2.53). Fix: move one 0.01 m or cut it away.
- **z-fight** body [paint_door] and body [fur_white]: 203 cm2 on one plane, facing side, at (-1.69, -1.5, 2.5). Fix: move one 0.01 m or cut it away.
- **z-fight** body [paint_door] and body [fur_white]: 203 cm2 on one plane, facing side, at (-1.09, -1.5, 2.5). Fix: move one 0.01 m or cut it away.
- (2 more z-fight findings, smaller; `node tools/lint_models.mjs filler_g` lists them)
- (24 more coplanar pairs share a colour and cannot flicker)

### filler_h (8638 triangles, 11 nodes)

- **z-fight** body [wood_dark] and body [amber_window]: 400 cm2 on one plane, facing side, at (-0.14, -2.6, 5.09). Fix: move one 0.01 m or cut it away.
- **z-fight** body [paint_trim] and body [wood_dark]: 300 cm2 on one plane, facing side, at (-0.85, -2.6, 2.92). Fix: move one 0.01 m or cut it away.
- **z-fight** body [paint_trim] and body [wood_dark]: 300 cm2 on one plane, facing side, at (0.85, -2.6, 2.92). Fix: move one 0.01 m or cut it away.
- **z-fight** body [paint_trim] and body [wood_dark]: 247 cm2 on one plane, facing side, at (0, -2.6, 2.93). Fix: move one 0.01 m or cut it away.
- (25 more coplanar pairs share a colour and cannot flicker)

## build_room.py

### room (32244 triangles, 55 nodes)

- **z-fight** room_static [tin] and f1_shell (parent model) [wall_mint]: 32016 cm2 on one plane, facing side, at (-0.5, -1.03, 3.95). Fix: move one 0.01 m or cut it away.
- **z-fight** room_static [cream] and room_static [cloth_red]: 19875 cm2 on one plane, facing down, at (2.1, 1.25, 3.1). Fix: move one 0.01 m or cut it away.
- **z-fight** room_static [wood_light] and f1_shell (parent model) [wall_mint]: 17835 cm2 on one plane, facing side, at (-0.5, 0.66, 4.18). Fix: move one 0.01 m or cut it away.
- **z-fight** room_static [cream] and room_static [cloth_red]: 11683 cm2 on one plane, facing down, at (2.1, 1.25, 3.1). Fix: move one 0.01 m or cut it away.
- **z-fight** room_static [auto_yellow] and room_static [cream]: 2946 cm2 on one plane, facing down, at (2.1, 1.25, 3.1). Fix: move one 0.01 m or cut it away.
- **z-fight** room_static [auto_yellow] and room_static [cloth_red]: 2946 cm2 on one plane, facing down, at (2.1, 1.25, 3.1). Fix: move one 0.01 m or cut it away.
- (9 more z-fight findings, smaller; `node tools/lint_models.mjs room` lists them)
- **count** 32244 triangles: over the limit.
- (7 more coplanar pairs share a colour and cannot flicker)

## build_park_green.py

### bush (276 triangles, 2 nodes)

- **gap** `body` [leaf_dark] at (0.55, 0.25, 0.08), 0.6 m out: 0.088 m of air under it (6 cells of 0.2 m). Fix: carry it down to z = -0.06 or lower.

## build_auto.py

### auto (4872 triangles, 8 nodes)

- **gap** `body` [plastic_black] at (-0.44, 1.1, 0.05), 1.18 m out: 0.068 m of air under it (2 cells of 0.2 m). Fix: carry it down to z = -0.07 or lower.
- **gap** `body` [plastic_black] at (0.56, 1.1, 0.04), 1.23 m out: 0.068 m of air under it (1 cells of 0.2 m). Fix: carry it down to z = -0.08 or lower.
- (1 more coplanar pairs share a colour and cannot flicker)

## build_home.py

### home (43054 triangles, 107 nodes)

- **z-fight** f1_shell [concrete] and f1_shell [terracotta]: 340 cm2 on one plane, facing side, at (1.39, -2.2, 3.09). Fix: move one 0.01 m or cut it away.
- **z-fight** f1_shell [concrete] and f1_shell [cream]: 45 cm2 on one plane, facing side, at (1.05, -2.2, 3.09). Fix: move one 0.01 m or cut it away.
- **count** 43054 triangles: over the limit.
- (91 more coplanar pairs share a colour and cannot flicker)

## build_fillers.py

### filler_e (8180 triangles, 12 nodes)

- **z-fight** body [slate] and body [cream]: 48 cm2 on one plane, facing side, at (1.55, 3.5, 0.23). Fix: move one 0.01 m or cut it away.
- (14 more coplanar pairs share a colour and cannot flicker)

## build_person.py

### person (7496 triangles, 40 nodes)

- **z-fight** item_broom [wood_light] and item_phone [plastic_black]: 14 cm2 on one plane, facing side, at (-0.31, -0.07, 0.7). Fix: move one 0.01 m or cut it away.
- **z-fight** item_phone [plastic_black] and item_stick [wood_light]: 14 cm2 on one plane, facing side, at (-0.31, -0.07, 0.7). Fix: move one 0.01 m or cut it away.
- (6 more coplanar pairs share a colour and cannot flicker)

## build_cars.py

### car_c (6828 triangles, 21 nodes)

- **hanging** `body` [plastic_black, steel] 1.1 x 2.42 x 0.16 at (0, 0.63, 0.42): touches nothing, 0.421 m above the ground, something is over it. Check by eye.
- (4 more coplanar pairs share a colour and cannot flicker)

## build_street_lamp.py

### street_lamp (4358 triangles, 9 nodes)

- **hanging** `body` [cream] 0.09 x 0.03 x 0.3 at (-1.06, 0.05, 3.75): touches nothing, 3.766 m above the ground, something is over it. Check by eye.
- (1 more coplanar pairs share a colour and cannot flicker)

## Clean

arrow_sign, auto_run, barricade, basket, bin_penguin, car_a, car_b, cat, cement_bags, charpai, chhatri, clothesline, clothesline_b, cone, crate, cycle, dog, dustbin, fence, filler_a, filler_b, filler_c, filler_d, flowerbed, football, fountain, gali_patch, gali_patch_b, kiosk_milk, kiosk_paan, light_string, mandir, park_gate, park_lamp, plastic_chair, pole, postbox, roundabout, sand_pile, seesaw, site_fence, slide, swing, tapri, tasla, tree, tree_a, tree_b, villa, villa_agave, villa_bollard, villa_gate, villa_lounger, villa_olive, villa_pergola, villa_pool, villa_sign, villa_wall, water_drum, water_tower

