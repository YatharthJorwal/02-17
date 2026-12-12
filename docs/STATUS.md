# Status

**12 December 2026, construction elevator.** The elevator now keeps the regular angled construction view. Mitti sleeps outside the yard. See [the world review](progress/world-review.md).

**12 December, follow-up complete locally.** See [the follow-up log](progress/world-review.md) and section 11 of CONTRACT.md. 200 tests and production build passed. Seven galis, revised pole and lift cameras, new villa steps, corrected seats and animated wading water. Include src/game/pool.js and the rebuilt GLBs when publishing. Remote and public site unchanged.

**12 December 2026, local world update complete.** Start with [the world review](progress/world-review.md) and section 10 of CONTRACT.md. The game includes 18 added houses, three milk cycles, Fish Stop, 41 people, new dialogue and camera, villa, seating and construction fixes. All 193 tests and the production build passed. GitHub main at 08f0fc8 is the pre-edit restore point. Local changes include new untracked models, source, tests and logs. No deployment.

2026-12-12: Local desktop fixes for keyboard controls, startup recovery and hint overlap. See docs/progress/desktop-bug-review.md. 188 tests passed.

Keep this current. A fresh session must be able to continue from this file alone.

## Budget mode (owner, 2026-12-01)

The owner is short on usage. Spend carefully:

- Few agents at a time, cheaper models for reading and mechanical work.
- Every task has a brief and a progress log in `docs/progress/<task>.md`. Agents update it after each milestone, because a usage limit can cut them off at any moment.
- This file is updated whenever a step lands.
- **The owner said "Continue" on 2026-12-01 (afternoon), in the session "Site idea".** That session is the lead and runs the build. Other sessions: do not start agents for it.

## How to continue

1. **The third pass is committed and pushed (2026-12-02): read "Third pass" below first** (what it added, what was checked, what was not). "Where we are" describes the second pass, the state before it. No agent or workflow is running; nothing is half done.
2. To see it: `npm run dev -- --port 5217`, open `http://localhost:5217/` (add `?skip` to start in the room, `?debug` for collider lines, `?noink` to drop the outlines).
3. For any task with a `docs/progress/<task>.md` that is not marked DONE, start one agent with the prompt: *"Continue the task in `docs/progress/<task>.md`. Read it first; keep its Done and Next sections current after each milestone."*
4. Before launching agents, check that no other session is already running them: a "stopped" notice in a forked session does not mean the original session's run has stopped.

## Where we are

**The second pass is built, committed, pushed and live at https://yatharthwebs.site/02-17/ (2026-12-01, evening).** The owner played the test version and sent twelve notes (`DECISIONS.md` 43) plus the fan (44); all of them are in.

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

The metro loop, interiors other than his building (rule 13: a third of the buildings explorable), socials signs, phone support, real recorded audio, the real sports car under the cover.

## Done

- Direction agreed with the owner (`RULES.md`, `DECISIONS.md`). Context docs and all research written, including `docs/research/trafficsim.md` (the owner's TrafficSim).
- `CONTRACT.md` is draft 5: section 8 is the second pass, section 9 the third, both as built.
- `src/content/`: `layout.js`, `details.js` (no phone number anywhere), `thoughts.js`, `signs.js`, `traffic.js`, `people.js`.
- **All models**, each from its own script in `tools/blender/`; every task log in `docs/progress/` is marked DONE.
- **Engine**: `src/core`, `src/world`, `src/cat`, `src/camera`, `src/render`, `src/ui`, `src/audio`, `src/game` (flow, lift, bowl, fan, easter egg), `src/life` (fleet, traffic, people, person).
- Git: `main` on `github.com/YatharthJorwal/02-17` holds the test version, the second pass and a loader retry. History was rewritten once to drop co-author lines; **the owner wants no `Co-Authored-By` line on commits here.**
- **Deploy**: `.github/workflows/deploy.yml` tests, builds and publishes `dist` to GitHub Pages on every push to `main`. The repo's Pages source is "GitHub Actions" (it was "deploy from branch", which served the unbuilt source and a blank page). The live title screen was loaded and all 62 models answered; play past the title was not tried on the live site.
- `core/assets.js` tries a model a second time when its download fails (the host answered 503 once for one model).

## Third pass

**Third pass (2026-12-01 night to 2026-12-02). Built, played in the browser by the lead, committed and pushed to `main` on 2026-12-02 on the owner's word ("push after updating docs and handoff").** The owner's notes are `DECISIONS.md` 57 to 67; Claude's choices in it are 58 to 64 and 68 to 75. The shared brief is `docs/progress/_wave3.md`; every task has its log in `docs/progress/`.

### What the third pass added

- **Planet**: radius 28 m (a lap of the street is 176 m). 403 placements. Ten galis between the row buildings lead to a back lane on each side (ring roads painted by the ground shader), with uneven paving, clotheslines that sway, gali lamps, charpais, parked cycles, drums and dustbins.
- **Villa** (the DKCC property): two floors, stair, study, bedroom, deck, pool, pergola, loungers, wall and gate; a DKCC sign that opens a card with the link to dkcc-pvt-ltd.netlify.app. Rebuilt in our own style: nothing from `Downloads/DKCC/site2` is in the repo.
- **Construction site**: a three-level concrete frame with a hoist the cat rides (ground, first floor, roof deck), two workers, a contractor's board naming DKCC, and plots with sand, gravel, cement bags, bricks, a mixer, rebar.
- **People**: 33, none repeated, always there (walkers go round for ever). **Dogs**: 7 asleep in the galis; sniff one and it thumps its tail and says something. People no longer react through walls. The sweeper has her broom; the old man's legs are fixed (a seated skirt).
- **Things the cat sets off**: perches (benches, charpais, loungers, the villa sofa and bed, the PC case), bushes that rustle, a basket that tips and spills its lemons, a cycle whose milk spills into a puddle that can be looked at, a car that carries the cat on its roof, a halwai who shoos the cat from his counter and kadhai.
- **Heavy things**: the desk chair only slides; dustbin and penguin bin 45 kg; scooter and bike fixed; the cat's push is capped at 25 kg.
- **Camera**: tests against what is drawn and pulls in or rises instead of going inside walls, awnings and roofs.
- **Begin** (coming back from the title): the planet turns to the cat, a pin pulses on it, the camera dives. More and louder meows.
- **Tools**: `node tools/lint_models.mjs` (floaters, gaps, z-fights, doors; report in `docs/progress/lint.md`), `node tools/map.mjs --png` (the town from above), `tests/layout.test.js` (overlaps, the carriageway, walkers clear of everything).

### Checked by playing it (lead, 2026-12-02, scripted in the browser pane)

- Boots with no console error. Room, lift, front door, stoop, street. Start over from a perch: intro runs, everything is put back, input and interactions come back.
- Hoist: ground to first floor to roof deck and onto each slab. Villa: in at the front, living, dining, up the stair, study, bedroom, deck, back down and out. DKCC sign, card and link.
- After the bug fixes: traffic keeps left; pressing the hoist from the slab puts the cat in the cage; a card's label comes back when it closes; Begin half a second after Esc still spins, pins and dives; a walker turns round at the end of its path; glass (sweet-shop counter, villa) and the back-lane paving draw cleanly; Mitti lies on the sand pile.
- Dog greeting, bench perch, PC-case perch from the floor, heavy bins, fixed scooter and bike, chair slides 0.4 m and never tilts, basket tips and all seven lemons roll out, cycle falls and the puddle lies on the paving under it, riding a car, sweet-shop guard, people silent through walls, bush rustle, Begin spin with pin and dive.
- 240 simulated seconds with the cat left in bed: no prop falls over and no milk spills by itself (it did before decision 70).
- Draw calls a frame at 1280 x 800: room 318, street 185, mandi 165, villa 130, site 274, title 1375 (about a million triangles on the title).

### Not checked

- **Nobody has played it with real keys and a visible window**, and no sound has been heard (meows, woof, splash, rustle, hoist).
- Frame rate on a real GPU; the title's 1375 draw calls are the heaviest view.
- Hanging clothes swaying, by eye. The mandi's covered stalls and new people only from scripted positions.
- The live site (https://yatharthwebs.site/02-17/) after this push: the deploy was started by the push; play past the title there has not been tried.

### Known rough edges (third pass)

- The camera can still be inside a person or a stall for a moment at its shortest distance in a tight gali (5 of 295 samples).
- A cat that jumps can clear the villa's deck rail and the site's kerbs (they stop walking and running).
- A knocked arrow board slides upright on its square foot instead of falling.
- Gali cycles settle a few centimetres when a walker first passes them.
- The villa guard stands (no chair was placed for him).

### How it was built, and where the notes are

- Three workflows: wave A (eleven model and code tasks, each checked), wave B (`layout3.md`, `cast.md`, seven `lintfix_*.md`), wave C (villa, site and basket walk tests; four reviewers; `bughunt.md`: 14 findings, all real, all fixed; `contract.md`). Every log in `docs/progress/` is marked DONE. Agents ran on Opus and Sonnet (decision 67).
- **`npx vitest run`: 184 of 184 in 18 files. `npm run build` passes** (JS 5.1 MB, 1.89 MB gzipped). Both run on 2026-12-02 after the last change.
- `CONTRACT.md` is draft 5: section 9 is the third pass as built.
- One commit on `main` holds the whole pass: `src/`, `tests/`, `tools/`, `public/models/` (rebuilt and new GLBs), `docs/`. No co-author line (the owner's rule).

## Next

0. **The owner plays the third pass** (live, or `npm run dev -- --port 5217`) with real keys and sound, and sends notes. Start from "Not checked" and "Known rough edges (third pass)" above.
1. The DKCC property is on the map now (the villa, third pass).
2. **The owner plays it** with real keys and says what feels right and wrong.
3. Then: the design doc and the plan for the real version (DKCC, interiors, the real car, phone support).
4. Small things that can be done any time: split the bundle, a quicker intro, the rough edges above.

## Open questions for the owner

- The "about" card text in `src/content/details.js` is Claude's draft. The owner should rewrite it in his own words.
- The site's board and the villa's sign both name DKCC; the villa's card text in `src/content/details.js` (`dkcc`) is Claude's draft.
