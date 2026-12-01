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

**The second pass is built and played in the engine (2026-12-01, evening). Nothing of it is committed yet.** The owner played the test version and sent twelve notes (`DECISIONS.md` 43) plus the fan (44); all of them are in.

### What the second pass added

- **Planet**: radius 34 m. 34 row buildings on the main street, each with its own wall colour and its own shop name or house number, from eight building models (three new). A back lane, a water tower, a temple with a bell, a paan kiosk, a milk booth, 25 scattered trees. 275 placements.
- **Garden** (lat -48, lon 0): gate, railing, fountain, chhatri, flowerbeds, benches, lamps. **Playground** (lat 45, lon 180): gate, railing, swing, slide, seesaw, roundabout, football, penguin bin. Grass, sand and paths are painted by the ground shader.
- **Weekly mandi** on the cross street over the north pole: two gates with a banner, 14 stalls with their own tarps and price slates, two carts, sacks, baskets, strings of bulbs, barricades.
- **Traffic**: six vehicles (three cars, a tempo, two autos) drive the main street as a ring, keep their distance, stop for the cat and honk. Parked autos, scooters, bikes and cycles; the two-wheelers can be knocked over.
- **People**: fourteen (chaiwala and two customers, the watchman on the bench by his door, walkers, market women, a snack seller, a child running round the fountain, a grandfather, a sleeper, a sweeper). They talk in small speech bubbles, some react when the cat comes near or meows, and each can be poked.
- **Room**: the cat looks at the bedside clock, then says "02:17..."; bowl (eat three times, empty, pour from the bag); fan on and off; more lines for the window and the monitor.
- **Street**: lamps go out for a moment when poked; seven arrow boards that fall over; the temple bell rings.
- **HUD**: meow button, show-controls button (the hints hide themselves after 12 s).
- **Look and speed**: walls and roofs are rubbed out in pencil strokes instead of popping; one mesh per model node and nothing drawn behind the planet (about 770 draw calls on the title screen, 60 to 220 on the street).

### Checked by playing it in the browser (lead, 2026-12-01)

Driven with `__app.debug` in the hidden pane and looked at in screenshots:

- Title planet; Begin: dive to his building, the room opens, the cat looks at the clock and says "02:17...".
- Room: clock line, bowl (eat, empty, pour, labels change), fan (label and lines).
- Street: the tapri with its three people, a walker greeting the cat and answering a poke, a lamp poked ("Street light", a line, a buzz), an arrow board knocked flat by running into it.
- A car slows and stops 3.3 m behind the cat standing in its lane.
- Garden, playground and mandi each walked into and looked at; the mandi banner and bulb strings seen from a free camera.
- Props: nothing moves by itself for 6 s after loading; a knocked board stays down; Start over puts everything back.
- Meow button, controls button, Start over, no console errors or shader warnings. `npm test` 39 of 39, `npm run build` passes.

### Not checked

- **Nobody has played it with real keys and a visible window.** Frame rate, the feel of the street with traffic, the fade of the walls in motion, speech-bubble timing and all sound are unjudged.
- The honk itself (the car stopped; the test ended as its wait reached 2.5 s), the temple bell, the swing, seesaw and roundabout being pushed, the cat jumping on stalls.
- Walking into and out of his building in play (the fade was seen only in the dive from the title).
- People were looked at in four places; the grandfather, sleeper, sweeper and snack seller only from far away.
- Phone and touch: not built.

### Known rough edges

- One arrow board is nudged 7 cm by something in the first seconds (probably a walker).
- A knocked arrow board rolls on its round base for a while before it rests.
- The cat can walk under a barricade without moving it (only its feet and bar are solid).
- The follow camera does not swing behind the cat after a teleport; in play it does.
- The intro takes about 35 seconds if no key is pressed (any key or click skips a line).
- The JS bundle is 5 MB (1.87 MB gzipped), mostly Rapier's wasm inside the compat build.
- The monitor text in the room is small at the dollhouse camera distance.

### Testing in a hidden pane

When the browser pane is hidden the page runs at about one frame a second and CSS transitions do not advance. Drive the game by hand instead: `await __app.debug.run(seconds)`, `await __app.debug.walkTo(__app.debug.at('home', x, y, z))`, `__app.debug.teleport('street')`, `__app.input.simulate('interact', true)`. Cards close on a real `keydown` Escape. Wait a second before a screenshot. Do not teleport to `lift_0` while the cabin is upstairs: the cat lands in the empty shaft behind a closed gate.

### Findings that change the contract

- **Messenger has no physics engine and no interiors.** Our Rapier walker and dollhouse cut-away are our own design, proven by tests.
- **Rapier's own autostep is unreliable.** The walker steps up by hand. Keep stair risers at 0.18 m or less; prefer ramp colliders.
- **Rapier's character controller cannot walk on a kinematic body** (it cancels its own slide there). The lift cabin is a fixed body that is teleported: `physics.addMover`. See `docs/research/physics-proto.md` quirk 11.
- **A building's door sits about 0.35 m above the street**, because the ground curves away under a flat floor. Every open door needs a stoop of two risers or a ramp.
- **Lift:** lock input and move the walker with the cabin.
- **Props on the bare planet never go to sleep by themselves**, and their speed never drops (they shiver a few millimetres on their one point of contact). `physics.js` puts a prop to sleep when it has stayed in one place for 30 steps, and every prop starts asleep.
- **Rapier wakes a body when a collider is attached to it**, so a new body cannot be put to sleep before the first step.
- **A box on a ball collider has one contact point.** That is why props shiver; it is not a bug in the models.
- **A zone as thin as a keyboard must be tested against the cat's paws**, not its centre (the centre is 0.17 m above the floor).
- **Axis mapping confirmed:** Blender −Y (front) becomes three.js +Z. Custom properties arrive in `userData`.

### Still left out

The DKCC property, the metro loop, interiors other than his building (rule 13: a third of the buildings explorable), socials signs, phone support, real recorded audio, the real sports car under the cover.

## Done

- Direction agreed with the owner (`RULES.md`, `DECISIONS.md`). Context docs and all research written, including `docs/research/trafficsim.md` (the owner's TrafficSim).
- `CONTRACT.md` is draft 4: section 8 is the second pass, 8.9 is what was built.
- `src/content/`: `layout.js`, `details.js` (no phone number anywhere), `thoughts.js`, `signs.js`, `traffic.js`, `people.js`.
- **All models**, each from its own script in `tools/blender/`; every task log in `docs/progress/` is marked DONE.
- **Engine**: `src/core`, `src/world`, `src/cat`, `src/camera`, `src/render`, `src/ui`, `src/audio`, `src/game` (flow, lift, bowl, fan, easter egg), `src/life` (fleet, traffic, people, person).
- The first test version is commit `aaa0854`. The second pass is in the working tree, not committed.

## In flight

Nothing. No agents are running.

## Next

1. **Commit the second pass** when the owner says so.
2. **The owner plays it** with real keys and says what feels right and wrong.
3. Then: the design doc and the plan for the real version (DKCC, interiors, the real car, phone support).
4. Small things that can be done any time: split the bundle, a quicker intro, the rough edges above.

## Open questions for the owner

- The "about" card text in `src/content/details.js` is Claude's draft. The owner should rewrite it in his own words.
- Workflows (many agents under one script) were refused by the permission system; a permission rule for the Workflow tool is needed if he wants them used.
