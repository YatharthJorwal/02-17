# props (wave 3)

State: DONE

Brief: `docs/progress/_wave3.md`, section "props". Owns `src/world/physics.js`, `src/cat/walker.js`, `src/cat/cat.js`, `src/cat/puppet.js`, `src/game/props.js`, `tests/props.test.js`, `tests/props-game.test.js`, this file.

## Done

- **Weight** (`src/cat/walker.js`, `src/world/physics.js`, `tests/props.test.js`).
  - `pushImpulse(bodyMass, catMass, closing)` and `PUSH_LIMIT = 25` exported from `walker.js`. Rapier's own character pushing is switched off; the walker pushes by hand from the controller's collision list (`push()`), and gives nothing to a body of 25 kg or more.
  - `addDynamic` reads `slide: 1`: rotations locked, linear damping 6 (`SLIDE_DRAG`).
- **Perch.** `cat.perch(paws, heading)` and `cat.perched` in `cat.js` (0.4 s arc hop, walker off while seated, a move or jump key stands it up and emits `cat:stand`); `mode: 'sit'` pose in `puppet.js`. `props.js` registers `perch`: `pt_<id>` finds `spawn_<id>` in the point's own placement, heading = the spawn's local +Z (as `app.debug.teleport`), and turns interactions off (label hides) until `cat:stand`.
- **Bushes and clotheslines** in `props.js`: stepped 12 fps sway of `leaves` (else root's first child) / `clothes`, only within 25 m of the camera; a bush rustles (shake 0.5 s + `rustle`, at most every 0.4 s) when the moving cat is within 0.6 m of its origin.
- **Milk**: every `dyn_cycle*`; tipped past 55 degrees -> a toon disc on the sphere under `spawn_milk`, 0.05 -> 0.55 m over 2.5 s in 1/12 s steps, `splash` once, a `milk` point pushed onto `app.interactions.points`. `reset()` removes puddles and points and stills the leaves.
- Tests: `tests/props.test.js` (5) and `tests/props-game.test.js` (5: `tipped`, `puddleRadius`, `sway`, the perch handler and the spill on a fake app) pass.

## Next

(nothing)

## Gotchas

- **A prop the cat leans on used to sink into the planet.** `physics.step` puts a still prop to sleep by hand; `applyFieldGravity` then skips it and its last gravity force stays in its accumulator. A moving kinematic body (the cat) touching a sleeping body made Rapier integrate it by that stale force with no contacts solved. Fix: `rest(body)` in `physics.js` clears the forces before every `sleep()`. The 45 kg test catches it.
- The cat's kinematic ball never pushes by contact (the controller keeps a 0.01 m gap), so all pushing is `push()` in `walker.js`. A heavy prop is simply a wall to the cat; it can still jump on it.
- Measured, 2.5 s of pushing a 0.3 m box: 2.5 kg goes 1.3 m (walk) / 1.5 m (run); 12 kg 0.8 / 1.1; 24 kg 0.35 / 0.84; 25 kg and over 0. The `slide` 14 kg box: 0.9 m at a walk, 2.7 m at a run, 6 cm of coasting after a run.
- Perch turns `app.interactions` off and only `cat:stand` (a key) turns it back on. `cat.setMode`/`cat.place` stand the cat silently; whoever calls them (flow) owns interactions then.
- The puddle lies on the sphere (`field.surfacePoint`, 1.2 cm up), not on a collider: a cycle that falls on a raised floor would bury its puddle. None stand on one now.
- The milk point's kind/radius come from `DETAILS.milk` when the cast adds it, else `thought` / 1.2.
- Not seen in the browser (the brief forbids running it): the sit pose, the sway amplitudes (0.025 rad bushes, 0.06 clothes) and the puddle colour are untested by eye.

## Needs from others

(none)

## Checked

Read all diffs and props.js; ran props tests (10 pass). Verified APIs it relies on exist (interactions.on/points/setEnabled, field.upAt/surfacePoint, buildings.roomAt, planet.get, parts.spawns ids match pt ids, flow calls props.reset).
Fixed: clothes sway was gated on `asset` starting with `clothesline`, but clotheslines live inside building fillers; any placement with a `clothes` node now sways.
Open: nothing seen by eye; `cat.setMode`/`place` stand silently (flow re-enables interactions on play); a `clothes` node must be named so in a model (none yet).
