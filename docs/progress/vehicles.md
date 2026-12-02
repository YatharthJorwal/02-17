# vehicles (wave 3)

State: DONE

Brief: the section "## vehicles" in `docs/progress/_wave3.md`.

## Done

- Colliders rebuilt as silhouette boxes, all GLBs rebuilt, `<name>_cols_iso/side.png` (magenta wireframe, x-ray) looked at for car_a, car_b, car_c, auto, auto_run, car_cover, scooter, bike, cycle.
- `tests/vehicles.test.js` (30 tests, green): each GLB's `col_` boxes in Rapier on a ball planet; the walker dropped on the top walks off every edge to the ground; routes from the front, left, right and back onto the vehicle and up to its top.
- Model changes for climbing: car_a a chunkier rear bumper with a rubber step (the way up from behind); car_c a deeper front bumper (a step), wider cab door steps, a footboard under the tailgate; auto + auto_run an engine deck behind the canvas (0.24 m longer at the back) so the roof is reachable from behind.
- Wheels sunk by d^2/56 so tyres touch the R = 28 ground (cars, autos, the cover's one wheel); the cover's hem too.
- `scooter`, `bike`: static (`body` + `col_frame`, `col_handlebar`, `col_seat` under the root, no `dyn_`). `cycle`: `spawn_milk` under `dyn_cycle` at the can's mouth (asset frame (0, 1.17, -0.6) glTF); the can reads as a milk can.

- Riding: `fleet.step` ignores an obstacle whose `rider` is that vehicle's id (pure, tested in `tests/traffic.test.js`); `traffic.js` finds the ridden vehicle each fixed step (cat grounded and a 0.4 m ray down from the cat's centre, started under the ball, hits that vehicle's mover body), flags the cat obstacle, and after placing the vehicles shifts the walker by the car's own motion of the cat's point (old frame to new frame, so the turn round the planet is carried too). Shell test with the placeholder box: the cat stays put on a car that drives 5+ m. Other vehicles still stop for it.
- `npx vitest run`: 14 files, all green (vehicles 30, traffic 11).

## Next

- Nothing in this task. See "Needs from others".

## Gotchas

- The walker only counts itself grounded on slopes up to about 35 degrees (its ground probe), though Rapier climbs to 50. A collider slope between 35 and 50 traps the cat: not grounded, cannot jump. So windscreen slabs are over 50 degrees (it slides off) and terraces are flat. Same reason the villa brief says ramps of 35 or less.
- Steps narrower than 0.12 m are not auto-stepped (autostepMinWidth); a ball jumping at a box's top edge from too far can wedge on the corner.
- `build_cars.py` holds the shared helpers `col`, `slope`, `col_preview`; `build_auto.py` holds `cols()` used by `auto_run` in `build_wheels.py`. Both scripts' `lib.run(main)` are behind `if __name__ == "__main__"` so they can be imported.
- Collider names now: car_a `bumper_f nose bonnet body tail bumper_b windscreen roof hatch`; car_b `bumper_f body bumper_b windscreen roof rear_window`; car_c `bumper_f nose cab step_l/r board_l/r head_board bed tailgate tarp sack rear_step`; auto/auto_run `bonnet cab body back deck roof`; car_cover terraces `cover_45 .. cover_105` and `wing`.
- Sizes changed (visual length): auto and auto_run 2.95 (engine deck), car_a 3.48 (rear bumper), car_c 3.66 (front bumper, rear step). Parked autos need 0.25 more room behind them.
- The cat jumps from the ground to about 1.15: tops at 0.9 or lower are reached from the ground, higher ones by a step first (bumper, cab step, engine deck, the car_c footboard).
- Lint (radius 28): no floaters left from these changes; pre-existing: car_b two garland end flowers 0.13 above the grille, small glass/paint z-fights on car_a and car_b; under-chassis "gaps" are normal for vehicles.

## Needs from others

- layout (`src/content/traffic.js`): `types` lengths to match the models: `car_a` 3.5, `car_c` 3.65, `auto_run` 2.95 (they decide how close the fleet queues; start positions should still not overlap).

## Checked (independent check)

Verified: `inspect_glb` of all nine assets (names, parents, `shape: box` on every `col_`, `spawn_milk` under `dyn_cycle`, scooter/bike static with no `dyn_`, pt_pagani on the cover); collider previews of car_a, car_c, auto, car_cover and the cycle preview looked at; `npx vitest run` all green (14 files).

Fixed (src/life/traffic.js, tests/traffic.test.js): riding used the car's drawn (interpolated) pose as the "old frame" for the carry, because `update()` places the root between fixed steps. The cat was shifted ahead of the car by (1 - alpha) * step each step and slid off the front; the car then stopped for it. Now `fixedUpdate` re-places the ridden car at its last fixed pose before reading it. The shell test now calls `traffic.update(DT, 0.3)` each step and failed before the fix.

Still open: scooter, bike and cycle sit about 1.7 cm above the R = 28 ground at their far wheel (not sunk); riding not seen in the browser.
