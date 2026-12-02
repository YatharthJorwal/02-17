# lintfix_wheels
State: DONE
Scope: build_cars.py, build_auto.py (no change), build_car_cover.py, build_wheels.py and their GLBs. Node lists identical before/after (inspect_glb diff: only 1 mm bbox shifts); `npx vitest run tests/vehicles.test.js` 30 green; colliders untouched.
## Done (per asset: found / changed / left)
- car_a: glass vs paint z-fight at pillar_b foot (z .88). Pillar now starts at .86 (buried). Linter clean.
- car_b: glass vs paint z-fight at pillar_b top (z 1.24) -> top 1.23; garland end flowers floated 0.135 -> garland ends moved out to x +-0.5 so they sit on the lamp rims. Clean.
- car_c: left: one "hanging" under-body plate (underside, not visible); same-colour coplanar pairs are harmless.
- car_cover: gaps under body/sill/splitter/hem. Body base carried down to z -0.2, sill made 0.3 tall (-0.19..0.11), splitter 0.08 thick lowered, cover hem sunk an extra 0.07. Linter clean (previews looked at).
- scooter, bike, cycle: wheels now sunk by y^2/56 (disc_wheel default z, bike_wheel). Bike z-fight (engine fins vs cylinder at z .74): fin spacing .07 -> .06.
- auto, auto_run: no script change. auto: 2 small gaps (0.07 m) under rear tyres' round edge; scooter 4 gaps 0.1 m under hub caps/floor; bike 0.04 m under the rear tyre curve. Left: round tyres cannot touch the ground along their whole width.
- Rebuild keys: `build_cars.py -- a b c`, `build_wheels.py` (no args = all), `build_car_cover.py`.
## Next
none
