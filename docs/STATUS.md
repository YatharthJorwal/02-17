# Status

Keep this current. A fresh session must be able to continue from this file alone.

## Budget mode (owner, 2026-12-01)

The owner is short on usage. Spend carefully:

- Few agents at a time, cheaper models for reading and mechanical work.
- Every task has a brief and a progress log in `docs/progress/<task>.md`. Agents update it after each milestone, because a usage limit can cut them off at any moment.
- This file is updated whenever a step lands.
- **The owner said "Continue" on 2026-12-01 (afternoon), in the session "Site idea".** That session is the lead and runs the build. Other sessions: do not start agents for it.

## How to continue

1. Read "Where we are" and "Next" below. No agents are running and none are needed for the next step.
2. To see it: `npm run dev -- --port 5217`, open `http://localhost:5217/` (add `?skip` to start in the room, `?debug` for collider lines, `?noink` to drop the outlines).
3. For any task with a `docs/progress/<task>.md` that is not marked DONE, start one agent with the prompt: *"Continue the task in `docs/progress/<task>.md`. Read it first; keep its Done and Next sections current after each milestone."*
4. Before launching agents, check that no other session is already running them: a "stopped" notice in a forked session does not mean the original session's run has stopped.

## Where we are

**The test version is playable from start to end (2026-12-01).** It is a throwaway slice to judge look and feel. The full design doc and plan come after the owner has played it. Nothing is running. `npm test`: 18 pass. `npm run build`: builds.

### The slice covers

Loading clock → title globe → Begin → zoom into the room → cat's thought bubble → explore the room (keyboard easter egg, Detent keyboard, window) → door → hallway → lift → front door → street with the chai tapri (Auren glasses), a covered car (Pagani), a post box (email), an auto rickshaw, street lamps, knockable props → back button (the clock, top left) and Start over.

### Checked by playing it in the browser (lead, 2026-12-01)

Each of these was driven with `__app.debug` and looked at in a screenshot:

- Loading clock counts up, title shows the planet with the number plates, Begin and Start over.
- Begin: dive to the building, through the wall to the bed, the cat wakes, five thought lines, then play.
- Room: cut-away dollhouse view. "Look outside" at the window flies the camera out and shows the lane behind the building.
- Walk: bed → room door → first-floor hall → lift (rides down, gates fold) → ground-floor hall → front door → stoop → street. The camera goes from the dollhouse view to a follow camera behind the cat.
- Cards open and close: the human in bed (about), keyboard (Detent), post box (email), glasses at the tapri (Auren), car cover (Pagani), and the terminal card after the cat types `sudo hire yatharth` by walking on the keyboard.
- A cone is knocked over by running into it. Start over puts props, the lift and the cat back.
- The clock in the corner goes back to the title; Begin then resumes where the cat was. The sound button mutes.

### Not checked

- **Nobody has played it with real keys and a visible window.** The browser pane was hidden during testing, so frame rate, the feel of walking and jumping, the camera drag, the timing of animations and all CSS transitions were never seen moving. Sound was never heard.
- Phone and touch: not built.
- Only the `cat` previews were viewed as renders; every other model was looked at inside the engine only.
- The auto rickshaw, the tree with the diya and most filler buildings were only seen in passing.
### Known rough edges

- The planet looks sparse on the title screen (one street, one cross street, a back lane).
- The intro takes about 35 seconds if no key is pressed (any key or click skips a line).
- The JS bundle is 5 MB (1.85 MB gzipped), mostly Rapier's wasm inside the compat build. Split it later.
- The monitor text in the room is small at the dollhouse camera distance.
- Walking under the tapri roof from the far side pulls the follow camera in close.

### Testing in a hidden pane

When the browser pane is hidden the page runs at about one frame a second and CSS transitions do not advance. Drive the game by hand instead: `await __app.debug.run(seconds)`, `await __app.debug.walkTo(__app.debug.at('home', x, y, z))`, `__app.debug.teleport('street')`, `__app.input.simulate('interact', true)`. Cards close on a real `keydown` Escape. Wait a second before a screenshot. Do not teleport to `lift_0` while the cabin is upstairs: the cat lands in the empty shaft behind a closed gate.

### Findings that change the contract

- **Messenger has no physics engine and no interiors.** Our Rapier walker and dollhouse cut-away are our own design, proven by tests.
- **Rapier's own autostep is unreliable.** The walker steps up by hand. Keep stair risers at 0.18 m or less; prefer ramp colliders.
- **Rapier's character controller cannot walk on a kinematic body** (it cancels its own slide there). The lift cabin is a fixed body that is teleported: `physics.addMover`. See `docs/research/physics-proto.md` quirk 11.
- **A building's door sits about 0.35 m above the street**, because the ground curves away under a flat floor. Every open door needs a stoop of two risers or a ramp.
- **Lift:** lock input and move the walker with the cabin.
- **Props on the bare planet never go to sleep by themselves**; `physics.js` puts them to sleep after 30 quiet steps.
- **A zone as thin as a keyboard must be tested against the cat's paws**, not its centre (the centre is 0.17 m above the floor).
- **Axis mapping confirmed:** Blender −Y (front) becomes three.js +Z. Custom properties arrive in `userData`.

### Left out of the slice

The DKCC property, the metro loop, the other shops and houses, people to talk to, socials signs, phone support, real recorded audio.

## Done

- Direction agreed with the owner (`RULES.md`, `DECISIONS.md`). Context docs and all research written.
- `CONTRACT.md` is draft 3: APIs as built.
- `src/content/`: `layout.js`, `details.js` (no phone number anywhere), `thoughts.js`, `signs.js`.
- **All models**, each from its own script in `tools/blender/`: `cat`, `room`, `home`, `tapri`, `street_lamp`, `auto`, `car_cover`, `tree`, `postbox`, `pole`, `cone`, `crate`, `plastic_chair`, `dustbin`, `filler_a` to `filler_e`. Logs in `docs/progress/<name>.md`, all DONE.
- **Engine**: `src/core` (loop, input, tweens, assets), `src/world` (physics, planet, buildings cut-away, interactions), `src/cat` (walker, puppet, cat), `src/camera/rig.js`.
- **Look**: one toon shader with moonlight bands, hatching and light pools; ink outlines as a post pass; sky; ground with roads; painted signs.
- **UI, sound, flow**: number-plate clock (loading, title, back button), thought bubble, labels, cards, synthesised sound, lift, keyboard easter egg, intro, back, resume, start over.

## In flight

Nothing.

## Next

1. **The owner plays it** and says what feels right and wrong. Everything after this depends on that.
2. Then: the design doc and the plan for the real version (more of the mohalla, the DKCC property, the real sports car, more interiors, people, phone support).
3. Small things that can be done any time: split the bundle, make the title planet fuller, a quicker intro.

## Open questions for the owner

- Push to the GitHub remote, and when? (Git is not initialised yet.)
- The "about" card text in `src/content/details.js` is Claude's draft. The owner should rewrite it in his own words.
