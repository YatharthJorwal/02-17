# camera (wave 3)

State: DONE

Brief: the section "## camera" in `docs/progress/_wave3.md`.
Owns: `src/camera/rig.js`, `src/game/flow.js`, `src/game/lift.js`, `src/world/buildings.js`, `src/ui/ui.js`, `src/styles/ui.css`, `index.html`, `tests/lift.test.js`, `docs/progress/camera.md` (and the new `tests/rig.test.js`).

## Done

- Three levels (`buildings.js`): `maxFloor` is now the higher of (top tagged floor - 1) and the storey of the highest room zone's floor (`storeyOf`, exported). Home stays 1; the site's `s2` room zone makes it 2, so on floor 1 the floor-2 slab is rubbed out and on floor 2 it is not.
- Lifts for any building: `lift.js` is `createLift(app, placementId)` with pure `parseStops`, `nextStop`, `stopOfPoint` (stop = trailing digit of the point id); API `{ floor, busy, label(at), use(at), reset(), fixedUpdate(dt) }`. Cabin height = its modelled height + (stop - top stop); ride time 3.2 s per storey; gate `width` extra read. `flow.js` keeps `lifts` (Map by placement id, replaces `flow.lift`), routes a `lift` point to `lifts.get(pt.placement)`; a point where the cabin is not calls it (no input lock, cat not carried, sound `hoist`; label "Call the lift"), otherwise "Go up"/"Go down" by the next stop. Tests: 7 pass in `tests/lift.test.js` (two stops, three stops turning round, calling, reset).
- Camera never inside anything (`rig.js`): after easing, `keepClear()` casts the line of sight plus four rays to a 0.25 m box round the camera against drawn, opaque, unfaded meshes (not `sign_`, `col_`, `light_`, `glow_` ...) of placements, vehicles and people whose bounding sphere is in reach (gathered once, lazily), plus the old physics ray; the camera is pulled in at once (`pullIn`, margin 0.2, min 0.6), let out by the normal easing; when blocked even at 0.6 the pitch rises (`lift`) and eases back after. Near plane 0.05. Pure `pullIn`, `turnTime` tested in `tests/rig.test.js` (2 pass).
- Begin, coming back from the title (`flow.js` `comeBack`, state `return`): title hides, `rig.flyTo` round the planet at title distance to straight above the cat (`turnTime`: 0.8 to 1.6 s), `ui.pin({ anchor })` pulses a hand-drawn amber ring for 0.9 s (`.pin` in `ui.css`, `ui.unpin()`), then `rig.setMode(follow|interior, { blend: 1.6 })` dives and `play()` runs at 80% of the dive. Any key or click after 0.25 s skips to `play({ blend: 0.5 })`. Coming out of `title` mode the follow camera now looks along the cat's heading. The first Begin (intro) is unchanged.

## Next

- Nothing. Not seen in the browser (agents may not run it): the come-back spin, the pin and the occlusion pull-in want one look by the lead.

## Gotchas

- `flow.js` already had `app.dogs?.reset()` and `app.props?.reset()` in start-over (added by the lead): kept.
- A lift point only takes focus when the cat is in the same room zone as the point (`interactions.js`). In the site, the cat waiting at a closed gate must be in the room zone the `pt_hoist_<i>` falls in, or it cannot call the cabin.
- `tests/vehicles.test.js` (car_a) fails at the time of writing: another task's model in flight, not this task.

## Needs from others

- (none)

## Checked

Independent check, read-only (no fixes were needed):
- Read the full diffs of lift.js, flow.js, rig.js, buildings.js, ui.js, ui.css. `npx vitest run tests/lift.test.js tests/rig.test.js`: 9 pass.
- Names agree with `_wave3.md`: `lift_cabin`, `stops`, `lift_gate_<i>`, `width`, kind `lift`, point id trailing digit = stop (home `lift_0/1`, site `pt_hoist_<i>`); a point resolves its lift by `pt.placement` (set in interactions.js); `flow.lifts` replaces `flow.lift` and nothing else in src used the old name.
- Traced: reset() cancels in-flight trips (trip counter), start-over resets every lift; skip/start-over during the come-back bumps `run` so the pending flyTo/pin/dive code returns; ui.unpin resolves the pin promise; no per-frame allocation in the camera test (scratch vectors, `near`/`_hits` reused; occluders gathered once, after people and traffic exist); room-floor logic leaves home at 1.
- Still open: the come-back spin/pin/dive and the camera pull-in have not been seen in a browser; the site's `pt_hoist_<i>` must fall in the room zone the cat waits in (site task).
