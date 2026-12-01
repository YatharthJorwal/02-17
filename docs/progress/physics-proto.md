# Task: physics-proto

Prove and deliver the tested core for a character walking on a small real spherical planet whose buildings have flat-floored interiors, using Rapier's kinematic character controller.

## Deliverables

- `src/world/gravity.js`, `src/world/frame.js`, `src/cat/walker.js` — written; keep their exported API.
- `tests/*.test.js` (vitest, headless in Node, `await RAPIER.init()`), all passing with `npm test`.
- `docs/research/physics-proto.md`.

## Behaviour the modules must have

- **gravity:** `upAt` is radial outside zones, the zone's own up inside an oriented-box zone, and blends smoothly within `blend` metres outside the zone faces. World gravity is zero; `applyFieldGravity` pulls dynamic bodies along `-up`.
- **frame:** a transported heading stays tangent and unit length; `placeOnSphere` puts local +Y along the direction given.
- **walker:** kinematic body, ball collider radius 0.16, character controller whose up is set from the field every step. Autostep up to 0.22 m, snap to ground, 50 degree slope limit, coyote time 0.1 s, jump buffer 0.1 s. Walk 2.2 m/s, run 4.0 m/s, jump apex about 1.15 m.

## Tests to write

a. Gravity field: radial up, zone up inside, a continuous blend across a zone boundary, `zoneAt`.
b. Frame: transported heading after a full great circle and across both poles; `placeOnSphere`.
c. Walker on a planet of radius 40 (ball collider): a full great circle through both poles at walk speed in 1/60 s steps. Distance from the centre stays within 2 cm of radius + 0.16; no NaN; back near the start; grounded nearly always.
d. Building: a box house of cuboid colliders placed with `placeOnSphere` away from the poles. Floor slab 8 × 8 m with its top 0.15 m above the tangent point, four walls with a 1 m door gap, a 0.75 m desk box inside, a gravity zone for the interior. The walker goes from the street through the door, ends standing with up equal to the house up (within 0.5 degrees), cannot pass through walls, and can jump onto the desk.
e. Dynamic props: three small boxes dropped at different places (one inside the house) come to rest and stay put for 3 simulated seconds; one pushed by the walker moves.
f. Lift: a kinematic platform moved 3.2 m along the house up over 3 s. Find and test the simplest reliable way to carry the walker (expected: lock input and move the walker with the cabin).

## The doc must cover

Final parameter values; every Rapier quirk met (controller up changing each frame, snap-to-ground on a curve, autostep with dynamic bodies, kinematic against dynamic, `applyImpulsesToDynamicBodies`); the recommended fixed-step loop; the conventions of `sphericalToDir` and of the heading in `placeOnSphere`; how to build colliders from GLB nodes named `col_*` with extras `shape` = box, hull or trimesh.

## Done

- 2026-12-01: `package.json`, `vite.config.js`, `.gitignore`, dependencies installed.
- 2026-12-01: the three modules and `tests/helpers.js` written.
- 2026-12-01: `tests/gravity.test.js` (a) and `tests/frame.test.js` (b) written, 8 tests passing.
- 2026-12-01: `tests/walker-sphere.test.js` (c) passing: worst radius error 0.0101 m, 0 airborne steps, ends 0.4 m from start (stop margin). Fixed walker stall (see Gotchas).
- 2026-12-01: `tests/house.test.js` (d) passing (5 tests: steps entry, ramp entry, walls, desk jump, no desk walk-up). walker.js gained a manual step-up fallback and a half-size ground probe; helpers.js stoop is now two risers. 14 tests pass.
- 2026-12-01: `tests/props.test.js` (e) passing: boxes rest (<1 cm drift over 3 s), floor box sleeps, pushed box moves >0.3 m. Manual step-up sweeps now exclude dynamic bodies. 15 tests pass.
- 2026-12-01: `tests/lift.test.js` (f) passing: lock input + teleport walker by cabin delta each step lands exactly (y err <1 cm, up err <0.5 deg). Naive riding (walker enabled) also works upward: sinks 0.0178 m (one step of travel), never airborne. 17 tests pass, suite 0.7 s.
- 2026-12-01: `docs/research/physics-proto.md` written. All deliverables met.

## Next

DONE
- All deliverables met; 18 tests pass (`npm test`, ~0.7 s). Added a test that `entrance: 'none'` stays blocked.
- Not adopted: first-run `setMinSlopeSlideAngle(-1)` stall fix. The current walker avoids the stall another way (no downward push while standing; 0 airborne / full speed on the great circle). Worth a one-line try later if it lets the rise=0 workaround go.
- Unverified, for later: colliders from a real GLB (snippet in the doc untested), props on a trimesh ground (expected to sleep), naive lift riding downwards.

## Gotchas

- Rapier KCC stalls (moves ~0) about 1 step in 20 when a grounded ball's move has a downward component while already in contact with the sphere. Fix in walker.js: when grounded and vertical == 0, rise = 0 and gravity is not integrated; snap-to-ground keeps contact.
- Ground probe: a full-radius ball cast down hits step faces and walls beside the cat -> false 'not grounded'. Use radius*0.5 probe cast radius*0.5 + 3*offset.
- Rapier autostep is unreliable head-on: computedMovement() reports forward motion into the step, next step's push-out undoes it, cat stuck at the face (depends on exact x, offset). Fallback in walker.update: if standing and real progress since last step < half of what was asked, stepUp(): sweep up autostepHeight (gap 0, since the start is in contact), forward max(wanted, autostepMinWidth) (shorter leaves ball on the corner, it rolls back), down; accept if rise > 1 cm and normal within slope.
- castShape with targetDistance > 0 returns a hit at 0 when the start is already within that distance.
- One 0.2 m riser by the house measured ~0.22 along house up (street curves away): keep risers <= 0.18.
- A box resting on the analytic ball collider has one contact point and rocks forever (~0.13 m/s, 0.65 rad/s, drift 0.4 mm / 3 s), never sleeps. On a flat cuboid it sleeps. Damping did not fix it. Real ground should be a trimesh/flat faces (unverified).
- vitest hides console.log of passing tests; throw to see probe output.
- (first-run agent, from reading Rapier's `character_controller.rs`) **Root cause of the stall:** on a hit, `handle_slopes` takes its "non-slip slope" branch when `slipping && !slipping_intent`. Both are signs of dot products that are zero on level ground, so with an up vector that is not axis aligned they are float noise, and about 1 hit in 20 cancels the whole move. Proven: `controller.setMinSlopeSlideAngle(-1)` gives 0 stalled steps in 3000 (50 deg and 0 both give 57). The rewrite turns that rule off and, when grounded, presses along the ground normal instead of along gravity, so nothing creeps downhill.
- **Rapier's autostep does not work for a ball at walk speed.** After the lift it nudges forward by at most the step's remaining travel (0.037 m at 2.2 m/s), then casts down: the ball lands on the ledge corner at 51.5 deg (over the 50 deg limit), slides back off, and can end 1.8 cm inside the riser, stuck and never grounded. The rewrite disables Rapier's autostep and does its own: up 0.22, in 0.08, down, with three shape casts.
- **The house's real lip is not 0.15 m.** An 8 m flat slab on R = 40 has the ground 0.20 m lower at the door (4 m from the centre) and 0.40 m lower at the corners, so the street-to-floor step at the door is 0.35 m: more than autostep. `addHouse` has `entrance: 'none' | 'steps' | 'ramp'`; 'none' must stay blocked.
- `computedGrounded()` is true within offset + 0.05 m of any face whose normal has an up component of 0.001 or more. On a sphere that includes the side of most boxes. The walker confirms ground with its own short ball cast and a slope check.
