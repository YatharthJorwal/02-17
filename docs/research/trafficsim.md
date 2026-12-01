# TrafficSim: technique note

Source: the owner's repo `YatharthJorwal/TrafficSim` (read-only clone, source read, nothing run). Line numbers are `src/sim/engine.ts` unless a path says otherwise. Technique only; nothing here is code to paste.

## What it is

A browser simulation of one four-way signalised junction that compares fixed-time and adaptive signal control. TypeScript, React Three Fiber (three.js), Vite, Vitest. About 16k lines, strict layering: `sim` (pure engine, no React/three) <- `detectors` <- `control` <- `runtime` <- `render` <- `ui`.

- `src/sim/`: `engine.ts` (957 lines, the whole traffic model), `network.ts` (route polylines, conflict matrix), `schedule.ts` (seeded arrivals/fleet), `config.ts` (constants), `rng.ts`.
- `src/runtime/`: `FixedStepLoop` (accumulator, fixed dt 0.05 s, keeps prev/curr state), `interpolate.ts` (render poses between steps, brake and blinker flags).
- `src/ambient/crowd.ts`: cosmetic pedestrians. `src/render/`: instanced low-poly vehicles, scenery.
- Fully deterministic: no randomness at run time; everything random is pre-seeded (mulberry32 streams).
- Key idea for us: the sim is a 1D-per-route model. Each car is just `{route, s, v, a}`. The 3D pose is derived afterwards from `poseAt(route, s)`. Cars never use a physics engine.

Two modes (`docs/DECISIONS.md` D24): `arrivals` (open boundary, Poisson spawns, cars deleted at arm ends; used only for experiments) and `circulating` (persistent fleet; the UI default). The persistent mechanic is the second.

## The persistent car mechanic

**Fleet: fixed, created once.** `config.fleet` default 40 (UI default 30, cap `MAX_FLEET = 48`, `config.ts:24`; beyond ~52 the closed network jams). Fleet size is a number, not a spawn rate.

1. **Creation.** `fleetArrival(config, index, time)` (`schedule.ts:23-29`) builds vehicle `index`: id `index+1`, entry arm `APPROACHES[index % 4]`, a movement picked from a seeded stream `mulberry32(deriveSeed(seed, 1000+index))`, and `speedFactor = 1 + (rng*2-1) * 0.1` (so +-10 % desired speed). Spawn times are staggered `floor(index/4) * 2.5 s` (`SPAWN_INTERVAL`), so cars trickle onto the four entries rather than appearing together. They enter through the normal backlog path (`insertFromBacklog`, `engine.ts:406`) which refuses to spawn when the gap to the rear car on the entry lane is under `minGap + 1` or when ring traffic bound for that entry is within `SPAWN_CLEAR = 25 m` (lines 426, 432); the initial speed is capped to a safe-stopping speed behind the rear car (433-434). After the last spawn nothing is ever created again except `addVehicles(n)` (live fleet increase, `engine.ts:289`; lowering the fleet restarts the sim so nothing visibly vanishes, D29).

2. **Identity and state.** Same `Vehicle` object for the whole session (interface `engine.ts:67-105`): `id`, `route`, `s` (arc length on its current route), `v`, `a`, `desiredSpeed`, `legs` (laps counter), `plannedTarget`/`plannedMovement` (its next arm and turn), and its own `rng = mulberry32(deriveSeed(seed ^ 0x51ed270b, id))` for later route choices. Per-leg stats reset on each new leg (`integrate`, 912-917) but the object, id, desired speed and rng persist. The render side keys on `id` so a car keeps its mesh and colour.

3. **Route choice.** `samplePlan(v)` (`engine.ts:400-404`): pick `plannedTarget` uniformly among the 4 arms (`floor(v.rng()*4)`), then `plannedMovement = pickMovement(turnMix, v.rng())` (20 % left / 60 % straight / 20 % right). It is drawn at spawn and again at the start of every new leg. The plan is made one leg ahead so the car can slow down for the next turn before it arrives (see `allowedSpeed`).

4. **Never despawn: leg handover.** Cars are on one of two route types: `main` (arm in, through the junction box, arm out) and `connector` (exit arc -> ring road -> entry arc to the next arm). The handover is in `integrate()`:
   - Reaching the end of a main route in circulating mode (`engine.ts:896-901`): `v.s -= r.length; v.route = this.connectors[r.exit][v.plannedTarget]`. The car just keeps its overshoot, so the position is continuous. `survivors.push(v)` instead of removal.
   - Reaching the end of a connector (`907-919`): `v.s -= r.length; v.route = this.mains[r.approach][v.plannedMovement]; v.legs++;` reset per-leg counters, `samplePlan(v)` for the next leg.
   So a car is on the ring, then an arm, then the box, then the ring again, for ever.

5. **Edge of the map.** There is none: the arm ends (100 m out) connect to a closed one-way clockwise ring road (a rounded square, lane 106 m from the centre, corner radius 20 m). The old open-boundary behaviour (`arrivals` mode) removes the car at `s >= r.length`; circulating mode replaces that with the route swap above. The renderer only fades (scales) cars in/out when not persistent: `fadeOut = v.persistent ? 1 : smoothstep(...)`, `fadeIn` only for `leg === 0` over 12 m (`runtime/interpolate.ts:65-66`).

6. **Handover render trick.** When a car changes route between two steps, interpolation blends the two poses (position lerp, heading via shortest-angle) instead of snapping (`interpolate.ts:52-58`).

7. **Keeping a closed loop from locking up** (this is what took the most work; D25-D28):
   - Ring is one-way and arms join it only with right turns, so the ring has merges but no crossings.
   - Gap acceptance to join the ring (`canMerge`, 671-692): estimates earliest/latest time the merging car reaches the merge point (`timeToCover` with accel 1.6 / cap 5.5 m/s vs 0.8 / 4.5 m/s plus 0.8 s) and refuses if any ring car arrives within `MERGE_TIME = 2.4 s` of that window, is closer than `length + minGap + 8` behind, or sits in the merge zone. Looked up to `MERGE_UPSTREAM = 140 m`.
   - Spill-back skip (`retargetRingVehicles`, 486-509): if an arm's entry queue backs up to the ring (a car within 25 m of the entry that is slower than 1.5 m/s), ring cars 12-45 m before their turn-off switch to the next arm's connector. Connectors share the ring path, so the swap does not jump; the replacement turn uses a hash, not the car's rng, to stay deterministic.
   - Do not enter the junction box if the exit lane beyond it is backed up (637-646: any exit-lane car slower than 1 m/s within 12 m of the box blocks entry).
   - Fleet cap 48.

No stuck-recovery, teleport or watchdog exists. Safety is by construction plus a hard overlap guard (below).

## Navigation and car-following

**Road model.** No lane graph and no 2D steering. Each route is a sampled polyline with arc length (`network.ts`): 12 main routes (4 arms x left/straight/right, curves sampled 24 points) plus 16 connectors. One lane per direction, right-hand traffic, lane offset 1.75 m, box half-width 5 m, stop line 9.5 m, arm length 100 m. Position is `s` on the route; `poseAt(route, s)` gives x/y/heading. No lane changing and no overtaking: a slow car holds everyone behind it. No parking.

**Step order** (`step()`, 328-339): release arrivals -> insert from backlog -> retarget ring cars -> `prepare()` (rebuild indices, find leaders) -> `computeAccelerations()` -> `integrate()`. Fixed dt 0.05 s; all cars update synchronously from the old state.

**Leader finding** (`prepare()`, 522-664). Cars are bucketed and sorted per shared stretch:
- arm lane: sort by lane arc length, leader = next car ahead as long as it is still before the box (`LANE_END`); cars from the same arm that have not yet diverged (left vs straight) still count as leaders (`network.divergence`, 3 m apart);
- exit lane: sort by exit coordinate (so cars from different routes leaving through the same arm line up);
- ring: all cars on the ring (plus exit-arc cars in the last 6.5 m and entry-arc cars in the first 8 m) sorted by ring coordinate `ringU`, each following the next cyclically (`diff = mod(w.ringU - v.ringU, P)`). Gap = bumper-to-bumper distance minus length 4.5.
- Each car stores `leader`, `leaderGap`, and `leaderOffset` (so the hard guard works across route changes).

**Acceleration: IDM** (`idm()`, 758-766), the standard Intelligent Driver Model:

```
free  = a * (1 - (v/v0)^4)
s*    = s0 + max(0, v*T + v*(v - vLead) / (2*sqrt(a*b)))
acc   = free - a * (s*/gap)^2          (gap clamped >= 0.1; no leader: acc = free)
```
Constants (`DEFAULT_VEHICLE`, `config.ts:4-15`): length 4.5 m, width 1.9, a = 1.5 m/s^2, b (comfort decel) 2.0, max decel 8.0, time headway T = 1.3 s, minGap s0 = 2.0 m, freeSpeed 13.9 m/s (50 km/h), jerk up 2.5 m/s^3, jerk down 15 m/s^3. Each car's `v0 = min(desiredSpeed, allowedSpeed)`, where `desiredSpeed = freeSpeed * speedFactor` (+-10 %, the only driver variation).

**Post-processing** (`computeAccelerations`, 814-817): clamp `acc` to [-8, +1.5], then jerk-limit: `a += clamp(target - a, -15*dt, +2.5*dt)`. So braking can bite quickly, throttle ramps gently.

**Integrate** (821-834): `vFree = v + a*dt`; if negative, stop within the step (`s += v^2 / (2|a|)`, `v = 0`); else trapezoid `s += (v+vFree)/2 * dt`.

**Hard guard** (836-851): after the new states are computed, if the new gap to the leader is below `HARD_MIN_GAP = 0.1 m`, the car is clamped to `leader.nextS - length - 0.1` and `v = min(v, leader.v)`. `stats.safetyClamps` counts these; the tests aim for zero.

**Speed limits ahead** (`allowedSpeed`, 769-786): route segments carry limits (turns: left 5.0, right 4.0 m/s in the box; ring arcs 5 m/s on slip arcs, 8 m/s on corners). Before a segment starts the allowed speed is the braking-curve speed `sqrt(vLim^2 + 2*b*distance)`, so the car slows comfortably early. In circulating mode it also looks into the next leg (the planned connector or main route).

**Stopping for a hold point (signal, give-way, pocket): virtual stopped leader.** The central trick (798-810): to make a car stop at X, feed IDM a stationary leader at X:
```
gap = stopLineS - STOP_MARGIN(0.5) + minGap - s
acc = min(acc, idm(v, v0, gap, 0))
```
The same call serves signals, in-box waiting and ring give-way. No separate braking code.

**Signals** (`signalBlocks`, 513-520): green never blocks; yellow blocks if the car can stop at 3.0 m/s^2 (`v^2/(2*3) <= dist`); red blocks if it can stop at max decel (`v^2/(2*8) <= dist + 0.5`), else it is committed and counted as a red entry. The engine only receives colours; control lives in `src/control`.

**Junction right-of-way** (`conflictBlocked`, 712-754; conflict matrix from route geometry = `none | crossing | merging`, paths closer than 3 m inside the box conflict):
1. Anything already in the box has priority (crossing -> block; merging -> block until it passes the merge point).
2. Otherwise only queue heads compete (first car of each arm). Each gets `key = eta + (left ? 3.5 : 0)` with `eta = distToStopLine / max(v, 2.0)`. Lower key wins, ties by id. Merging movements only negotiate if `|eta diff| < 2.0 s`, otherwise ordinary following handles them.
3. Left-turn pocket: a left-turner may pull 2.5 m into the box and wait (<1 m/s) until there is a gap in oncoming traffic; only one left-turner per oncoming pair in the box.
4. `pocketBlocked` heads (stuck behind a waiting left-turner) do not hold up others. This is the deadlock breaker for unsignalised conflicts.

This is a deterministic, gap-based "who gets there first" rule. It assumes one car per arm queue head and a fixed number of arms (4).

**Circulating-only add-ons.** Give way at the end of an arm (`route.length - s < 50` and `!canMerge` -> virtual stopped leader at the arm end, 806-810).

## Pedestrians

Cosmetic only (`src/ambient/crowd.ts`, D21): they read the sim and never change it, so cars do not stop for them (the sim has no concept of a pedestrian; "cars do not yield in the simulation", D22).
- 14 walkers (default `count`), seeded. A tiny hand-built sidewalk graph: 4 corner nodes, curb nodes per arm side, far nodes 45 m out; edges are walkable or `crossing`.
- A walker is `{edge, from, to, progress, speed 1.15-1.5 m/s, pause, waiting}`; each step advances `progress += speed*dt`. At a node it picks a random next edge, excluding the one it came from, weighted: crossing 0.55, edges to far nodes 1.2, others 1.0. At far nodes it pauses 0.3-2.5 s.
- They persist (never spawn or despawn); variation is outfit/trousers/skin/height indices.
- Crossing rule: allowed only on the parallel green, within 0.4-3.0 s of that green starting, and only if `carBlocksCrossing` finds no car that could reach the crosswalk before the walker is across (earliest-arrival bound with accel 1.6, vmax 15.5, +1 s margin; turners slowed by their turn speed x 1.15). Waiting more than 16 s -> give up and walk elsewhere.
- The crowd is stepped by the fixed-step loop, so it follows sim time and pause.

## Alive extras

- Brake lights: `braking = speed < 0.3 || speed dropped by > 0.015 m/s this step` (`interpolate.ts:62,70`), derived only from consecutive observations.
- Indicators: route data carry `TurnSignal {s0, s1, side, ringOnly}` (right blinker from 25 m before the ring turn-off; on connectors from start and the last 15 m). The renderer blinks at 1.6 Hz (`BLINK_HZ`, `render/Vehicles.tsx:9`, `floor(t*1.6*2) % 2`).
- Variation between drivers: only the +-10 % desired-speed factor and the random route. No horn, no per-driver IDM parameters, no aggression, no overtaking, no parking, no stuck-recovery.
- Four low-poly body types, body colours instance-tinted; brake and blinker lights are separate instanced meshes switched per vehicle. Three.js side reads `loop.prev/curr/alpha` in `useFrame` and mutates instances directly (no React re-render).
- Detail beyond the traffic: 3D city scenery, lamp posts, a ring road.

## What to carry over to 02:17

Recommended smallest model. The planet has two closed great circles crossing at two points; that is TrafficSim's ring road plus two junctions without the signal, left-turn, queue-head and spill-back machinery.

1. **Fixed fleet, created once, never removed.** Pick N = 6 to 10 vehicles (cars, autos, scooters) at startup, evenly spaced around the loops with a little jitter; each is `{id, loop, s, v, a, desiredSpeed, type}`. Never spawn or delete. This is TrafficSim's circulating mode, minus spawn queue and backlog.
2. **1D along a closed loop.** Position = arc length `s` on a loop of circumference `2*pi*R` (about 214 m at R = 34 m); wrap with `s = mod(s, C)`. Pose comes from the angle `s/R` on the great circle and the lane offset (about 1 m to one side, right-hand traffic: the orientation of the offset is a fixed choice per direction, one-way or two-way is a design call). No lane graph, no steering sim.
3. **Two route types, one switch.** Each vehicle is on loop A (equator) or loop B (cross street). At each of the two crossings it either carries on or swaps loop with a seeded probability (cars: 30 %; scooters more). Keep the plan one leg ahead as TrafficSim does (decide at spawn and after every junction) so the car can slow/blink in advance. Swapping loops at the crossing needs a short blended pose (TrafficSim blends position and shortest-angle heading over a step), but a pure swap at the crossing point is already continuous because the crossing is a shared point, so no blend is needed.
4. **IDM car-following, copy the constants.** `a = 1.5`, `b = 2.0`, `T = 1.3 s` (scale to 1.0 for scooters/autos), `s0 = 2.0 m` (1.0-1.5 m for scooters), `v0` small: 5 to 8 m/s, not 13.9 (a 214 m loop with a 4-5 m wide road wants low speeds; the cat is the speed reference). Per vehicle: `v0 *= 0.9..1.1`, and per type a length (car 3.8, auto 2.6, scooter 1.8 m). Clamp acc to [-8, +a], optionally jerk limit (2.5 up, 15 down) so stops do not snap. The leader on a loop is the nearest vehicle ahead on the same loop (sorted by `s`, cyclic), exactly as TrafficSim's ring code, with `gap = diff - leader.length`. Keep the hard overlap guard (0.1 m clamp): it is five lines and guarantees no interpenetration.
5. **Stopping for the cat: virtual stopped leader.** If the cat is within the lane band (its lateral offset less than about 1.5 m from the lane centre) and ahead within about 15 m, add a stationary leader at the cat's `s` minus a margin and take `min(acc, idm(v, v0, gap, 0))`. The same one-liner stops vehicles at the crossings.
6. **Crossings: simplest rule that works.** For two crossing points use TrafficSim's rule reduced to "box occupant has priority, otherwise earliest ETA wins": a vehicle whose route passes a crossing registers an ETA `dist/max(v,2)`; the crossing holds at most one occupant at a time; the loser sees a virtual stopped leader 0.5 m before the stop line; ties by id; a vehicle that is already inside the box (past the stop line, rear still inside) always goes. Scooters get a small ETA bonus or penalty for character. This is what `conflictBlocked` boils down to without turn pockets and merge windows. No signals needed. A timeout (waited more than about 6 s -> allow go if the box is empty) is the cheap deadlock guard, which TrafficSim lacks but has no need for since it uses fixed ordering.
7. **Turn slowdown.** If a vehicle swaps loops, give the box a speed limit (3 to 4 m/s) with the braking-curve `sqrt(vLim^2 + 2*b*d)`; it is five lines and looks right.
8. **Alive details cheap to copy:** brake lights from decreasing speed, blinker 1.6 Hz on the leg before a turn, per-vehicle speed factor of +-10 %, a short horn when a vehicle stops for the cat (cosmetic; TrafficSim has none).
9. **Cat as pedestrian: do not copy the crowd.** TrafficSim's pedestrians are cosmetic and cars never yield to them. In 02:17 the cat is the one pedestrian and cars do yield, so use the virtual-stopped-leader approach (item 5) instead.
10. **Determinism and fixed step.** Use a fixed dt (0.05 s) with an accumulator, keep previous/current state and interpolate for rendering; seeded mulberry32 per vehicle for route and speed. Required if you ever want to test it headless.

Skip: signals, left-turn pockets, queue-head ordering, spill-back rerouting, detectors, experiment code, ring-merge gap acceptance (the crossings are crossings, not merges), arrivals mode, fleet cap (use around 10; the loops are short, so jams only appear if the fleet is larger than about 20 for 428 m of total road).

Open point: on a sphere the two crossings are antipodal and the loops are small, so with N = 8 and gaps of s0 plus headway the spacing is about 27 m, which is plenty. If the fleet is too tight, cap total vehicles so that `N * (length + s0 + T*v0) < 0.6 * (2 * C)`.
