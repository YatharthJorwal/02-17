# people (code)

## State
DONE (first draft; joint signs to confirm when person.glb lands)

## Done
- `src/life/person.js`: the puppet. `createPerson(byName)` -> `{ setLook(look), pose(name), play(gesture), look: { yaw, pitch }, busy, update(dt, { walked }) }`. `JOINTS` (named angle -> node, axis, sign) is the one table to flip if the model disagrees. `POSES`, `GESTURES` are plain data; `anglesAt()` is pure. A missing node is skipped.
- `src/life/people.js`: `createPeople(app, PEOPLE)` -> `{ list[], fixedUpdate(dt), update(dt), reset(), nearest(world, maxDist) }`. Pure core exported: `walkStops`, `createWalk`, `stepWalk`, `walkAt`, `catInWay`, `shouldReact`, `freshMemory`.
- `src/content/people.js`: 14 people (tapri x3, watchman, 3 street walkers of which `auntie_bag` crosses the street, 2 women + snack seller at the north pole, child walker + grandfather in the south park, sleeper at lat 45 lon 180, sweeper).
- `tests/people.test.js`: 12 tests (loop returns to start, pauses, open path, stops for the cat, reaction once + cooldown, poke, hysteresis, pose tables name only contract joints, finite angles, content valid). `npm test` 39/39; `npm run build` builds.
- Smoke-ran the shell in node with a fake app (placeholder figures, speech, blockers): no throws.

## Wiring (for the lead, src/main.js)
1. `import { createPeople } from './life/people.js';` and `import { PEOPLE } from './content/people.js';`
2. Add `'person'` to the `names` passed to `loadAssets`.
3. After `app.interactions = createInteractions(app);`: `app.people = createPeople(app, PEOPLE);` (needs scene, render, physics, planet, interactions; `app.cat` and `app.traffic` are read lazily each frame).
4. `onFixed`: `app.people.fixedUpdate(dt);` after `app.flow?.fixedUpdate(dt)` / traffic, before `app.physics.step(dt)`.
5. `onFrame`: `app.people.update(dt);` after `app.cat.update(dt, alpha)` / traffic.
6. Start over: `app.people.reset()`.

## What it assumes
- `app.render.adopt(root, parts, { paint })` repaints per instance: toonFor caches materials by name, so adopt must clone before painting or every person shares one colour.
- `app.ui.speech(id, { text, anchor, seconds })` (optional-chained). `app.traffic.blockers` is an array of functions returning a world position (optional-chained).
- Points: one `{ id: 'person_<id>', kind: 'person', label, radius 1.3, world, room: null, node }` per person pushed onto `app.interactions.points`. Poke = `point:activate` on that point (no `interactions.on('person')` handler needed; flow may add one for a label/sound).
- Events: listens to `cat:meow`, `point:activate`; emits `person:react { id, kind }`. Reactions only while `app.cat.mode === 'play'`.
- `PLANET_RADIUS` and `ROADS[0]` imported from layout.js, never hard-coded.

## Next
- When person.glb lands: check each `JOINTS` sign (shoulder forward, knee back, head yaw toward the cat) and the sit `drop` (-0.42 = thigh length) against the model.
- Lead: place people against the final layout.

## Gotchas
- Walkers step round nothing: `walk_uncle` passes `cone_2` (lat 4.1 lon -9.2). Move the path or the cone.
- Each person has one 0.4 x 1.6 x 0.4 box (scaled for a child) via `addMover` on a helper node; movers only slide, so people.js sets walkers' body rotation every fixed step. Sitters and sleepers keep the standing-height box.
- `at` is the feet: a sitter's hips land a thigh's length behind it. Tapri bench sitter is at x 2.45 facing +x (bench centre x 2.05).
- The placeholder (two toon boxes) does not animate: it has no joint nodes.
- The two market women are 1.2 degrees of latitude apart near the pole (0.7 m at R 34), facing each other.
