# people3 (wave 3, task "people")

State: DONE

Brief: `docs/progress/_wave3.md`, section "people". Owns `src/life/people.js`, `src/life/person.js`, `src/life/dogs.js`, `tests/people.test.js`, `tests/dogs.test.js`.

## Done

- people.js: `shouldReact` takes `seen` and `near`; the shell's `sees(p, cat)` (not into a building they are not in, Rapier ray head to cat against fixed colliders; people, dogs and `col_guard*` are see-through); `entry.near`; hidden (culled) people skip the puppet but keep walking; one shared `_sense`, no per-frame allocation. `placeAt` exported (dogs use it).
- person.js: `skirt_sit` swaps for `skirt` in `sit`/`sleep` (`SEATED`), new parts in `OPTIONAL`, `item_broom` aimed by hand in `sweep` (`sweep` extra), `lookKey(look)`.
- dogs.js: pure `DOG_POSES` / `dogPose(state, t)` (sleep, peek, alert, greet) and `stepDog(mem, sense)` (returns `woof` / `whine` / null); shell places with `placeAt`, `dog_<id>` point (`kind: "dog"`, "Sniff", 1.2), handler `interactions.on('dog')`, `col_dog` low box (0.4 x 0.28 x 0.75) via `addMover`, speech from `lines`, head looks at the cat when up, culled dogs skip, `reset()`. Placeholder: three toon boxes (body, head, tail).
- Tests: `npx vitest run tests/people.test.js tests/dogs.test.js` 37 pass.

## Next

- Nothing. Look at a real dog in the browser once `dog.glb` lands: the sleep curl reuses the cat's sleep angles (legs swung forward -1.35/-1.25, head nod 0.45, yaw 0.5, tail y 1.1); flip signs in `DOG_POSES` if the model disagrees.

## Gotchas

- `people.through` is the Set of collider handles sight passes through; dogs add theirs (dogs are created after people in main.js).
- A dog's body sinks by `sink` x the height of the top of `leg_fl` (body y + leg y): needs `leg_fl` to be a direct child of `body`, as the brief's tree says.
- Ears: `prick` rotates both about X (negative = up/back), `turnR` turns `ear_r` about Y. Tail: `tailY` curls, `thump` beats about Z.

## Needs from others

## Checked (independent check)

- Re-ran `npx vitest run tests/people.test.js tests/dogs.test.js`: 37 pass.
- Read the people.js diff, person.js broom/skirt_sit/lookKey, and dogs.js in full. Traced: `sees` (building id matches `buildings.current.building` and `owner.id`; Rapier `castRay` argument order; shared `_eye/_local` ray not reallocated; guard colliders and people/dog handles see-through), `_sense`/`_walked` reused (no per-frame allocation), culled people and dogs skip puppets, `reset()` returns dogs to sleep, `interactions.on('dog')` registered once, `cat:meow` listener once per module, missing dog.glb falls back to boxes, missing placement skipped.
- Fixed: nothing needed. Open: dog.glb not built, so sleep-curl signs untested on the real model. `app.dogs.reset()` is not called by anyone (main.js/flow.js are not this task's files).
