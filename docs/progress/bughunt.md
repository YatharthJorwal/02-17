# bughunt (wave 3 bug fixes)

State: DONE

## Done
All 14 findings were real and are fixed (log below). `npx vitest run`: 18 files, 184 tests green.

## Next
- Look in the browser (not allowed in this task): glass at the sweet-shop counter and the villa (ink through glass), the back lanes lane_n / lane_s all the way round (no seam; the GLSL was not compiled here), a hoist ride pressed from the slab lip, Esc then Begin at once.
- Needs from others: docs/CONTRACT.md line 385 still says lanes at -1.4 (eastbound) and +1.4 (westbound); it is now +1.4 eastbound, -1.4 westbound.

## Gotchas
- tween killAll resolves every awaited promise: any handler that awaits a tween must check `run` after it.
- Antiparallel vectors: never lerp a facing; turn it about up (people.js turnToward).

### Log
- Pre-existing red: tests/props-game.test.js milk test had no `physics` in its fake app after the lead's raycast change. Added `physics.raycast: () => null` to the fake.
- 1 flow/rig (Begin soon after Esc): REAL, confirmed with a failing test. Fix in src/camera/rig.js: blend fades (setMode blend, release) go through `fadeOut`, which tweens a proxy and only writes rig.blend while its flight is current. Test in tests/rig.test.js.
- 2 lift (hoist ride from the slab lip): REAL (lift.js kept the raw offset; the empty cabin has no footprint). Fix in src/game/lift.js: on a carried ride the cat's offset, in the building's frame, is clamped to 0.4 m of the cabin centre and the cat is put there before the gate shuts; the ride uses that frame. `lift.carrying` replaces `moving.offset` in reset(), since the walker is now locked before the gate slides. Test in tests/lift.test.js.
- 3 flow (bubble over the title after Esc): REAL by trace (killAll resolves awaited tweens). Fix: thought and bowl handlers in flow.js snapshot `run` and stop after their await if it moved. No flow test harness exists; not tested.
- 4 flow (bell frozen tilted): REAL by trace. Fix: the swing tween's promise sets bell.rotation.x = 0 when it resolves (end or killAll).
- 5 easteregg (card lost if not in play 2.6 s after solving): REAL. Fix: no setTimeout; update() checks game time each frame and calls onSolved until it does not return false (flow returns false outside play); reset() clears it. Not tested (createScreen needs a canvas).
- 6 flow (label gone after a card closes): REAL. Fix: openCard re-shows the label of the focused point after the card closes, in play.
- 7 people (open-path walkers moonwalk ~2 s): REAL (lerp of an exactly opposite vector stays on the line). Fix: new pure `turnToward` in src/life/people.js turns facing about the up axis; fixedUpdate uses it. They now turn round during the end pause. Test in tests/people.test.js.
- 8 people (cat high above blocks a walker): REAL. Fix: catInWay returns false when the cat is more than TOO_HIGH = 1.2 m above/below the walker's feet. Test extended.
- 9 toon (glass writes blend garbage into the ink info buffer): REAL by trace (one blendFunc for both draw buffers; SRC_ALPHA of target 1 is gInfo.w = metres, unclamped on half float). Fix in src/render/toon.js: materials with opacity < 1 get define SEE_THROUGH and write gInfo = vec4(0), which blends to the destination unchanged, so the ink of what is behind the glass stays. Not seen in a browser (not allowed this task); needs a look at the sweet-shop counter and the villa glass.
- 10 toon (ring lane paving seam): REAL. Fix in src/render/toon.js: a global `ring` (lap length) set in the ring-road branch; `fit` snaps the slab length, the darker squares' cell and the drain's 2.6 m repeat to a whole number per lap, `wrap` takes cell indices modulo that number. Non-ring patches are unchanged (ring = 0). GLSL not compiled here: needs a look in the browser (lane_n, lane_s).
- 11 traffic (drives on the right): REAL (forward x up is the driver's right; tests/traffic.test.js named up x forward "right"). Fix: src/content/traffic.js east +1.4, west -1.4; the parked motor vehicles in src/content/layout.js (car_cover, autos, scooters, bikes) have their headings negated (north side faces east, south side west; the angle to the kerb kept). Cycles left as they were. tests/traffic.test.js now uses forward x up.
- 12 dogs (mitti sunk in the sand): REAL. src/content/dogs.js y 0.33 -> 0.6.
- 13 layout (garden arrow points away): REAL. arrow_garden moved to mainS(2.6, 4.2), east of gali_s0.
- 14 layout (auto_3 paint_body): REAL. Repainted auto_green (#2b6b3c) instead.
