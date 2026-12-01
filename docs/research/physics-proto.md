# Physics proof: a cat walking on a tiny planet with flat-floored houses

Rapier (`@dimforge/rapier3d-compat` 0.21) kinematic character controller (KCC) on a planet of radius 40, three.js 0.187 for the maths. Proven by `npm test` (vitest, headless Node, 18 tests, about 0.7 s).

Code: `src/world/gravity.js`, `src/world/frame.js`, `src/cat/walker.js`. Tests: `tests/*.test.js`, shared scene builders in `tests/helpers.js`.

## Results

| Test | File | Result |
|---|---|---|
| a. gravity field | `tests/gravity.test.js` | radial outside, zone up inside, smoothstep blend continuous (< 1 mrad per mm), `zoneAt`, `removeZone` |
| b. frames | `tests/frame.test.js` | heading transported round a full great circle through both poles stays tangent and unit (error < 1e-6), returns to itself; `placeOnSphere` conventions |
| c. great circle | `tests/walker-sphere.test.js` | 252 m through both poles at 2.2 m/s in 1/60 s steps: worst radius error 0.0101 m (= the 0.01 offset), 0 airborne steps of 7266, no NaN, ends at the start |
| d. house | `tests/house.test.js` | street to floor through the door by steps and by ramp; up equals house up (< 0.5 deg); walls hold at run speed; jump onto the 0.75 m desk; cannot walk onto it; with no entrance the ~0.35 m door lip blocks |
| e. props | `tests/props.test.js` | 3 boxes (0.3 m, 2.7 kg) settle and drift < 1 cm over 3 s; a walked-into box moves > 0.3 m |
| f. lift | `tests/lift.test.js` | 3.2 m in 3 s: lock-and-carry lands exactly; naive riding also works (see Lift) |

## Final parameter values

Walker (`WALKER_DEFAULTS` in `src/cat/walker.js`): ball radius 0.16; walk 2.2 m/s, run 4.0; accel 26 m/s², decel 34, air control 0.4; walker gravity 20 m/s² (props use 9.81); jump apex 1.15 m (take-off speed 6.78 m/s); max fall 20 m/s; coyote 0.1 s; jump buffer 0.1 s; turn rate 14 rad/s; KCC offset 0.01; autostep 0.22 m with min width 0.12, dynamic bodies excluded; snap to ground 0.2; slope limit 50 deg (climb and slide); character mass 4 kg (for pushing).

Gravity zone: blend 0.6 m outside the faces, smoothstep weight. Test house zone: footprint plus 1.2 m apron, height -1.0 to 3.5 in house frame.

Fixed step 1/60 s, `world.timestep = 1/60`.

## Recommended fixed-step loop

```js
const DT = 1 / 60;
world.timestep = DT;
let acc = 0;
function frame(seconds) {
  acc = Math.min(acc + seconds, 0.25); // cap after tab switches
  while (acc >= DT) {
    applyFieldGravity(world.bodies, field, 9.81); // props: forces along -up
    moveLifts(DT);              // kinematic platforms: setNextKinematicTranslation (+ carry, see Lift)
    walker.update(DT, moveDir, { jump: jumpPressedThisStep, run }); // KCC, then setNextKinematicTranslation
    world.step();
    acc -= DT;
  }
  // render: interpolate the cat mesh between the last two walker.position values by acc / DT
}
```

Order matters: forces before `world.step()`; `walker.update` before `world.step()`, because it reads `body.translation()` and writes the next kinematic target. `jump` is an edge (true only in the step the key went down); the 0.1 s buffer covers a press between steps.

Colliders only become visible to queries (KCC, `castShape`) after one `world.step()` (or `world.updateSceneQueries()`).

## Rapier quirks met

1. **Controller up changes every frame.** `controller.setUp(up)` every step works; nothing is cached across calls. The walker transports its heading and commanded horizontal velocity by the shortest arc from last step's up to this step's (`refreshUp`), then re-projects onto the tangent plane. A ball collider has no orientation, so nothing else must rotate.
2. **`computedGrounded()` is too generous.** It is true for any touching surface whose normal leans up by a hair; on a sphere that includes the sides of boxes. The walker confirms with a short `castShape` down. That probe must be **half the ball radius** (cast `0.5 r + 3 offset`): a full-size ball hits step faces and walls beside the cat and reports "not grounded" while it stands on the street.
3. **Snap-to-ground on a curve works, but do not push into the ground.** Tangent motion of 3.7 cm per step rises only 1.7e-5 m off a radius-40 sphere; snap (0.2) brings it back. But if a grounded move has any downward part (gravity integrated while standing), the KCC stalls, about 1 step in 20 moves ~0 (centre speed fell to 2.08 instead of 2.2). Fix: while grounded and not jumping, the vertical part is 0 and gravity is not integrated; snap holds the cat down.
4. **Autostep is unreliable head-on.** Against a 0.17 m riser hit straight on, `computedMovement()` reports forward motion every step, the next step's penetration push-out undoes it, and the cat is stuck at the face. Whether it works depended on the approach line to the millimetre (x = 0 failed, x = 0.3 worked; offset 0.02 happened to work). The walker therefore judges by real progress since the last step, and when a standing cat made less than half the asked progress it steps up by hand (`stepUp`): sweep the ball up by `autostepHeight`, forward by `max(wanted, autostepMinWidth)`, then down; accept if it rose more than 1 cm and the landing normal is within the slope limit. Advancing only the step's own distance (3.7 cm) left the ball on the corner and it rolled back.
5. **`castShape` targetDistance.** With `targetDistance > 0`, a shape that starts closer than that is a hit at time 0. Sweeps that start in contact (the up sweep from the floor) use 0 and subtract the offset by hand.
6. **Autostep with dynamic bodies.** `enableAutostep(h, w, false)`: the cat never climbs props, it pushes them. The manual step-up uses `EXCLUDE_DYNAMIC` for the same reason.
7. **Kinematic against dynamic / `applyImpulsesToDynamicBodies`.** With `setApplyImpulsesToDynamicBodies(true)` and `setCharacterMass(4)`, walking into a 2.7 kg box pushes it (> 0.3 m in 2 s at walk speed). Impulses are applied during `computeColliderMovement`, so call it before `world.step()`. `applyFieldGravity` owns each prop's force accumulator (`resetForces` then `addForce`): anything else must push props with impulses.
8. **Kinematic against kinematic.** The cabin and the walker body do not collide physically; only the KCC's own query sees the cabin. Riding works through the KCC's penetration push-out (see Lift).
9. **Props on the analytic ball never sleep.** A box on the ball collider has one contact point and rocks for ever (about 0.13 m/s, 0.65 rad/s) while drifting only 0.4 mm in 3 s. Damping did not stop it. On a flat cuboid it sleeps. The real ground should present flat faces (trimesh); not yet tested on a trimesh. `applyFieldGravity` skips sleeping bodies and never wakes them.
10. **Step risers near buildings.** The street falls away from a tangent building (0.25 m at 4.5 m out), so a 0.20 m riser measured along the house up is about 0.22, the autostep limit. Keep stoop risers at 0.18 m or less; the test house uses two.
11. **The KCC cannot walk on a kinematic body (found in the engine, 2026-12-01).** Standing on a kinematic collider, every slide hits the floor at time 0 for all 20 iterations and the walker does not move: for a kinematic parent the controller overwrites the normal part of the remaining move with the platform's own, which removes the small nudge that frees a slide on a fixed floor. `tests/lift.test.js` did not catch it because it never walks inside the cabin. Fix in the engine: the cabin is a `fixed` body moved with `setTranslation` (`physics.addMover`); the ride still locks the walker and teleports it with the cabin.

## Lift

Simplest reliable way (tested): **lock input and move the walker with the cabin.** On boarding, `walker.setEnabled(false)` and remember `offset = walker.position - cabin.translation()`. Each step: `cabin.setNextKinematicTranslation(next)`, `walker.teleport(next + offset)`, `world.step()`. On arrival `walker.setEnabled(true)`. Result: lands at the cabin floor height within 1 cm, up matches the house up within 0.5 deg, no lag.

Naive riding (walker enabled, cabin moved, nothing else) also works going up: the cat is pushed out of the cabin each step, never airborne, but sits one step of travel (1.78 cm at 1.07 m/s) inside the cabin floor and could walk off mid-ride. Going down was not tested. Use lock-and-carry.

## Conventions

`sphericalToDir(latDeg, lonDeg, target)`: lat 90 = +Y (north pole), lat 0 lon 0 = +Z, lat 0 lon 90 = +X (east). `(cos lat sin lon, sin lat, cos lat cos lon)`.

`placeOnSphere(object, dir, radius, heading, sink = 0)`: position `dir * (radius - sink)`, local +Y along `dir`. Local +Z (the asset's front) is "north" (the tangent direction towards the +Y pole) rotated by `heading` around `dir`, right-hand rule: seen from outside the planet a positive heading turns counter-clockwise, so heading 0 faces north, +90 deg west, -90 deg east. At the poles north does not exist; the reference is world -Z at the north pole and +Z at the south pole (the limit along the lon 0 meridian). The reference is discontinuous near the poles: place things there with `dir` exactly at the pole. The object must be a direct child of the scene.

Frame helpers: `transportQuaternion(q, fromUp, toUp)` and `tangentBasis(up, hint, right, forward)` (right = up × forward).

## Colliders from GLB `col_*` nodes

Rapier colliders have no scale, so scale is baked in. Use one fixed body per building at the building's world transform (after `placeOnSphere`), and give each collider its transform relative to the building root:

```js
const rel = new Matrix4(), pos = new Vector3(), quat = new Quaternion(), scl = new Vector3();
root.updateMatrixWorld(true);
const inv = root.matrixWorld.clone().invert();
const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed()
  .setTranslation(...root.position.toArray()).setRotation(root.quaternion));
root.traverse((node) => {
  if (!node.isMesh || !node.name.startsWith('col_')) return;
  node.visible = false;
  rel.multiplyMatrices(inv, node.matrixWorld).decompose(pos, quat, scl);
  const g = node.geometry;
  const shape = node.userData.shape ?? 'box'; // glTF extras land in userData
  let desc;
  if (shape === 'box') {
    g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new Vector3()).multiply(scl).applyQuaternion(quat).add(pos);
    const h = g.boundingBox.getSize(new Vector3()).multiply(scl).multiplyScalar(0.5);
    desc = RAPIER.ColliderDesc.cuboid(h.x, h.y, h.z).setTranslation(c.x, c.y, c.z).setRotation(quat);
  } else {
    // bake the node's transform relative to the root into the vertices
    const v = g.attributes.position.clone().applyMatrix4(rel).array; // Float32Array
    const idx = g.index
      ? Uint32Array.from(g.index.array)
      : Uint32Array.from({ length: v.length / 3 }, (_, i) => i);
    desc = shape === 'hull'
      ? RAPIER.ColliderDesc.convexHull(v) // returns null if degenerate
      : RAPIER.ColliderDesc.trimesh(v, idx);
  }
  if (desc) world.createCollider(desc, body);
});
```

Boxes are the default and the cheapest; use `hull` for convex odd shapes and `trimesh` only for fixed ground and stairs (trimeshes have no inside, so fast props can tunnel). Untested here: the GLB path itself, `hull`, `trimesh`.

`dyn_` props: a dynamic body at the node's world transform (origin = centre of mass), collider from its bounds per its `shape` extra, `setMass` from the `mass` extra, and `applyFieldGravity` each step.
