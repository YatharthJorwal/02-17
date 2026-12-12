# Technical contract

The shared agreement between everyone who builds a model or a module. If two parts must agree on something, it is written here once. Change this file first, then the code.

Status: **draft 5 (third pass, 2026-12-02).** Section 8 holds what the second pass added, section 9 what the third pass built; where they differ from sections 1 to 7, the later section wins, and where the code differs from any section, the code is right. Draft 3 notes: Checked against the research on 2026-12-01. `cat`, `room` and `home` are built to it, and the engine core (`src/core`, `src/world`, `src/cat`, `src/camera`, `src/render`) runs them. Where the code and section 5 differ in a detail, the code is right: fix this file.

## 1. World and scale

- 1 unit = 1 metre. The planet is a sphere of radius **R = 28** centred on the world origin (40, then 34; the owner asked for a smaller planet each time). `PLANET_RADIUS` in `src/content/layout.js` is the only place the number lives.
- "Up" at a point is the direction away from the planet centre, except inside a building's gravity zone, where up is that building's own up. `src/world/gravity.js` owns this.
- Rapier world gravity is zero. The walker and every dynamic body are pulled along `-up` at their own position.
- Sizes: cat about 0.45 long and 0.28 at the shoulder (collider: ball, radius 0.16). Human 1.75 tall. Door 0.9 × 2.1. Wall 0.2 thick. Storey 3.0 floor to floor.

## 2. Frames

- **Blender:** Z up, metres. Asset origin = centre of the footprint at ground level. The asset's front faces **−Y**.
- **three.js (after glTF export):** Y up. Blender (x, y, z) becomes three (x, z, −y), so the front faces **+Z**. Measured.
- **Building-local frame:** the asset's own three.js frame. +Y is the building's up, +Z its front (the street side), +X its right. In the Blender floor plans below, "north" is +y (the back) and "south" is −y (the front); these are plan words, not compass directions on the planet.
- **Placement:** `src/content/layout.js` lists `{ id, asset, lat, lon, heading }`. `sphericalToDir`: lat 90 is +Y, lat 0 lon 0 is +Z, lon 90 is +X. `placeOnSphere` puts the asset origin on the surface with local +Y along the radial direction and its front turned by `heading`: 0 faces north, 180 south, +90 west, −90 east.
- **The ground curves away under a flat asset:** d²/56 m lower at distance d from its origin: 0.07 m at 2 m, 0.29 at 4, 0.45 at 5, 0.65 at 6, 0.89 at 7, 1.17 at 8 (one metre on the ground is 2.046 degrees). So every building carries a foundation skirt down to local y = −1.0 (−1.2 to −1.6 for the wider ones, see section 9.1), and every open door sits above the street and needs a **ramp collider** under its visual steps. The walker climbs risers of 0.18 m at most; a ramp always works.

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
- Point `kind` is one of `card`, `thought`, `look`, `lift`, `perch` (see 8.3 and 9.4); what a point does is decided in `src/content/details.js` by its id.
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
app.traffic, app.people, app.dogs, app.props    life and props (8.8, 9.5)
app.cat, app.rig
app.render                                 the render pipeline
app.ui, app.audio
app.flow                                   the state machine
app.time = { elapsed, dt, frame }
app.debug                                  see 5.6
```

### 5.2 Update order (main loop)

Fixed step 1/60 s, at most 4 steps a frame:
`input.sample → cat.fixedUpdate → flow.fixedUpdate (lifts) → traffic.fixedUpdate → people.fixedUpdate → props.fixedUpdate → physics.step`

Every frame:
`tweens.update → physics.syncVisuals(alpha) → cat.update → traffic.update → people.update → dogs.update → props.update → buildings.update → interactions.update → rig.update → ui.update → audio.update → render.render → input.endFrame`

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
| Lead | `CLAUDE.md`, `docs/*.md`, `src/main.js`, and `src/content/*` where no row below claims it |
| Pipeline | `tools/blender/lib.py`, `tools/inspect_glb.mjs` |
| Each model | its `tools/blender/build_<name>.py` and `public/models/<name>.glb` |
| Core | `src/core/*`, `src/world/planet.js`, `physics.js`, `buildings.js`, `interactions.js` |
| Physics proof | `src/world/gravity.js`, `src/world/frame.js`, `src/cat/walker.js`, `tests/*` |
| Cat and camera | `src/cat/cat.js`, `src/cat/puppet.js`, `src/camera/*` |
| Render | `src/render/*` |
| UI and audio | `index.html`, `src/ui/*`, `src/styles/*`, `src/audio/*` |
| Flow | `src/game/*` except `props.js` |
| Life | `src/life/*` (`traffic.js`, `fleet.js`, `people.js`, `person.js`, `dogs.js`) |
| Props | `src/game/props.js`, `src/world/physics.js`, `src/cat/walker.js`, `src/cat/cat.js`, `src/cat/puppet.js` |
| Camera and lifts | `src/camera/rig.js`, `src/game/flow.js`, `src/game/lift.js`, `src/world/buildings.js`, `src/ui/ui.js`, `src/styles/ui.css` |
| Ground | `src/render/toon.js`, `ground.js`, `signs.js`, `src/audio/audio.js` |
| Layout and cast | `src/content/layout.js`, `traffic.js`, `signs.js` (layout); `people.js`, `dogs.js`, `details.js`, `thoughts.js` (cast) |
| Tools and tests | `tools/lint_models.mjs`, `tools/map.mjs`, `tests/*.test.js` (each test file belongs to the task named in 9.9) |
| Third-pass models | `tools/blender/build_villa.py`, `build_site.py`, `build_gali.py` and their GLBs (9.3) |

## 7. Shortcuts taken in the test version

- Filler buildings are shells without interiors.
- The Pagani is a covered car. The DKCC property exists: the enterable `villa` (9.3).
- Sound is synthesised, with no audio files.
- The title is an HTML overlay, not 3D type.
- State lives in memory only; nothing is saved to the browser.
- No phone layout or touch controls.

## 8. Second pass (draft 4)

The owner played the test version and asked for: fading walls, more to do in the room, a smaller and fuller planet with unique buildings, traffic, people, two parks, a weekly market, and HUD buttons (`DECISIONS.md` 43 onward).

### 8.1 The planet is small: nothing big is flat

R = 28 now (34 when this was written; the numbers in section 1 and 9.1 are current). The ground drops d²/2R below an asset's origin. So:

- No asset is wider than 9 m. A park or a market is **many small assets placed one by one** on the sphere by `layout.js`, never one big slab. Their ground (grass, paths, paving) is drawn by the ground shader from `PATCHES` in `layout.js`.
- Every asset that stands on the ground carries its own skirt or legs down to local z = −0.6 (Blender) at least, −1.0 for anything over 5 m wide, so nothing floats where the ground falls away.
- Small things (under 2.5 m) only need to sink 0.1 m into the ground.

### 8.2 Repainting and renaming a placement

A layout entry may carry `paint: { <material name>: "#rrggbb", ... }` and `signs: { <sign id>: <spec as in signs.js> }`. `render.adopt(root, parts, { paint, signs })` then gives that one placement its own colours and its own painted boards. This is how one model becomes many unique buildings, cars and people.

So that this works, a model keeps each **role** on its own palette key and says in its progress file which key is which: the main wall, the painted band at the bottom, the trim, the door or shutter. A model may add role keys with `lib.PALETTE.update(...)`: `paint_wall`, `paint_band`, `paint_trim`, `paint_door`, `paint_body` (a vehicle), `paint_cloth` (a tarpaulin or awning), `p_skin`, `p_hair`, `p_top`, `p_bottom`, `p_shoe`, `p_accent` (a person). These do not count toward the six extra colours.

### 8.3 Interaction kinds

What a point does is decided by `DETAILS[id].kind` in `src/content/details.js`; the `kind` in the GLB is only the fallback. Kinds: `card`, `thought`, `look`, `lift`, `bowl`, `fan`, `lamp`, `bell`, `person`; the third pass adds `perch` and `dog` (9.4). `DETAILS[id].radius` overrides the reach modelled into the point.

A `sign_` plane may be a child of a `dyn_` prop (a knockable arrow board): the engine paints it and it moves with the prop.

### 8.4 Vehicles (`car_a`, `car_b`, `car_c`, `auto_run`)

Front faces Blender −Y. Origin on the ground under the middle of the vehicle. Our own designs: no real make, badge or grille is copied.

- `body`: everything that does not turn, joined. Its main colour is `paint_body`.
- `wheel_fl`, `wheel_fr`, `wheel_bl`, `wheel_br` (an auto has `wheel_f`, `wheel_bl`, `wheel_br`): separate nodes, origin at the wheel centre, axle along X. The engine spins them about X. A wheel is a chunky cylinder with a hub cap that is visibly not round-symmetric (so the spin reads).
- `glow_head` (warm white), `glow_tail` (red): emissive meshes. `light_head`: one light mark 2.2 m ahead of the front bumper, 0.5 m up, radius 4, colour `#ffe9b0`, intensity 1.
- `col_body` (the lower body) and `col_roof` (the cabin): boxes. The cat can jump on the bonnet and the roof.
- No `pt_`, no `dyn_`, no zones. Under 9,000 triangles.

Parked two-wheelers: `scooter` and `bike` are static (a `body` with `col_` boxes, no `dyn_`); only `cycle` is a `dyn_cycle` (12 kg) the cat can knock over (milk, 9.4). Vehicle colliders as built: 9.7.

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

**Street section.** `ROADS.main` is 7.6 m wide, `ROADS.cross` 4 m. From the middle of the main street: traffic lane 1.4 m, parked things 3.4 m, kerb 3.8 m, lamps and boards 4.2 m, where people walk 4.9 m (`W` in `people.js`, 10.03 degrees of latitude at R = 28), first doorsteps 5.4 m. Row buildings have their origin at 9.0 m (`north(lon)`, `south(lon)`), his building at 10.4 m, the tapri at 7.6 m. `M` = degrees per metre = 2.046 (at R = 28). Row positions are re-laid in 9.2.

**Layout helpers** (`src/content/layout.js`): `frame(lat, lon, heading)` is a flat sheet of paper laid on the ball; `put(frame, x, z, heading)` gives the `{ lat, lon, heading }` of a point on it (x to the right as you look at the frame's front, heading h faces `(sin h, cos h)`); `ring(frame, r, deg, turnBy)`. `building(id, kind, where, wall, boards, paint)` makes one row building; `BOARDS` says which sign nodes each building model has. The frames and the town plan are in 9.2.

**Ground patches.** `PATCHES = { discs, paths }`: at most 16 discs `{ at: [lat, lon], radius, kind, ring: [radius, width] }` and 40 paths `{ from, to, width, kind }` (kinds in 9.2). `render/ground.js` hands them to the ground shader, which draws them under the roads. The limits are `MAX_DISCS` and `MAX_PATHS` in `render/toon.js`.

**Sign helpers** (`src/content/signs.js`): `board(top, bottom, bg, color, color2)`, `plate(text)`, `note(lines, bg, color)`. `SIGNS` holds only signs that are the same on every copy of a model; every building's boards come from its layout entry.

**One mesh per node.** `core/assets.js mergeColours` joins a node's per-material primitives into one mesh named `<node>_all` with an `aSlot` attribute; the materials ride on `geometry.userData.palette`. `render.adopt` gives such a mesh `paletteFor(...)` (`render/toon.js`, at most `MAX_SLOTS` = 32 colours). Transparent meshes and `col_`, `zone_`, `sign_` nodes are left alone. Code that looks for a mesh by material must look at the palette.

**Culling.** `planet.cull(camera, movers)` runs every frame and hides placement roots, vehicles and people that are behind the planet.

**Fading walls.** `buildings.fadeTime` is the seconds a wall or roof takes to be rubbed out: 0.35 in play, 1.3 for the dive from the title, 0.9 on the way back. `buildings.roomAt` tests true containment before its 0.5 m margin, so a point beside a partition belongs to the right room.

**Props.** `physics.addDynamic` bodies sleep from the first step until something touches them, and again after `physics.reset()`. A woken prop is put back to sleep once it has stayed within 12 mm and about 3 degrees for 30 steps.

**The room.** `fan_blades` (origin on the fan's axis, which is the node's local Z) and `pt_fan` (`kind: "fan"`); `src/game/fan.js` spins the blades and `src/game/bowl.js` runs the bowl. Both are reset by Start over.

**Vehicles and people** as built are described in `docs/progress/traffic.md` and `docs/progress/people.md`; lanes are at +1.4 m (eastbound) and -1.4 m (westbound) in `src/content/traffic.js`: they drive on the left, so forward × up is the driver's right.

**Model notes.** An asset whose own name starts with a reserved prefix is fine (`light_string`): `parseParts` does not read the root node's prefix. `mandi_gate` has `sign_mandi`, `barricade` has `sign_barricade`, `arrow_sign` has `sign_arrow` under `dyn_arrow_sign`, each stall has `sign_stall_<x>` and the role colour `paint_cloth`.

## 9. Third pass (draft 5)

The owner's notes after the second pass (`DECISIONS.md` 57): a smaller, fuller planet with galis, construction, dogs, the DKCC villa, heavier props, a camera that stays out of walls. Agreed in `docs/progress/_wave3.md`, corrected here by what was built; each task's log is `docs/progress/<task>.md`.

### 9.1 R = 28

- `PLANET_RADIUS = 28`. The ground is d²/56 m below an asset's origin at distance d (table in section 1). Nothing flat wider than about 2.5 m lies on the ground plane.
- A building skirts down to local z = −1.2 (−1.6 if a corner is over 7 m out). A loose thing more than 1.2 m from its asset's origin is sunk by d²/56 or stands on a plinth, step or mat of the asset. Every open door has a ramp collider that reaches the true ground.
- `tests/helpers.js` still has `R = 40`: the older physics tests build their own planet and do not read `PLANET_RADIUS`; the tests of the third pass use 28.

### 9.2 The town plan

Metres along the ground from the middle of the main street (the equator); the poles are 44 m away. A lap is 176 m (158.7 m at the backs of the rows). `M` = 2.046 degrees per metre. `LAYOUT` has 403 entries. `PLANET_RADIUS`, `M`, `ROADS`, `GALIS`, `PLOTS`, `PATCHES`, `LAYOUT`, `START`, `frame`, `put` and the frames `GARDEN`, `PLAYGROUND`, `MARKET`, `VILLA`, `SITE` are exported from `src/content/layout.js`.

| Where | Metres from the equator |
|---|---|
| Traffic lanes | +1.4 (east), −1.4 (west); the street is 7.6 m wide |
| Parked things / kerb / lamps and boards / where people walk | 3.4 / 3.8 / 4.2 / 4.9 (`W` in `people.js`) |
| Doorsteps, where a gali starts | 5.4 |
| Row origins | 9.0 (his building 10.4, the tapri 7.6) |
| Backs of the rows | 12.5 (backs 0.3 m apart; slack goes between buildings, never into a gali) |
| Back lane, middle | 17.2, 2.8 m wide (15.8 to 18.6), both sides |

- **Rows.** `row(side, quarters)` lays each side in four quarters between anchors (lon 0, the cross street at ±90, lon 180) from each building's drawn width (`WIDE`) plus 0.3. 13 unique row buildings a side; names and house numbers are unique. Row items: `bld(...)`, `slot(w, make)`, `gali(id, dress)`, `plot(...)`. `row()` warns in the console when a quarter is overfull.
- **Galis.** Ten, five a side, 2.8 to 3.0 m wide at 9 m: lon 0 south (to the garden), ±15 north (either side of his building), 180 north and south, 52 N, −126 N, 47 S, −44 S, 136 S. `GALIS = [{ id, side: 'north' | 'south', lon, from: 5.4, to: 17.2, width }]`. Each has a `gali` path in `PATCHES`, `gali_patch` / `_b`, a clothesline (slanted where the lane is narrower than the poles' 3.4 m collider spacing) or `clothesline_b`, usually a `gali_lamp`, and its own dressing (cycles, charpai, dustbin, water drum, crates, sacks).
- **Back lanes are ring roads.** `ROADS` is `[main, cross, lane_n, lane_s]`; `ROADS[0]` must stay the main street (`people.js` and `traffic.js` read it). An entry may carry `at` (metres from the great circle of its `normal`, positive on the normal's side) and `kind`: the shader then tests the distance from that circle of latitude and paints it with the patch colours of `kind` instead of asphalt (`MAX_ROADS = 4`, uniform `uRoadInfo`; an empty slot has width −1). Six `gali_lamp`s along each lane (`lane_lamp_n_*`, `lane_lamp_s_*`).
- **North cap.** The mandi over the pole: `MARKET` frame (+z runs to lon 90), 18 slots 4.0 m apart from −16 to 16, stalls at x ±4, `mandi_gate`s at z ±19.5, barricades at 21.5 to 22. Five slots are shut (four `stall_covered`, one `thela_covered`, each its own `paint_cloth`). Price slates are dealt per stall kind (`SLATES.a` vegetables, `b` fruit, `c` cloth and bangles, `d` snacks). Behind his window (lon 0 to 4) only low things (`plot_back_*`, a tree) and the `water_tower` (lon 8, 34 m), so his view stays open. `SITE` frame (25 m, lon −30, facing the lane): yard x −7.3..6.9, z −7.2..4.5, fenced on three sides with 13 `site_fence`, a `dirt` disc. Four back-lane houses `back_0..3` at 22.8 m. `PLAYGROUND` frame (29.5 m, lon 180, gate +z to the south), radius 8.5.
- **South cap.** `GARDEN` frame (30 m south, lon 0, gate +z north), radius 10. `VILLA` frame (31.3 m south, lon 180, +z north): walls at x ±11.35, z ±10 (28 `villa_wall`; the side walls stand 0.25 m out so the corners stay inside the overlap test's joint slack), gate mid-front with `villa_sign` beside it, the house at z −4, pool left and pergola right of the walk, two loungers, three olives, three agaves, five bollards, a `lawn` disc, a `stone` walk and terrace. The southern cross street (4 m) runs between the garden's railing and the villa's back wall; six houses `sx_*` face its arms 13.2 to 25 m from the pole, with `lamp_x2` and `lamp_x3`.
- **Plots.** Two empty row plots with building materials (`plot_n` lon ~105, `plot_s` lon ~−140); `PLOTS` holds their middles (each gets a `dirt` disc).
- **Ground patches.** Disc kinds: `grass`, `sand`, `paving`, `dirt`, `lawn`, `stone`. Path kinds: `path`, `paving`, `gali`, `dirt`, `stone`. Limits `MAX_DISCS = 16`, `MAX_PATHS = 40` (`render/toon.js`); in use 11 and 21. A `gali` path draws its drain along its right-hand edge walking `from` to `to`. `ground.js` leaves out a patch of an unknown kind; slots fill from the front and an empty slot is all zeros (the shader's loops `break` at the first empty one).
- **Fleet.** `src/content/traffic.js` `types` lengths: `car_a` 3.5, `car_c` 3.65 × 1.7, `auto_run` 2.95 × 1.45.
- **Cast.** `PEOPLE` has 33 people (no two with the same paint and wear: `lookKey`), `DOGS` 7. People tied to a placement (`at.placement`) are not checked by the layout test.
- Things placed by hand outside `row()` (street furniture, lane lamps, trees, back houses) are in lon or `mainN(m, d)` / `mainS(m, d)` (m along the street, d from its middle): if a quarter's items change, rerun `tests/layout.test.js` and look at the street map.

### 9.3 New assets

| Task | Assets |
|---|---|
| `villa` | `villa`, `villa_sign`, `villa_gate`, `villa_wall`, `villa_pool`, `villa_pergola`, `villa_lounger`, `villa_olive`, `villa_agave`, `villa_bollard` |
| `site` | `site_frame`, `plot_slab`, `site_fence`, `sand_pile`, `gravel_pile`, `cement_bags`, `brick_stack`, `mixer`, `rebar_bundle`, `water_drum`, `tasla` |
| `gali` | `dog`, `clothesline`, `clothesline_b`, `gali_patch`, `gali_patch_b`, `gali_lamp`, `charpai`, `stall_covered`, `thela_covered` |
| `shops` (changed) | `room` (chair `mass 14` + `slide 1`, thin glasses and cable, `pt_perch_case`), `filler_f` (sweets inside a glass counter), `tapri` (no coplanar faces; `col_matka`, `col_step`; the pot is static) |
| `person` (changed) | `person` (new parts, 9.5), `bench` (`pt_perch`), `basket`, `crate` (loose fruit), `arrow_sign` (square foot), `dustbin`, `bin_penguin` (mass 45) |
| `vehicles` (changed) | `car_a`, `car_b`, `car_c`, `auto`, `auto_run`, `car_cover` (new colliders, 9.7), `scooter`, `bike` (static), `cycle` (`spawn_milk`) |

Facts the engine or the layout depends on:

- **`villa`** (shell 11.0 × 7.3, plinth 11.6 × 8.3, skirt −1.6, slabs as `home`, 21,690 triangles). Rooms `v_living`, `v_dining` (floor 0), `v_study`, `v_bed`, `v_deck` (floor 1); `zone_gravity`; the front and +X glass and piers are `f0_cut` / `f1_cut` with `hide_in`. `front_door`, `stair` (floating oak treads; `col_stair_ramp` 34 degrees, a 1.2 m landing, a rail on the open side), `col_entrance_ramp` to the true ground. Perches `pt_perch` (sofa) and `pt_perch_bed`. `glow_fire`, four `light_` marks, `cam_villa`. The glass is a `BLEND` material the engine leaves alone. The cat can still jump off the deck (rails 1.0 m, jump 1.15 m).
- **`villa_sign`**, **`villa_gate`**: `sign_dkcc` (1.5 × 0.5 and 0.9 × 0.3), `pt_dkcc` (`card`, radius 1.8). `villa_pool`: `pt_pool` (`thought`), `col_water` just under the surface. `villa_lounger`: `pt_perch`. `villa_bollard`: `pt_lamp`. `villa_wall` is 3 m long, one `col_wall`.
- **`site_frame`** (8.0 × 7.0, slab tops 0.10 / 3.10 / 6.10; floors 0, 1, 2 with rooms `s0`, `s1`, `s2`; 12,678 triangles). The only way up is the hoist (9.6). `col_ramp` (21 degrees) runs from the ground slab to the true ground; the kerbs of floors 1 and 2 have 0.4 m colliders (`col_kerb<f>`), open at the gates. `spawn_worker_0` (floor 0), `spawn_worker_1` (floor 1), `sign_site` 1.6 × 1.0, `sign_hoist` 0.5 × 0.3, `light_site` (flicker). The stair slab is barred off (52 degrees, not walkable).
- **`plot_slab`** (6.0 × 5.0, nothing over 1.1 m; berm hulls let the cat walk up from the curved ground). `cement_bags` has `dyn_bag` (6 kg); `brick_stack` `dyn_brick_1..3` (1.5 kg); `tasla` one `dyn_tasla` (1.2 kg); `mixer` has a `drum` node (axis = local Z); `paint_body` on the fence and the mixer.
- **`dog`**: tree as in 9.5; colour keys `d_coat`, `d_patch`, `d_dark`; 1,688 triangles; modelled standing.
- **`clothesline`** (poles 3.2 m apart as modelled, 3.4 m as colliders; lowest hem 1.83 m) and **`clothesline_b`** (2.2 m, hem 1.88): one node `clothes` (origin on the line) that `props.js` sways; colour keys `cloth_1` to `cloth_4`. `gali_patch(_b)`: 2.6 × 3.0, colliders no higher than 0.08 m. `gali_lamp`: `pt_lamp` (`lamp`), flickering `light_bulb`. `charpai`: `pt_perch` + `spawn_perch`, and `spawn_sleep` (its forward, +Z in three, runs from the feet to the pillow, along +X). `stall_covered`: `col_step` then `col_body`.
- **`filler_f`** (sweet shop): `sign_qr_f`, `sign_menu_f` on the counter top, `counter_glass` (`BLEND`), `spawn_sit_f` on a stool facing the street, `col_guard_shop` and `col_guard_kadhai` (people see through them; they keep the cat out of the shop and the kadhai). The second sweet shop (Annapurna) has its own `signs` in its layout entry.
- **`room`**: `dyn_chair` extras `{ mass: 14, slide: 1 }` with three `col_` children (seat, back and `col_chair_base`: without the base the cat walks under the seat and never pushes it); `pt_perch_case` (label "Sit on the PC", radius 1.6 so it is found from the floor in front of the desk) and `spawn_perch_case`.
- **Palette keys added** (not role keys): villa `stone_a`, `stone_b`, `travertine`, `oak`, `bronze`, `pool_water`; site `sand`, `bamboo`, `net_green`, `rust`, `bag_paper`, `dirt`; gali `jute`, `bulb_warm`, `brick`, `rust`, `puddle`, `flag_stone`. Role keys added: `d_coat`, `d_patch`, `d_dark`, `cloth_1..4`.

### 9.4 Interaction kinds

- `perch` (registered in `src/game/props.js`): a point `pt_perch` (or `pt_perch_<x>`) finds `spawn_perch` (`spawn_perch_<x>`) in its own placement; the cat hops onto it in 0.4 s, faces the spawn's local +Z and sits (`cat.perch(position, heading)`, `cat.perched`, puppet mode `sit`). Any move or jump key stands it up (`cat:stand`). `app.interactions` is switched off while it sits, so the label hides, and `cat:stand` switches it back on. Perches: `bench` (an end, x −0.5; `spawn_sit` in the middle is for people), `charpai`, the villa's sofa and bed, `villa_lounger`, his PC case. Radius 1.2, label "Sit".
- `dog` (registered in `src/life/dogs.js`): the point `dog_<id>`, label "Sniff", radius 1.2, is pushed onto `app.interactions.points` by the module.
- `src/game/flow.js` handles `lift`, `thought`, `card`, `look`, `bowl`, `fan`, `lamp`, `bell` (8.3) and says the thoughts `hoist_first`, `villa_first` and `perch_first` once each.
- A point only takes focus when the cat is in the same room zone as the point (or both are outside).

### 9.5 `app.props`, `app.dogs`, people, weight

```
app.props   src/game/props.js   createProps(app) -> { fixedUpdate(), update(dt), reset() }
app.dogs    src/life/dogs.js    createDogs(app, DOGS) -> { list[], update(dt), reset() }    list item: { root, ... }
```

- **Props.** Bushes (`bush` placements; node `leaves`, else the root's first child) breathe within 25 m of the camera (stepped, 12 poses a second) and rustle (0.5 s shake, `app.audio?.play('rustle')`, at most every 0.4 s) when the moving cat is within 0.6 m of their centre. Any placement with a node `clothes` sways. Every `dyn_cycle*` is watched: tipped more than 55 degrees (`tipped(up, ground)`), a white toon disc (`puddleRadius(t)`: 0.05 to 0.55 m over 2.5 s in 1/12 s steps) grows on the sphere under its `spawn_milk`, `splash` plays once and a point `milk` (`thought`) is added. `reset()` (Start over) removes puddles and points. Pure and tested: `tipped`, `puddleRadius`, `sway`.
- **Weight.** `walker.js` exports `PUSH_LIMIT = 25` and `pushImpulse(bodyMass, catMass, closing)`: Rapier's own character pushing is off, the walker pushes by hand and gives nothing to a body of 25 kg or more (the cat can still jump on it). `dyn_` extra `slide: 1`: rotation locked, linear damping 6 (`SLIDE_DRAG`), so the body stops when the cat stops. `physics.step` clears a body's forces before putting it to sleep (`rest(body)`); without that a still prop sinks when the cat leans on it. `physics.raycast(origin, dir, maxDist, standing = false)`.
- **People** (`src/life/people.js`, `person.js`). `shouldReact(mem, { now, dist, meow, poke, seen, near })`: a person reacts to the cat, a meow, and the head turns, only if `seen` (the cat is not in a building the person is not in, and a ray from the head to the cat meets no fixed collider; people, dogs and `col_guard*` are see-through); a poke always works. `entry.near` overrides the 2 m reaction distance. People hidden by `planet.cull` skip their puppet but keep walking. Walkers on loops stay exactly on their loop (a loop is points about 12 m apart; tested over 50 laps); open-path walkers turn about `up` at the ends (`turnToward`). `people.through` is the Set of collider handles sight passes through; dogs add theirs. `placeAt(app, root, at)` places a root by `{ lat, lon, heading }` or `{ placement, x, y, z, heading }`. `lookKey(look)` is a look's identity.
- **Person, new optional parts** (all in `person.glb`; the engine hides the unworn): `skirt_sit` (child of `hips`, shown instead of `skirt` in the poses `sit` and `sleep`), `helmet` (own colour `auto_yellow`), `vest`, `item_broom` and `item_stick` (children of `fore_r`; the `sweep` pose aims the broom), `item_tasla` (on the head).
- **Dogs.** `DOGS = [{ id, at: { lat, lon, heading } | { placement, x, y, z, heading }, paint: { d_coat, d_patch }, scale, lines }]`. The model: `dog_root > body > head (ear_l, ear_r, eye_l, eye_r, snout), tail, leg_fl, leg_fr, leg_bl, leg_br`, faces Blender −Y, about 0.75 long. Pure `DOG_POSES`, `dogPose(state, t)`, `stepDog(mem, { dt, dist, meow, poke })` -> `'woof' | 'whine' | null`. States: sleep; peek (the cat within `PEEK` 1.5 m: an eye opens, an ear turns); alert (a meow within `HEAR` 4 m: head up, ears prick, `whine`, for 5 s); greet (a sniff: head up, tail thumps for 3 s, `woof`, a speech bubble from `lines`). It never gets up. One low `col_dog` box via `addMover`. With no `dog.glb` it is three toon boxes. A dog's body sinks by the height of the top of `leg_fl`, which must be a direct child of `body`.

### 9.6 Camera, Begin, lifts

- **The camera never goes inside anything.** After easing, `keepClear()` in `rig.js` casts the line of sight and four rays to the corners of a 0.25 m box round the camera against the drawn, opaque, unfaded meshes (not `sign_`, `col_`, `light_`, `glow_`) of placements, vehicles and people whose bounding sphere is in reach (gathered once, lazily), plus the old physics ray. The camera is pulled in at once (`pullIn(want, nearest, margin = 0.2, min = 0.6)`, pure) and let out by the normal easing; when blocked even at 0.6 m the pitch rises (`lift`) and eases back. Near plane 0.05. No allocation per frame.
- **Begin after the title** (flow state `return`; the first Begin is still the intro): the title hides, the camera flies round the planet at title distance to straight above the cat (`turnTime(angle)`, pure: 0.8 to 1.6 s), `ui.pin({ anchor })` pulses a hand-drawn ring for 0.9 s (`ui.unpin()`), then `rig.setMode('follow' | 'interior', { blend: 1.6 })` dives and play starts at 80% of the dive. A key or click after 0.25 s skips to play. Flow states: `loading`, `title`, `intro`, `play`, `look`, `lift`, `return`.
- **Lifts for any building.** `createLift(app, placementId)` (`src/game/lift.js`; pure `parseStops`, `nextStop`, `stopOfPoint`) -> `{ floor, busy, label(at), use(at), reset(), fixedUpdate(dt) }`. `flow.lifts` is a Map by placement id: one lift for every placement with a `lift_cabin`; a `lift` point goes to the lift of its own placement (`pt.placement`). `lift_cabin`: extra `stops` = cabin heights in the building's own up, ascending (`"0.10,3.10,6.10"`); `lift_gate_<i>` per stop (see-through grille with a `col_` child, modelled closed, folds towards +Y; extra `width`, default 1.2); a point per stop, `kind: "lift"`, whose stop is the **trailing digit of its id** (`lift_0`, `lift_1`, `pt_hoist_0..2`). **His building has no `stops` extra and its cabin rests upstairs; a cabin with `stops` rests at the ground (the hoist).** Activating a point where the cabin is not **calls** it (label "Call the lift", no input lock, sound `hoist`); otherwise the label is "Go up" or "Go down", the cabin turns round at the ends, a storey takes 3.2 s, and the cat rides carried: its offset from the cabin centre is clamped to 0.4 m before the gate shuts.
- **Three levels.** `buildings.js` `maxFloor` is the higher of (top tagged `floor` − 1) and the storey of the highest room zone (`storeyOf`): `home` stays 1, `site_frame` is 2 (on floor 1 the floor-2 slab is rubbed out; on floor 2 nothing is).
- The `thought` and `bowl` handlers in `flow.js` stop after their await if Start over ran meanwhile (tween `killAll` resolves every awaited promise).

### 9.7 Vehicles

- **Every vehicle is climbable** from any side, onto the bonnet or load bed and the roof, and its top can be walked. Colliders are boxes that follow the silhouette: `car_a` `bumper_f nose bonnet body tail bumper_b windscreen roof hatch`; `car_b` `bumper_f body bumper_b windscreen roof rear_window`; `car_c` `bumper_f nose cab step_l/r board_l/r head_board bed tailgate tarp sack rear_step`; `auto` and `auto_run` `bonnet cab body back deck roof`; `car_cover` terraces `cover_45 … cover_105` and `wing`. Visual lengths now: `car_a` 3.48, `car_c` 3.66, `auto` and `auto_run` 2.95 (parked autos need 0.25 m more behind).
- The walker counts itself grounded only on slopes up to about 35 degrees (Rapier climbs to 50): a collider slope between 35 and 50 traps the cat. Windscreens are over 50 degrees (it slides off); terraces and ramps are 35 or less. Steps under 0.12 m wide are not auto-stepped. The cat jumps about 1.15 m.
- **Riding.** Each fixed step `traffic.js` finds the vehicle the cat stands on (cat grounded, and a 0.4 m ray down from its centre hits that vehicle's mover body), flags the cat as that vehicle's `rider` (the pure `fleet.step` ignores an obstacle whose `rider` is its own id; other vehicles still stop for the cat), and after placing the vehicles calls `app.cat.walker.shift(delta)` with the vehicle's motion of the cat's point (old frame to new frame, so the turn round the planet is carried). The ridden vehicle is put back at its last fixed pose before the delta is read, not at its drawn (interpolated) pose. `walker.shift(delta)` moves the walker and its body and keeps its own velocity.
- Vehicles drive on the left (+1.4 m eastbound, −1.4 m westbound); parked motor vehicles have headings to match.

### 9.8 Signs, sounds, events

- **Signs** (`render/signs.js`): a line `{ scribble: true, size, color }` is a wobbly pen stroke (its `text` is ignored); `spec.qr: true` draws a made-up code square (17 × 17, not scannable) with half the lines (rounded up) above and the rest below. Seeded from the node name and the line texts: the same name with the same lines looks the same, so a copy that should differ needs its own name or lines. `src/content/signs.js` adds `dkcc` (`glow: true`), `site`, `hoist`, `qr_f` ("PeeTM"), `menu_f`, and the helper `menu(title, dishes)`.
- **Sounds** (`audio.js`): `rustle`, `woof`, `whine`, `splash`, `clatter`, `thud`, `hoist`, `shoo`. `meow` is one of five voices (`MEOWS`: chirp, plaintive, question, grumpy, double), never the same twice in a row, peaks 0.28 to 0.34, master 0.7, ambience 0.06. `play` debounces the same name (0.05 s, meow 0.3 s).
- **Events added**: `cat:stand` (the cat got up from a perch), `ui:meow` (the HUD button), `ui:card (true)` (a card opened), `ui:type` (a letter typed in a card). `flow:state` carries the states in 9.6.

### 9.9 Tools and tests

Run from the repo root. A task does not run the dev server or the build.

- `node tools/lint_models.mjs [names...] [--radius 28] [--json | --md]`: per model, floaters, feet above or below the true ground, skirts too short, z-fighting faces, doors nobody can reach, triangle and node counts (flags over 25,000 and 400). `--md` regenerates `docs/progress/lint.md`; keep its hand-written section on what is left and why. Known false alarms: hanging things (garlands, bulbs, clothes), round tyres, undersides below 0.6 m.
- `node tools/map.mjs [--png]`: writes `tools/blender/out/map-north.svg`, `map-south.svg`, `map-street.svg` (and `.png` with `--png`; that folder is not in git): the town from `layout.js` with true GLB footprints, roads, patches, people, dogs and walkers' paths. Works for any `PLANET_RADIUS`. It also exports the geometry helpers the layout test uses (`placements`, `modelOf`, `standingPoint`, `walkPoints`, `toPng`, ...).
- `npx vitest run [file]` (`npm test`). `layout.test.js`: unique ids, a GLB per asset (`PENDING` empty), no overlapping solid footprints (`ALLOW` of `[a, b, why]`, empty), a clear carriageway within 3.4 m of the equator, `PATCHES` inside the shader limits, nobody standing in a solid, walkers clear of what is on their way. The others: `ground`, `props`, `props-game`, `fruit`, `lift`, `rig`, `people`, `dogs`, `traffic`, `vehicles` (every vehicle's top is walkable), `villa` (the walker goes through every room, up the stair and out), `site` (ramp, three stops, gates, slab edges), `content` (every board and point has something to say), and the older `house`, `gravity`, `frame`, `walker-sphere`. The model tests load the real GLBs' `col_` boxes into Rapier on a ball planet and drive the real walker.
- **Walkers bulldoze.** A walker is a 0.4 m box that nothing stops, so `layout.test.js` also keeps every solid footprint (knockable ones too) at least 0.23 m from every `walk` path, sampled each 0.25 m. People walk 4.9 m from the middle of the street: park two-wheelers on the pavement at 3.85 m, nearly parallel to the kerb, and keep loose chairs behind the doorstep line (5.4 m). Other new tests: `villa.test.js`, `site.test.js` (the real walker through the real GLB), `fruit.test.js` (basket and crate spill), `content.test.js` (signs, points, cast and links against the models), `rig.test.js`.

## 10. World update, 12 December 2026

These changes supersede the corresponding third-pass descriptions in section 9.

- Layout has 405 placements, 10 galis 2.27 to 2.47 m wide at 9 m, three cycles, 41 people and seven dogs. The vacant plots now contain houses. The two narrow houses filler_i and filler_j use the baithak room, with the house plate hidden alongside the front wall.
- The site_frame model has 13,002 triangles. Its open stair connects floors 0 and 1 in both directions. Use the hoist to reach floor 2. Hide people on higher floors of the current building with the cutaway. The front villa wall stays visible on v_deck.
- A tipped cycle exposes a drink point once per reset. The stall_fish model provides the fish point and detachable fish_take mesh. Its temporary bite point follows the cat across room boundaries. A theft emits cat:stoleFish. Finishing either action emits cat:ate with milk or fish. The props reset restores the tray and removes transient points.
- Speech bubbles use a per-actor sequence. Theft reactions rotate independently. Milk and fish callbacks are used on the next appropriate encounter. Start over clears pending replies, counts and visible speech.

## 11. Follow-up to the world update

- 380 placements, seven galis confined to the house rows from 5.4 m to 12.5 m. Both back roads use paving. Keep the garden, playground, milk booth and villa approaches free of gali props.
- The construction frame includes three hoist zones sharing rooms s0 through s2. Use the same angled SITE_DIR and 12.5 m target distance as the slab at the gate and throughout the ride. Hide hoist_roof and hoist_boom near the gate and restore them on exit. Slender pole colliders only pass camera queries, leaving character physics intact.
- The villa has four front steps and a wider 20-tread interior flight. The villa_pool model provides the basin at 0.02 m and rim at 0.20 m. The game adds a surface at 0.167 m, driven by game/pool.js. Wet state comes from local paw height. Entry creates a splash, walking creates waves, and Start over clears both.
