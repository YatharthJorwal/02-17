# Technical contract

The shared agreement between everyone who builds a model or a module. If two parts must agree on something, it is written here once. Change this file first, then the code.

Status: **draft 4 (second pass, 2026-12-01).** Section 8 holds what the second pass adds; where it differs from sections 1 to 7, section 8 wins. Draft 3 notes: Checked against the research on 2026-12-01. `cat`, `room` and `home` are built to it, and the engine core (`src/core`, `src/world`, `src/cat`, `src/camera`, `src/render`) runs them. Where the code and section 5 differ in a detail, the code is right: fix this file.

## 1. World and scale

- 1 unit = 1 metre. The planet is a sphere of radius **R = 34** centred on the world origin (40 until the second pass; the owner asked for a smaller planet). `PLANET_RADIUS` in `src/content/layout.js` is the only place the number lives.
- "Up" at a point is the direction away from the planet centre, except inside a building's gravity zone, where up is that building's own up. `src/world/gravity.js` owns this.
- Rapier world gravity is zero. The walker and every dynamic body are pulled along `-up` at their own position.
- Sizes: cat about 0.45 long and 0.28 at the shoulder (collider: ball, radius 0.16). Human 1.75 tall. Door 0.9 × 2.1. Wall 0.2 thick. Storey 3.0 floor to floor.

## 2. Frames

- **Blender:** Z up, metres. Asset origin = centre of the footprint at ground level. The asset's front faces **−Y**.
- **three.js (after glTF export):** Y up. Blender (x, y, z) becomes three (x, z, −y), so the front faces **+Z**. Measured.
- **Building-local frame:** the asset's own three.js frame. +Y is the building's up, +Z its front (the street side), +X its right. In the Blender floor plans below, "north" is +y (the back) and "south" is −y (the front); these are plan words, not compass directions on the planet.
- **Placement:** `src/content/layout.js` lists `{ id, asset, lat, lon, heading }`. `sphericalToDir`: lat 90 is +Y, lat 0 lon 0 is +Z, lon 90 is +X. `placeOnSphere` puts the asset origin on the surface with local +Y along the radial direction and its front turned by `heading`: 0 faces north, 180 south, +90 west, −90 east.
- **The ground curves away under a flat building:** 0.25 m lower at 4.5 m from the centre, 0.5 m at 6.3 m. So every building carries a foundation skirt down to local y = −1.0, and every open door sits about 0.35 m above the street and needs a **ramp collider** under its visual steps. The walker climbs risers of 0.18 m at most; a ramp always works.

## 3. GLB contract

Models are flat-coloured: one Principled material per palette colour, **material name = palette key** from `tools/blender/lib.py`. No textures. Glow is emission. The engine replaces every material at load, keyed on the name.

Node names and custom properties (exported as glTF `extras`) carry all meaning:

| Node name | Meaning | Extras |
|---|---|---|
| anything else | visible mesh | optional `floor`, `cut`, `hide_in` |
| `col_<name>` | collision only, never drawn | `shape`: `box` (default), `hull`, `trimesh` |
| `pt_<id>` | interaction point (empty) | `kind`, `label`, `radius` (m) |
| `light_<id>` | light pool (empty) | `color` (hex string), `radius` (m), `intensity`, `flicker` (0/1) |
| `spawn_<id>` | a place and facing (empty) | |
| `cam_<id>` | a camera mark (empty): position, looking down its local −Z in three.js | optional `fov` |
| `dyn_<name>` | knockable prop; becomes a rigid body. Origin at its centre of mass. | `mass` (kg) |
| `zone_<id>` | box volume (unit-cube mesh scaled, or box mesh), never drawn | `kind`: `gravity` or `room`; `room` id |
| `sign_<id>` | flat plane with 0..1 UVs; the engine paints a canvas onto it | |
| `glow_<id>` | emissive mesh that should also get a soft halo | |

Rules:

- Build with `tools/blender/lib.py`; its helpers set these names and extras, and `check()` refuses a file that breaks them. API and pitfalls: `docs/research/blender-pipeline.md`.
- Object scale is always 1: build geometry at real size. A `col_` box is a box mesh; the engine reads its local bounds and its transform. Rotate it for a ramp.
- A `dyn_` prop's own mesh bounds become its collider (`shape` extra allowed: `box`, `ball`, `hull`). If it has `col_` children, those boxes are its collider instead (a compound: the chair's seat and back), and they move with it.
- Extras are inherited: a node without `floor` takes its nearest ancestor's.
- `join` drops the names and extras of what it merges: tag the joined result. Never join across different `floor`, `cut` or `hide_in` values.
- Point `kind` is one of `card`, `thought`, `look`, `lift`; what a point does is decided in `src/content/details.js` by its id.
- Sign ids come from `src/content/signs.js`.

### Dollhouse cut-away

When the cat is inside a `room` zone of a building, the engine hides parts of that building so a camera at the front-right (+X, +Z) can see in:

1. Every node whose `floor` is greater than the cat's floor is hidden. The roof assembly is `floor: 2`.
2. Every node with `cut: "ceil"` on the cat's floor is hidden.
3. Every node on the cat's floor whose `hide_in` list (comma-separated room ids) contains the current room is hidden.
4. Shorthand for single-room buildings: `cut: "s"` or `cut: "e"` means "hide whenever the cat is inside on this floor".

The cat's floor is `floor(localY / 3.0)`, clamped to the building's floors. Outside, everything is visible. Hidden walls still collide.

Each wall that gets hidden leaves a **stub**: a kerb 0.12 m high that is always visible, so rooms keep their outline. Door frames and door leaves are separate nodes and are never hidden.

### Zones every enterable building has

- One `zone_gravity` (`kind: gravity`): the footprint plus a 1.2 m apron, from local y = −1 to the roof top.
- One `zone_<room>` (`kind: room`, `room: <id>`) per walkable room, floor to ceiling, slightly inset from the walls.

## 4. Assets in the test version

All paths are `public/models/<name>.glb`, built by `tools/blender/build_<name>.py`. Each script also saves `tools/blender/out/<name>.blend` and previews in `tools/blender/out/previews/`.

### 4.1 `home` — his building, "B-2/17"

Footprint 9.0 wide (x −4.5..4.5) × 8.0 deep. Blender coordinates below: x east, y north, front at y = −4.0.

Levels (Blender z): ground slab top **0.10**; first-floor slab top **3.10**; roof slab top **6.10**; parapet to 6.9. Ceilings sit 0.2 below the slab above.

```
            north (y = +4.0)
   +-----------------+--------------------+
   |                 |    [window]        |
   |  neighbour flat |                    |
   |  (closed, solid)|     HIS ROOM       |   floor 1
   |                 |   x -0.5..4.3      |
   |                 |   y -2.0..3.8      |
   +------[door]-----+-[door open]--------+  y = -2.0
   | LIFT |            hall1              |
   +------+-------------------------------+  y = -4.0 (front)
  x=-4.5  -2.7                          x=4.5

   ground floor: same strip is hall0 (the lobby); lift in the same place;
   front door in the south wall at x 2.0..3.1; the north part is two closed flats.
```

- **Rooms (ids):** `hall0`, `hall1`, `room`, `lift`. The lift zone spans both floors.
- **Hall strip:** y −3.8..−2.2, x −2.5..4.3. **Lift shaft:** x −4.3..−2.7, y −3.8..−2.2, cabin interior 1.4 × 1.4, opening on its east face.
- **Hide lists:** front (south) wall and the east wall of each floor: `hide_in: "hall0,lift"` on floor 0 and `"hall1,room,lift"` on floor 1. The partition between `room` and `hall1`: `hide_in: "room"`. The north wall, the west partition and the lift's north and west walls are never hidden.
- **Room door:** in the room/hall partition at x 0.6..1.5, modelled open, leaf hinged at x = 0.6 and swung into the room. No collider in the gap. Nameplate `sign_name_home` beside it on the hall side.
- **Front door:** double leaf, propped open with a brick. A stoop outside, y −4.0..−5.2, with a ramp collider (rise 0.45 m over 1.2 m, running from the door sill down into the ground) under two visual steps.
- **Lift:** the shaft is open through the first-floor slab. `lift_cabin` (a node whose children are its floor, north, west and south walls and a ceiling tagged `cut: "ceil"`, plus `col_` children; no wall on the east side; no `floor` tag, because the engine gives the cabin the floor it is at). The cabin's origin is at its floor centre, x −3.5, y −3.0; it is modelled at the top stop, z = 3.10, and the engine moves it between z = 0.10 and z = 3.10. `lift_gate_0` and `lift_gate_1`: collapsible grille gates you can see through, one per floor in the shaft's east opening (x −2.6, y −3.6..−2.4), each with a `col_` child; the engine slides a gate open along +y. Model both gates closed. `pt_lift_0` and `pt_lift_1` (`kind: "lift"`) at the cabin centre on each floor. Signs `sign_lift_0`, `sign_lift_1` above the gates.
- **Closed doors:** the neighbour's on floor 1 (`sign_name_1`, `pt_locked_1`), two flats on the ground floor (`sign_name_2`, `sign_name_3`, `pt_locked_2`, `pt_locked_3`), all `kind: "thought"`, so the cat can have an opinion.
- **Outside:** number plate `sign_house`, lit windows with grilles, a window cooler, an AC unit, a lemon-and-chilli charm on the door, a tulsi pot, a black water tank, a dish and a clothesline on the roof, cable stubs.
- **Lights:** `light_` pools for the hall tube lights (both floors, one flickering), the stoop bulb, and one inside the lift.
- **Marks:** `spawn_street` (on the pavement in front of the stoop), `cam_title` (a flattering outside view of the building for the title fly-in).

### 4.2 `room` — what is in his room

Authored in the **same building-local coordinates as `home`** and placed with the same transform. Root empty `room_root` has `floor: 1`. Room interior: x −0.5..4.3, y −2.0..3.8, floor at z = 3.10.

- **Bed:** in the north-west corner, x −0.4..1.1, y 1.6..3.7, top at 0.5 above the floor, headboard against the north wall. `human` lies on the wall side: `human` group with child `breath` (the chest and blanket mound; the engine scales it slowly). Black hair with a messy fringe, black t-shirt, asleep on his side. `spawn_cat_bed` on the open side of the bed near the pillow, facing south.
- **Bedside table:** x 1.2..1.65, y 3.25..3.7: his glasses (folded), a phone, a small night lamp (`light_nightlamp`, dim, warm).
- **Window:** in the north wall above the bed head (the hole is in `home`: x 0.2..1.6, from 0.9 to 2.1 above the floor). `room` adds the sill, curtains and `pt_window` (`kind: "look"`) plus `cam_window` just outside the glass looking north.
- **Desk:** along the north wall, x 2.0..3.9, y 3.05..3.75, top 0.75 above the floor, dark wood grain look. On it, from `docs/refs/me-desk.webp` with the clutter removed: monitor on a stand with a light bar (`sign_monitor` is the screen plane, about 0.6 × 0.34), PC tower on the right with a glass side (`glow_pc`, magenta/blue), a black desk mat, keyboard (`keyboard`, with `zone_keyboard` `kind: "room"`-less plain zone above it and `pt_detent` `kind: "card"`), `dyn_mouse`, headphones on a wooden stand, `dyn_bottle` (steel), `dyn_cube` (the puzzle cube), a small clock under the monitor (`sign_clock`), and a toy snake (`dyn_snake`).
- **Also:** a desk chair (`dyn_chair`, heavy), a tripod with a camera at the desk's left, a wardrobe on the west wall (y −1.8..0.0), a closed bathroom door on the west wall (y 0.2..1.1, `pt_locked_bath`), a rug, a floor cushion, the cat's bowl by the door (`dyn_bowl`), two posters on the west wall (`sign_poster_a`, `sign_poster_b`).
- **Points:** `pt_about` on the human (`kind: "card"`), `pt_detent`, `pt_window`, `pt_pc` (`kind: "thought"`, at the monitor).
- **Marks:** `cam_intro_bed` (close on the bed: cat and human both in frame), `cam_intro_room` (wide dollhouse view of the whole room).
- **Lights:** `light_monitor` (cool screen blue, flicker), `light_pc` (magenta), `light_nightlamp`.
- **Colliders:** bed, tables, desk, wardrobe, chair seat and back are all `col_` boxes so the cat can jump on them. The desk top must be reachable: bed 0.5, chair seat 0.45, desk 0.75.

### 4.3 `cat` — the puppet

Rigid parts in a hierarchy; the engine animates them. Faces Blender −Y. Standing pose, origin on the ground between the paws.

```
cat_root
└─ body            pivot at the body centre
   ├─ head         pivot at the neck
   │  ├─ ear_l, ear_r     pivot at the base
   │  ├─ eye_l, eye_r     separate so they can blink (scale y)
   │  ├─ nose, whiskers
   ├─ tail_1 └─ tail_2 └─ tail_3 └─ tail_4    each pivots at its base
   ├─ leg_fl, leg_fr, leg_bl, leg_br          pivot at the shoulder/hip, top of the leg
```

Ginger with cream chest and paws, charcoal stripes as separate thin shapes are optional. Big head, short legs, chunky tail. No `col_` nodes.

### 4.4 `tapri` — the chai stall

About 3.0 × 2.4, front faces the road. A tin-roofed wooden stall with a tarpaulin awning, a counter, a stove with a kettle (`glow_stove`, `light_stove`), a hanging bulb (`light_bulb`, flicker), glasses on the counter (`dyn_glass_1..4`), biscuit jars, a stool, a wooden bench at the side with `auren_glasses` on it and `pt_auren` (`kind: "card"`), a painted board `sign_tapri`. Enterable in spirit only: it is open-fronted, so it needs colliders but no rooms.

### 4.5 Street kit

- `auto` — a parked green-and-yellow auto rickshaw. Colliders so the cat can jump on the roof.
- `car_cover` — a low sports car under a grey dust cover, one wheel and a strip of bodywork showing. `pt_pagani` (`kind: "card"`).
- `street_lamp` — built by the pipeline proof.
- `tree` — a peepal tree on a round brick platform with a small shrine and a lit diya (`light_diya`).
- `postbox` — a red post box. `pt_email` (`kind: "card"`).
- `props` — small knockables exported as separate files: `cone`, `crate`, `plastic_chair`, `dustbin`. Each is a single `dyn_` node.
- `pole` — an electricity pole with a transformer box and cable stubs.

### 4.6 Filler buildings

`filler_a` … `filler_e`: one- and two-storey Delhi houses and shuttered shops, shells only, with lit and dark windows, roof tanks and painted `sign_` boards. They exist so the planet is not bare. They have colliders and no rooms. (Shortcut: rule 12 wants interiors everywhere; that is for the full build.)

## 5. Engine

Vanilla ES modules under `src/`. One `app` object is passed to every `createX(app)`; modules attach themselves to it. No framework, no global state besides `window.__app` for debugging.

### 5.1 `app`

```
app.scene, app.camera, app.renderer        three.js
app.RAPIER, app.physics, app.field         physics world, gravity field
app.events                                 emitter: on(name, fn) -> off(), emit(name, data)
app.input, app.tweens, app.assets
app.planet, app.buildings, app.interactions
app.cat, app.rig
app.render                                 the render pipeline
app.ui, app.audio
app.flow                                   the state machine
app.time = { elapsed, dt, frame }
app.debug                                  see 5.6
```

### 5.2 Update order (main loop)

Fixed step 1/60 s, at most 4 steps a frame:
`input.sample → cat.fixedUpdate → flow.fixedUpdate (lift) → physics.step`

Every frame:
`tweens.update → physics.syncVisuals(alpha) → cat.update → buildings.update → interactions.update → rig.update → ui.update → audio.update → render.render → input.endFrame`

### 5.3 Module APIs

**`core/events.js`** `createEmitter()`.
**`core/loop.js`** `createLoop({ fixedDt, maxSteps, onFixed(dt), onFrame(dt, alpha) })` → `{ start(), stop(), advance(seconds) }`. `advance` runs the loop without `requestAnimationFrame`, for tests and hidden tabs.
**`core/input.js`** `createInput(dom)` → `{ axis: {x, y}, down(action), pressed(action), take(action), drag: {dx, dy}, wheel, any, enabled, sample(), endFrame(), simulate(action|'axis', value) }`. `pressed` is true for one frame; `take` is true once per press and is what a fixed step uses. Actions: `jump` (Space), `run` (Shift), `interact` (Enter, E), `meow` (M), `back` (Escape). Axis: WASD and arrows.
**`core/tween.js`** `createTweens()` → `{ to(obj, props, { duration, ease, delay }) -> Promise, wait(seconds) -> Promise, update(dt), killAll() }`; `ease` exports.
**`core/assets.js`** `loadAssets(names, onProgress)` → `{ has(name), instantiate(name) -> { root, parts } }`. Also exports `parseParts`, `localBox`, `inherited`. `parts` is the parsed contract: `{ colliders[], points[], lights[], spawns{}, cams{}, dyns[], zones[], signs{}, glows[], byName{} }`.

**`world/gravity.js`, `world/frame.js`, `cat/walker.js`** exist and are proven by `npm test`. Use them as built; their API, parameters and the Rapier quirks behind them are in `docs/research/physics-proto.md`. In short: `createGravityField({ radius })` with `addZone`, `upAt`, `zoneAt`; `applyFieldGravity(bodies, field, g)`; `placeOnSphere`, `transportQuaternion`, `tangentBasis`, `sphericalToDir`; `createWalker(RAPIER, world, { field, position })` with `update(dt, moveDir, { jump, run })`, `position`, `up`, `heading`, `grounded`, `teleport`, `setEnabled`.
**`world/physics.js`** `createPhysics(app)` → `{ world, addStatic(root, colliderNodes), addMover(node, colliderNodes) -> body, addDynamic(node) -> body, collider(colNode), step(dt), syncVisuals(alpha), reset(), raycast(origin, dir, maxDist) }`. `addMover` is for a node the engine moves (`lift_cabin`); `collider(node).setEnabled(false)` opens a lift gate. One fixed body per placement, colliders relative to its root. The planet itself is a ball collider. A prop that has been nearly still for half a second is put to sleep by hand, because props on the ball never sleep by themselves. A body that falls inside R − 2 or beyond R + 30 is reset to where it started.
**`world/planet.js`** `createPlanet(app, layout)` → `{ placements: Map<id, { id, asset, root, parts, owner, up, inverse, rooms[], zones{} }>, get(id), worldToLocal(id, v), localToWorld(id, v) }`. A `partOf` placement's `owner` is its parent, which holds the rooms and zones of both. Instantiates every layout entry, registers its colliders, dynamic props, gravity zones, points and lights. A `partOf` entry is added under its parent placement's root. An entry whose `.glb` is missing is skipped with a console warning, so the world runs while models are still being made.
**`world/buildings.js`** `createBuildings(app)` → `{ current: { building, room, floor } | null, roomAt(worldPoint), update(), setForced(state | null | undefined) }`. `setForced(undefined)` follows the cat again. Emits `interior:change`. `setForced` lets the intro and the lift show a cut-away without the cat being there.
**`world/interactions.js`** `createInteractions(app)` → `{ points[], focused, update(), on(kind, handler), setEnabled(bool) }`. Emits `point:focus`, `point:blur`, `point:activate`. A point is only eligible when it is in the same room as the cat (or both are outside).

**`cat/cat.js`** `createCat(app)` → `{ object, walker, mode, setMode('sleep'|'cinematic'|'play'), fixedUpdate(dt), update(dt, alpha), place(position, heading), lookAt(worldPoint | null), act('wake'|'stretch'|'meow'|'sit') -> Promise, headWorldPosition(target) }`.
**`cat/puppet.js`** `createPuppet(parts)` → `{ update(dt, { speed, grounded, verticalSpeed, turn, mode }), pose(name) }`. Poses change 12 times a second.
**`camera/rig.js`** `createRig(app)` → `{ mode, blend, setMode('title'|'follow'|'interior'|'free', opts), update(dt), flyTo({ position, target, up, fov, duration, ease }) -> Promise, release(duration) -> Promise, poseOf(camNode, up), moveBasis(outForward, outRight), snap() }`. `flyTo` holds the camera on a pose; `release` hands it back to the mode. `moveBasis` gives the cat its camera-relative walking directions.

**`render/pipeline.js`** `createRender(app)` → `{ render(), resize(), adopt(root, parts), setFocus(position, up), quality }`. `adopt` converts materials to the toon look, registers light pools and glows, and paints signs. `setFocus` aims the moonlight and its shadow at the player.
**`render/signs.js`** `paintSign(node, spec)`, `createScreen(node, width, height)` → `{ canvas, ctx, commit() }`.
**`render/sky.js`**, **`render/ground.js`** — the night sky dome and the planet's ground (roads as great circles from `layout.js`).

**`ui/ui.js`** `createUI(app)` → `{ loading: { set(p), finish() -> Promise }, title: { show({ canContinue }), hide() -> Promise }, hud: { show(), hide() }, label: { show({ text, key, anchor }), hide() }, bubble: { say(lines, { anchor }) -> Promise, clear() }, card: { open({ title, body, links }), close() }, update() }`. Emits `ui:begin`, `ui:startover`, `ui:back`, `ui:sound`. An `anchor` is a function returning a world position.
**`audio/audio.js`** `createAudio(app)` → `{ unlock(), muted, setMuted(b), play(name, opts), ambience(name), update() }`.

**`game/flow.js`** `createFlow(app)` — the states `loading → title → intro → play`, back to `title`, and start over. Owns `game/intro.js`, `game/lift.js`, `game/easteregg.js`, `game/window.js` and the handlers for each point `kind`.

Guidance from the research, for whoever builds each part (the reasons are in `docs/research/messenger-code.md` and `bruno-code.md`, in their "What we should do / adopt" sections):

- **Camera:** one rig with an "override pose" and a single blend amount; every cinematic is "set the pose, tween the amount". Outdoors: close behind the cat, low, about 3 m back, so the horizon curves. Indoors: a long lens (about 28°) from the front-right. Carry the heading by the smallest rotation from the old up to the new up. Smooth with `1 − exp(−k·dt)`.
- **Render:** edges come from surface id, depth and normal together; lines are deep indigo, never black; the wobble re-seeds on stepped time (8 a second). Moonlight is fixed in the player's frame. Light pools are hard-edged bands computed in the shader for the nearest few `light_` markers, with no shadows. Cap the pixel ratio (about 1.15 on ordinary screens).
- **Cut-away:** dissolve walls in a stepped dot or stripe pattern over about 0.3 s; do not pop them.
- **Intro:** the dive toward the building may hide its cut to the room camera behind a short ink wipe. Hand control to the player when the camera starts settling, not when it has finished.
- **Interaction points:** open inside one radius and close outside a larger one, so a label does not flicker at the edge. Links open through a card that holds a real `<a target="_blank" rel="noopener">`.
- **Audio:** start every layer once at zero gain and only move gains; create the audio context inside the Begin click.

### 5.4 Events

`assets:progress (0..1)`, `assets:ready`, `ui:begin`, `ui:startover`, `ui:back`, `ui:sound (muted)`, `flow:state (name)`, `interior:change ({ building, room, floor } | null)`, `point:focus (point)`, `point:blur`, `point:activate (point)`, `cat:land`, `cat:meow`, `cat:step (surface)`, `prop:hit ({ body, speed })`.

### 5.5 Content

`src/content/` is the single source for anything a visitor reads or follows:
`layout.js` (what stands where, the roads), `details.js` (point id → card or link), `thoughts.js` (the cat's lines), `signs.js` (sign id → what is painted on it).

### 5.6 Debugging and tests

- `window.__app` is the app object.
- `?skip` skips the intro and starts in play. `?debug` draws colliders and zones.
- `app.debug = { advance(seconds), run(seconds) -> Promise, state(), teleport(pointOrSpawnId), at(placementId, x, y, z), walkTo(worldPoint, opts) -> Promise<boolean> }`. `walkTo` steers with simulated keys and runs the loop by hand, so it works in a hidden tab. `advance` is synchronous, so code waiting on a promise (every flow sequence) does not continue during it: use `await run(seconds)` to test those.
- `npm test` runs the vitest suite. Pure maths and physics are tested; rendering is checked by eye.

## 6. Who owns which files

| Owner | Files |
|---|---|
| Lead | `CLAUDE.md`, `docs/*.md`, `src/content/*` |
| Pipeline | `tools/blender/lib.py`, `tools/inspect_glb.mjs` |
| Each model | its `tools/blender/build_<name>.py` and `public/models/<name>.glb` |
| Core | `src/main.js`, `src/core/*`, `src/world/planet.js`, `physics.js`, `buildings.js`, `interactions.js` |
| Physics proof | `src/world/gravity.js`, `src/world/frame.js`, `src/cat/walker.js`, `tests/*` |
| Cat and camera | `src/cat/cat.js`, `src/cat/puppet.js`, `src/camera/*` |
| Render | `src/render/*` |
| UI and audio | `index.html`, `src/ui/*`, `src/styles/*`, `src/audio/*` |
| Flow | `src/game/*` |

## 7. Shortcuts taken in the test version

- Filler buildings are shells without interiors.
- The Pagani is a covered car; the DKCC property is absent.
- Sound is synthesised, with no audio files.
- The title is an HTML overlay, not 3D type.
- State lives in memory only; nothing is saved to the browser.
- No phone layout or touch controls.

## 8. Second pass (draft 4)

The owner played the test version and asked for: fading walls, more to do in the room, a smaller and fuller planet with unique buildings, traffic, people, two parks, a weekly market, and HUD buttons (`DECISIONS.md` 43 onward).

### 8.1 The planet is small: nothing big is flat

R = 34. The ground drops 0.24 m at 4 m from an asset's origin, 0.53 m at 6 m and 1.5 m at 10 m. So:

- No asset is wider than 9 m. A park or a market is **many small assets placed one by one** on the sphere by `layout.js`, never one big slab. Their ground (grass, paths, paving) is drawn by the ground shader from `PATCHES` in `layout.js`.
- Every asset that stands on the ground carries its own skirt or legs down to local z = −0.6 (Blender) at least, −1.0 for anything over 5 m wide, so nothing floats where the ground falls away.
- Small things (under 2.5 m) only need to sink 0.1 m into the ground.

### 8.2 Repainting and renaming a placement

A layout entry may carry `paint: { <material name>: "#rrggbb", ... }` and `signs: { <sign id>: <spec as in signs.js> }`. `render.adopt(root, parts, { paint, signs })` then gives that one placement its own colours and its own painted boards. This is how one model becomes many unique buildings, cars and people.

So that this works, a model keeps each **role** on its own palette key and says in its progress file which key is which: the main wall, the painted band at the bottom, the trim, the door or shutter. A model may add role keys with `lib.PALETTE.update(...)`: `paint_wall`, `paint_band`, `paint_trim`, `paint_door`, `paint_body` (a vehicle), `paint_cloth` (a tarpaulin or awning), `p_skin`, `p_hair`, `p_top`, `p_bottom`, `p_shoe`, `p_accent` (a person). These do not count toward the six extra colours.

### 8.3 Interaction kinds

What a point does is decided by `DETAILS[id].kind` in `src/content/details.js`; the `kind` in the GLB is only the fallback. Kinds: `card`, `thought`, `look`, `lift`, `bowl`, `fan`, `lamp`, `bell`, `person`. `DETAILS[id].radius` overrides the reach modelled into the point.

A `sign_` plane may be a child of a `dyn_` prop (a knockable arrow board): the engine paints it and it moves with the prop.

### 8.4 Vehicles (`car_a`, `car_b`, `car_c`, `auto_run`)

Front faces Blender −Y. Origin on the ground under the middle of the vehicle. Our own designs: no real make, badge or grille is copied.

- `body`: everything that does not turn, joined. Its main colour is `paint_body`.
- `wheel_fl`, `wheel_fr`, `wheel_bl`, `wheel_br` (an auto has `wheel_f`, `wheel_bl`, `wheel_br`): separate nodes, origin at the wheel centre, axle along X. The engine spins them about X. A wheel is a chunky cylinder with a hub cap that is visibly not round-symmetric (so the spin reads).
- `glow_head` (warm white), `glow_tail` (red): emissive meshes. `light_head`: one light mark 2.2 m ahead of the front bumper, 0.5 m up, radius 4, colour `#ffe9b0`, intensity 1.
- `col_body` (the lower body) and `col_roof` (the cabin): boxes. The cat can jump on the bonnet and the roof.
- No `pt_`, no `dyn_`, no zones. Under 9,000 triangles.

Parked two-wheelers (`scooter`, `bike`, `cycle`) are single `dyn_` props (mass 30, 60 and 12 kg) with `col_` children, so the cat can knock a cycle over.

### 8.5 Person (`person`)

One puppet for everybody; the engine repaints it, hides or shows its optional parts and animates it at 12 poses a second, like the cat. Faces Blender −Y, standing straight with the arms hanging, origin on the ground between the feet, 1.70 m tall, chunky clay proportions (big head, about 1/5 of the height; short thick limbs; mitten hands).

```
person_root
└─ hips                 pivot at the pelvis centre
   ├─ torso             pivot at the waist
   │  ├─ head           pivot at the base of the neck
   │  │  ├─ eye_l, eye_r        (blink: the engine scales them)
   │  │  ├─ hair_short, hair_long, hair_bun, hair_bald_ring     optional, pick one
   │  │  ├─ cap, turban, headscarf                              optional
   │  │  ├─ moustache, beard, glasses, bindi                    optional
   │  ├─ arm_l          pivot at the shoulder
   │  │  └─ fore_l      pivot at the elbow (the hand is part of it)
   │  │     ├─ sleeve_l             optional: a long sleeve over the forearm
   │  │     └─ item_bag             optional: a cloth shopping bag hanging from the hand
   │  ├─ arm_r
   │  │  └─ fore_r
   │  │     ├─ sleeve_r             optional
   │  │     ├─ item_glass           optional: a small glass of chai held in the hand
   │  │     └─ item_phone           optional
   │  ├─ dupatta, apron, shawl      optional
   ├─ skirt             optional: the lower half of a kurta, a saree or a lungi, covering the thighs
   ├─ leg_l             pivot at the hip
   │  └─ shin_l         pivot at the knee (the foot is part of it)
   ├─ leg_r
   │  └─ shin_r
```

Every optional part is in the file and visible; the engine hides the ones a person does not wear. Colours: `p_skin`, `p_hair`, `p_top` (torso, upper arms, sleeves), `p_bottom` (legs, skirt), `p_shoe`, `p_accent` (dupatta, apron, shawl, cap, turban, headscarf, bag). Bare forearms and hands are `p_skin`. No colliders, points or lights. Under 6,000 triangles.

### 8.6 The room, added

- `bedclock`: a chunky retro digital alarm clock on the bedside table, about 0.24 wide × 0.13 high × 0.11 deep (bigger than life so it reads), turned to face the room. Its face is `sign_bedclock` (0.18 × 0.08). `pt_clock` just above it: `kind: "thought"`, label "Clock", radius 0.9.
- The cat's bowl is no longer knockable. `bowl` (static, steel, 0.28 across, 0.09 high) where `dyn_bowl` was, with its own child node `bowl_food`: a mound of kibble filling the bowl, origin at the centre of the bowl's bottom, so the engine can scale it down to nothing as the cat eats. `col_bowl`: a low box.
- `bag_food`: a standing paper sack of cat food, about 0.34 wide × 0.52 tall × 0.18 deep, 0.35 m from the bowl, against the wall. Its **origin is on the floor at the middle of the bottom edge nearest the bowl**, so the engine can tip it toward the bowl. A printed fish or paw shape on the front, the top rolled down and open. `sign_bag` (0.2 × 0.14) on its front. `col_bag`: a box, not a child of the bag.
- `pt_bowl` 0.25 m above the bowl: `kind: "bowl"`, label "Bowl", radius 0.8.

### 8.7 New assets

All follow sections 2 and 3 and 8.1. Names are fixed; details are in each task's brief (`docs/progress/_wave2.md`).

| Task | Assets |
|---|---|
| `room2` | `room` rebuilt with 8.6 |
| `person` | `person` |
| `cars` | `car_a` (small hatchback), `car_b` (old boxy sedan), `car_c` (three-wheeled goods tempo) |
| `wheels` | `scooter`, `bike`, `cycle`, `auto_run` (the auto with a driver, wheels as nodes) |
| `fillers2` | `filler_f` (sweet shop with a flat above), `filler_g` (single-storey clinic with a verandah), `filler_h` (old haveli-style house) |
| `landmarks` | `mandir`, `water_tower`, `kiosk_paan`, `kiosk_milk` |
| `park_play` | `bench`, `swing`, `slide`, `seesaw`, `roundabout`, `bin_penguin`, `park_lamp`, `football` |
| `park_green` | `fountain`, `park_gate`, `fence`, `chhatri`, `tree_a`, `tree_b`, `bush`, `flowerbed` |
| `bazaar_stalls` | `stall_a`, `stall_b`, `stall_c`, `stall_d` |
| `bazaar_props` | `thela_a`, `thela_b`, `sacks`, `light_string`, `basket`, `mandi_gate`, `arrow_sign`, `barricade` |

### 8.8 Engine, added

```
app.traffic   src/life/traffic.js   createTraffic(app, TRAFFIC) -> { vehicles[], fixedUpdate(dt), update(dt), reset() }
app.people    src/life/people.js    createPeople(app, PEOPLE)   -> { list[], fixedUpdate(dt), update(dt), reset(), nearest(world, maxDist) }
app.bowl      src/game/bowl.js      the food bowl
```

- `src/content/traffic.js` (`TRAFFIC`: lanes and the fleet) and `src/content/people.js` (`PEOPLE`: who stands or walks where, how they look, what they say) are content. Their first drafts are written with the modules; the lead places and edits them.
- Update order: fixed step `input.sample → cat.fixedUpdate → flow.fixedUpdate → traffic.fixedUpdate → people.fixedUpdate → physics.step`; frame `… cat.update → traffic.update → people.update → buildings.update → …`.
- What the modules may use: `app.assets.has(name)`, `app.assets.instantiate(name) -> { root, parts }`, `app.render.adopt(root, parts, { paint, signs })`, `app.physics.addMover(node, colliderNodes)` (a body that follows the node), `app.scene`, `app.cat.walker.position / up / velocity`, `app.cat.mode`, `app.time`, `app.events`, `app.audio?.play(name)` (added in this pass: `horn`, `bell`, `crunch`, `pour`, `buzz`, `fan`; an unknown name is silent), `app.ui.speech(id, { text, anchor, seconds })` (a small speech bubble over a person; `anchor` is a function returning a world point; a new call with the same id replaces the old one), `PLANET_RADIUS` and `ROADS` from `layout.js`, and everything in `src/world/frame.js`.
- A module must run when its models are missing: use a plain box or capsule with a toon material (`toonMaterial` from `src/render/toon.js`) in their place.
- Events added: `cat:meow` (the cat meowed; people may react), `person:react ({ id, kind })`, `traffic:honk ({ id })`.

### 8.9 As built (end of the second pass)

**Street section.** `ROADS.main` is 7.6 m wide, `ROADS.cross` 4 m. From the middle of the main street: traffic lane 1.4 m, parked things 3.4 m, kerb 3.8 m, lamps and boards 4.2 m, where people walk 4.9 m (`WALK` in `people.js`, 8.26 degrees of latitude), first doorsteps 5.4 m. Row buildings have their origin at 9.0 m (`north(lon)`, `south(lon)`), his building at 10.4 m, the tapri at 7.6 m. `M` = degrees per metre = 1.685.

**Layout helpers** (`src/content/layout.js`): `frame(lat, lon, heading)` is a flat sheet of paper laid on the ball; `put(frame, x, z, heading)` gives the `{ lat, lon, heading }` of a point on it (x to the right as you look at the frame's front, heading h faces `(sin h, cos h)`); `ring(frame, r, deg, turnBy)`. Exported frames: `GARDEN` (lat -48, lon 0, radius 13), `PLAYGROUND` (lat 45, lon 180, radius 12), `MARKET` (over the north pole; +z runs to lon 90). `building(id, kind, where, wall, boards, paint)` makes one row building; `BOARDS` says which sign nodes each building model has.

**Ground patches.** `PATCHES = { discs, paths }`: at most 10 discs `{ at: [lat, lon], radius, kind: 'grass' | 'sand' | 'paving', ring: [radius, width] }` and 12 paths `{ from, to, width, kind: 'path' | 'paving' }`. `render/ground.js` hands them to the ground shader, which draws them under the roads. The limits are `MAX_DISCS` and `MAX_PATHS` in `render/toon.js`.

**Sign helpers** (`src/content/signs.js`): `board(top, bottom, bg, color, color2)`, `plate(text)`, `note(lines, bg, color)`. `SIGNS` holds only signs that are the same on every copy of a model; every building's boards come from its layout entry.

**One mesh per node.** `core/assets.js mergeColours` joins a node's per-material primitives into one mesh named `<node>_all` with an `aSlot` attribute; the materials ride on `geometry.userData.palette`. `render.adopt` gives such a mesh `paletteFor(...)` (`render/toon.js`, at most `MAX_SLOTS` = 32 colours). Transparent meshes and `col_`, `zone_`, `sign_` nodes are left alone. Code that looks for a mesh by material must look at the palette.

**Culling.** `planet.cull(camera, movers)` runs every frame and hides placement roots, vehicles and people that are behind the planet.

**Fading walls.** `buildings.fadeTime` is the seconds a wall or roof takes to be rubbed out: 0.35 in play, 1.3 for the dive from the title, 0.9 on the way back. `buildings.roomAt` tests true containment before its 0.5 m margin, so a point beside a partition belongs to the right room.

**Props.** `physics.addDynamic` bodies sleep from the first step until something touches them, and again after `physics.reset()`. A woken prop is put back to sleep once it has stayed within 12 mm and about 3 degrees for 30 steps.

**The room.** `fan_blades` (origin on the fan's axis, which is the node's local Z) and `pt_fan` (`kind: "fan"`); `src/game/fan.js` spins the blades and `src/game/bowl.js` runs the bowl. Both are reset by Start over.

**Vehicles and people** as built are described in `docs/progress/traffic.md` and `docs/progress/people.md`; lanes are at -1.4 m (eastbound) and +1.4 m (westbound) in `src/content/traffic.js`.

**Model notes.** An asset whose own name starts with a reserved prefix is fine (`light_string`): `parseParts` does not read the root node's prefix. `mandi_gate` has `sign_mandi`, `barricade` has `sign_barricade`, `arrow_sign` has `sign_arrow` under `dyn_arrow_sign`, each stall has `sign_stall_<x>` and the role colour `paint_cloth`.

