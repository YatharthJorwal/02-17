# traffic (code)

Brief: `docs/progress/_wave2.md` section "traffic (code)".

## State
DONE (not yet seen in the page: the lead wires it)

## Done
- Pure core `src/life/fleet.js`: `createFleet(TRAFFIC, radius)`, `idm`, `roadFrame`, `project`, `lanePose`, `IDM` constants.
- Shell `src/life/traffic.js`: `createTraffic(app, TRAFFIC)` -> `{ vehicles[], blockers[], fixedUpdate(dt), update(dt, alpha), reset() }`.
- Content `src/content/traffic.js`: 2 lanes, 6 vehicles (2 car_a, car_b, car_c, 2 auto_run), footprints per type.
- `tests/traffic.test.js`: 9 tests (lone car speed, follower gap 5 min, whole fleet 5 min no overlap, obstacle stop/restart, cat beside -> dead stop + one honk, other lane / high ignored, wrap, reset, lane geometry and keep-left). `npm test` 27/27, `npm run build` ok.
- Shell smoke-run in node with a stub app and placeholders: places on the sphere, cat on the centre line stops both lanes, one honk each.

## Next
- Lead: wire into main.js (below), look at it in the page, tune lon/temper/paint.

## How to wire (src/main.js)
1. `import { createTraffic } from './life/traffic.js';` and `import { TRAFFIC } from './content/traffic.js';`
2. Load the models: `const names = [...new Set([...LAYOUT.map((e) => e.asset), ...TRAFFIC.fleet.map((v) => v.asset), 'cat'])];` (missing ones fall back to a box).
3. After `app.cat = createCat(app);`: `app.traffic = createTraffic(app, TRAFFIC);` (it reads `app.cat.walker` every step; it works without a cat too).
4. Fixed step, after `app.flow?.fixedUpdate(dt);` and before `app.physics.step(dt);`: `app.traffic.fixedUpdate(dt);`
5. Frame, after `app.cat.update(dt, alpha);`: `app.traffic.update(dt, alpha);` (alpha is optional; without it cars step at 60 Hz).
6. Start over: call `app.traffic.reset()` wherever the flow resets props.
- Assumes: `app.render.adopt(root, parts, { paint })` repaints `paint_body` per call (until it does, every car of one model shares a colour; placeholders are coloured directly); `app.physics.addMover` returns the Rapier body; `app.audio.play('horn')`.
- People: push `() => worldPointOrNull` onto `app.traffic.blockers` while on the carriageway.

## Gotchas
- `physics.addMover` only moves translation ("movers never turn"): the shell calls `body.setRotation` itself every fixed step.
- Lane s grows in each lane's own direction of travel (westbound s grows westward), so the IDM code is the same for both. Start positions are longitudes, so they survive the radius change.
- Keep left: eastbound lateral -1.2 (south), westbound +1.2 (north). Lane corridor half-width 1.25, so the cat on the centre line blocks both lanes.
- The cat stops a car when in its lane ahead within 30 m, or within 1.3 m of it on any side; above 2.5 m height it is ignored. A cat sitting on a roof stops that car (it then honks once).
- A stopped car's negative acceleration is zeroed so it pulls away at once when the way clears (otherwise the jerk limit holds it ~3 s).
- Body tilt sets `body.rotation.x`; assumes the GLB `body` node has no rotation of its own.
- Wheel radius = half the wheel node's bounding-box height (fallback 0.3).
