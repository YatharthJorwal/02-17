# Bruno Simon's folio-2025: how the code works

A study of the source of bruno-simon.com, read for technique. Read this before building the game loop, interactive points, modals, physics props, camera, loader, audio or input for 02:17.

- **Source:** https://github.com/brunosimon/folio-2025, MIT, copyright 2025 Bruno Simon. Commit studied: `70764a94756cc4de564e493c8ba46c4b5fe03ed1` (2026-11-04).
- **How it was studied:** shallow clone, read only. Nothing was installed or run. Behaviour described here is read from the source, not observed in a browser. GLB naming was checked by parsing the JSON chunk of ten `.glb` files.
- **Local clone:** `C:/Users/User/AppData/Local/Temp/claude/41426b69d7a004c1/968bdf6a-66bd-4a2c-939e-d9cecf09ec8d/scratchpad/bruno-folio/repo`. It sits in a temp folder and may be gone; re-clone at the commit above. File paths below are relative to that repo.
- **His stack differs from ours.** He uses three.js `WebGPURenderer` with TSL node materials, `@dimforge/rapier3d` 0.19, GSAP, Howler, Stylus, Tweakpane. We use `WebGLRenderer` and GLSL, so take the patterns and write our own code. Section 12 maps his TSL idioms to GLSL.
- **His world differs from ours.** His is a flat island with Y up, a car, and a camera at a fixed compass angle. Ours is a sphere of radius 40 m, a cat, and gravity per body. Every pattern below that assumes "XZ plane" or "Y is up" needs the sphere version given under "What we should adopt".

## Findings that matter most

1. One `Game` singleton owns about 45 systems. Each system subscribes to one `tick` event with a **numeric priority**, and that list of priorities is the whole game loop (section 1.3).
2. Blender objects carry their behaviour **in their names**: `...PhysicalDynamic`, child colliders named `cuboid*`, `tube*`, `hull*`, and empties named `ref*` that code looks up by name (section 1.5).
3. An interactive point is three small things: a 2.5 unit distance test that runs only after the player has moved 0.2 units, a shader-drawn marker with three states, and a canvas-text label (section 2).
4. Opening a modal **does not pause or blur the world**. It only swaps the active input filter (section 3).
5. Physics uses a **variable timestep** and time runs at 2× speed. Props start asleep, are put back to sleep when far from the camera, and remember their starting transform for reset (section 4).
6. Loading is **two batches**: 4 tiny files, then 40 files in parallel with the Rapier import. Audio starts on the click that begins play (sections 6, 7).
7. Night has **no point lights**. It is a tinted directional light, tinted shadows, fog that fades into a gradient background, and emissive meshes pushed over the bloom threshold (section 8).
8. Shipped models are small: 32 compressed `.glb` files total 1.09 MB (section 1.5).

---

## 1. Project structure

### 1.1 Layout

| Path | What it holds |
|---|---|
| `sources/index.html` (890 lines) | All DOM UI: canvas, menu, every modal, touch buttons. No framework. |
| `sources/index.js` | Creates `new Game()`. |
| `sources/Game/Game.js` (276) | The singleton, boot order, `reset()`. |
| `sources/Game/*.js` | One class per system: `Ticker`, `Time`, `Events`, `Inputs/`, `Physics/`, `Objects`, `View` (camera), `Rendering`, `Audio`, `Modals`, `Menu`, `InteractivePoints`, `Zones`, `Respawns`, `Reveal`, `Overlay`, `Quality`, `Cycles/`, `Lighting`, `Fog`, `Materials`. |
| `sources/Game/World/*.js` | Things in the world: `Intro`, `Grass`, `Bricks`, `Lanterns`, `PoleLights`, `Trees`, `Scenery`. |
| `sources/Game/World/Areas/*.js` | One class per place on the map, all extending `Area`. |
| `sources/data/*.js` | Content as plain data: projects, social links, achievements. |
| `sources/style/*.styl` | One stylesheet per UI part. |
| `static/` | Served assets. Each model has `name.glb` and `name-compressed.glb`; each texture `.png` and `.ktx`. |
| `resources/` | Source `.blend`, Substance and Photoshop files. Not served. |
| `scripts/compress.js` | Asset compression (section 1.5). |

### 1.2 The singleton and boot

`Game` is a classic singleton: the constructor returns the existing instance, and every other class starts with `this.game = Game.getInstance()`. Systems reach each other as `this.game.physics`, `this.game.view` and so on. There is no dependency injection and no ECS.

Boot order in `Game.init()` (`Game.js:70-216`):

1. Core, no assets needed: scene, debug, loader, quality, ticker, time, day and year cycles, inputs (starting with the filter `intro`), audio, notifications, ray cursor, viewport, modals, menu, renderer (`await renderer.init()`).
2. **Batch 1**, four tiny files: respawn positions, the palette texture, two small textures. They are also `<link rel="preload">` in the HTML head.
3. Camera, post-processing, `rendering.start()`. Frames are now drawn. `World.step(0)` builds only the grid floor and the intro ring.
4. **Batch 2**, 40 files, started together with `import('@dimforge/rapier3d')`. Progress drives the intro ring.
5. Physics, player, zones, interactive points, achievements, then `World.step(1)` builds everything visible.
6. On high quality with WebGPU, `PreRenderer.render()` draws the whole scene once into a 32 px cube target with every hidden object made visible, to compile all shaders before play.
7. Three frames later, `reveal.updateStep(0)` starts the intro (section 5.4).

`World.step(2)` runs after the intro and creates what can wait (his multiplayer messages).

### 1.3 Ticker, time and tick order

`Ticker.js` is driven by `renderer.setAnimationLoop`. It computes `delta = min(now - last, 1/30)` and publishes `delta`, `elapsed`, and scaled versions (`deltaScaled = delta × scale`), plus a 30-frame average. It also offers `wait(frames, callback)`, used widely for "do this next frame".

`Time.js` sets `scale = 2`: **game time runs at twice real time**, and `gsap.globalTimeline.timeScale` is set to the same value so tweens match. A "bullet time" helper eases the scale to 0.5 and back. Audio playback rate follows the scale.

Systems subscribe with `ticker.events.on('tick', fn, order)`. Lower order runs first. Orders in use:

| Order | Systems |
|---|---|
| 0 | Time, Inputs (poll pointer, gamepad, touch stick) |
| 1 | Player, before physics: read actions into accelerate, steer, brake |
| 2 | Vehicle, before physics: apply forces |
| 3 | Physics step, then drain contact events |
| 4 | Objects: copy awake bodies to meshes; reset fallen ones; sleep far ones |
| 5-6 | Vehicle and Player, after physics: read position back |
| 7 | View (camera) |
| 8 | Intro, day cycle, zones |
| 9 | Lighting, interactive points |
| 10 | Areas, fog, reveal, grass, per-prop "needs update" flags |
| 13 | InstancedGroup: write instance matrices |
| 14 | Audio |
| 998 | Rendering |

The readme lists the same order with each system's dependencies in brackets. That list is the design document for the loop.

### 1.4 Events

`Events.js` is 64 lines: `on(name, callback, order = 1)`, `off(name, callback?)`, `trigger(name, args)`. Callbacks are stored in a sparse array indexed by order, so iteration is ascending by order. Every system that others react to owns an `events` instance: ticker, viewport (`change`, and `throttleChange` 400 ms after the last resize for expensive recomputation), inputs, modals, menu, zones, areas, quality, audio (`muteChange`), day cycle.

### 1.5 Blender exports

Conventions, as parsed by `Objects.getFromModel()` (`Objects.js:116-221`), `References.js` and `InstancedGroup.js`, and confirmed in the `.glb` files:

| Convention | Meaning | Seen in the files |
|---|---|---|
| Object name contains `Physical` | Has a rigid body. `Dynamic` or `KinematicPositionBased` in the name sets the type; otherwise fixed. Those words are stripped from the name after parsing. | `couchPhysicalDynamic`, `bridgePhysicalFixed`, `refObstaclesPhysicalKinematicPositionBased` |
| Child named `cuboid*`, `tube*`, `ball*`, `hull*`, `trimesh*` | A collider. Unit primitives sized by the child's **scale**: cuboid half extents = scale × 0.5; tube → cylinder (half height = scale.y × 0.5, radius = scale.x × 0.5); ball radius = scale.y × 0.5. `hull` and `trimesh` use the child's vertices. The child is removed from the visual. | 191 `cuboid`, 43 `tube`, 2 `hull` nodes in `areas.glb` |
| Custom properties (glTF `extras` → `userData`) | `mass`, `friction`, `restitution`, `category`, plus flags `preventAutoAdd`, `preventFrustum`. Also free data, e.g. `{ size, color, texture, hasEnd }` on `refLine`. | 76 nodes with extras in `areas.glb` |
| Name starts with `ref` or `reference` | A named anchor. Regex `^ref(?:erence)?([^0-9]+)([0-9]+)?$`; the key is the rest in lower camel case with trailing digits dropped, so `refInteractivePoint.001` and `.002` land in one array under `interactivePoint`. | `refInteractivePoint`, `refZoneBounding`, `refZoneFrustum`, `refCenter`, `refCheckpoints` |
| `respawnX` empties in their own file | Named spawn points. | 18 in `respawnsReferences.glb` (2.8 kB) |
| `areas.glb` root children named per area | `Areas.js` maps a name prefix to a class: `landing` → `LandingArea`. | 13 area roots |
| `xVisual.glb` + `xReferences.glb` | One master model, plus a file of transforms only. Code builds one `InstancedMesh` per sub-mesh. | Trees: 1 body + 6 leaf anchors in Visual, 26 placements in References |
| One file of duplicates | `bricks.glb` is 30 nodes sharing 1 mesh. The first child becomes the base, every child's transform becomes an instance. | 6.8 kB for 30 bricks |
| Material **names** | Code replaces materials by name: `palette` (one shared palette texture; its node is muted in Blender and the texture loaded once in code), `emissiveOrangeRadialGradient`, `redGradient`. Unknown names get a default material built from the glTF colour or map. | 1 palette + a handful of emissive names |

Visual and physical are separate at the level of **children**, not files, in most models: the visual meshes and the collider primitives live under one parent. Separate `Visual` and `Physical` files exist only where the collider is a different shape entirely (`playgroundPhysical.glb` is a single trimesh).

**Compression** (`scripts/compress.js`, run by `npm run compress`): export from Blender uncompressed, then `gltf-transform etc1s --quality 255` (textures to KTX2) followed by `gltf-transform draco --method edgebreaker --quantize-position 12 --quantize-normal 6 --quantize-texcoord 6`. Loose textures go through `toktx` to `.ktx`, with single-channel masks stored as R only. UI images become WebP at quality 80. The env flag `VITE_COMPRESSED` switches which set is loaded, so development runs on raw files.

Sizes: `areas.glb` 3.29 MB → 0.64 MB; `terrain.glb` 730 kB → 26 kB; all 32 compressed models 1.09 MB; 88 `.ktx` textures 3.2 MB. The palette PNG is 362 bytes.

---

## 2. Interactive points

All in `InteractivePoints.js` (663 lines), used by area classes.

### 2.1 Creating one

`interactivePoints.create(position, text, align, state, onInteract, onReveal, onConceal, onHide)`. The position comes from a `refInteractivePoint` empty in the area's model. Example use (`LandingArea.js:43`): the callback opens a modal; another (`SocialArea.js:46`) calls `window.open(url, '_blank')`; another starts a camera cinematic (`ProjectsArea.js:88`).

### 2.2 States

| State | Looks like | When |
|---|---|---|
| `HIDDEN` | Nothing | Before the intro finishes, and during cinematics (`temporaryHide()` / `recover()`) |
| `CONCEALED` | Small marker only | Player is not near |
| `OPEN` | Large marker, label slid out, key icon | Player is within range, or the mouse hovers it |

### 2.3 Proximity

`update()` at tick order 9. It does nothing unless the player has moved more than **0.2 units** since the last test (or a flag forces a test). Then for each point it takes the 2D distance on XZ; within **2.5 units** counts as in. One point at most is active; leaving the radius conceals it.

The mouse is a second way in. Each point registers a sphere of radius 0.75 with `RayCursor.js`, which tests a camera ray against analytic shapes (`Sphere`, `Box3`, `Plane`, or a mesh), fires `onEnter`, `onLeave`, `onClick`, sets `cursor: pointer`, skips shapes beyond the camera's visible ground radius, and treats a press as a click only if the pointer moved less than 25 px.

### 2.4 Drawing

Each point is a `Group` of two quads, plus one shared key-icon quad that is re-parented to whichever point is open.

- **Marker:** a 2 × 2 plane rotated 45°. The fragment shader takes the Chebyshev distance from the centre, `d = max(|u - 0.5|, |v - 0.5|) × 2`, discards where `d > threshold`, and draws an inner line where `|threshold - d - lineOffset| < lineThickness / 2`. Animating `threshold` grows and shrinks it: 0 hidden, 0.25 concealed, 0.5 open.
- **Label:** text drawn once to a 2D canvas (white on black, 64 px high, width from `measureText`) and used as a mask. The quad's origin is at its left edge. A `labelOffset` uniform shifts the U coordinate and fragments outside 0..1 are discarded, so the label slides out from behind the marker.
- **Key icon:** a small texture (Enter, or the A or Cross button). It swaps when the input mode changes and is hidden on touch, where a DOM "Interact" button appears instead.
- **Orientation:** the group has a fixed rotation that matches his camera's fixed compass angle. It is not a billboard.
- **Depth:** when open, `depthTest` is off so the point draws over everything; when concealed it is on.
- **Fog:** the dark fill colour is mixed toward the fog colour so distant markers sink into the background.

### 2.5 Motion

GSAP tweens on the uniforms:

| Transition | Tween |
|---|---|
| Reveal | `threshold` → 0.5, line thinner, `elastic.out(1.3, 0.4)`, 1.5 s. Label offset 1 → 0, `power2.out`, 0.6 s, delay 0.2 s. Key icon scales 0 → 0.25, elastic, delay 0.6 s. A paper sound plays. |
| Conceal | `threshold` → 0.25, `back.in(4.5)`, 0.6 s, delay 0.2 s. Label slides away, `power2.in`, 0.6 s. |
| Interact | `threshold` pops to 0.6 in 0.1 s, then springs back to 0.5. |
| Hide | Everything to 0, `back.in(4.5)`, 0.6 s. |

Durations are in game time, which runs at 2×, so on screen they take half as long.

### 2.6 Zones and areas

- `Zones.js` (81 lines): `zones.create('sphere' | 'cylinder', position, radius)` returns a zone with its own events. Each tick it compares the player's distance with the radius and fires `enter` or `leave` on change. `cylinder` ignores height.
- `Area.js` (177 lines), the base class for every place:
  - adds each child of its model through `objects.addFromModel` (visual, body and colliders in one call), unless the child has `preventAutoAdd`;
  - parses `ref*` anchors into `this.references`;
  - if a `refZoneBounding` empty exists, makes a cylinder zone from its position and X scale and re-emits `boundingIn` / `boundingOut`;
  - if a `refZoneFrustum` empty exists, tests that circle each tick against the quad the camera sees on the ground. When out of view it hides the area's static meshes and **skips the area's `update()`**.
- An area subclass then wires its own content: interactive points, sounds, custom materials.

---

## 3. Modals and menu

### 3.1 Structure

Two parallel systems with the same shape: `Modals.js` (204 lines; small centred cards such as the map) and `Menu.js` (284 lines; one large panel with a side navigation of pages: home, options, controls, achievements).

- All markup is in `index.html`. A modal is `<div class="js-modal" data-name="map">` inside one `.js-modals` container. Code finds them by `data-name`; nothing is generated.
- `open(name)` and `close()`. State is one of `CLOSED`, `OPENING`, `OPEN`, `CLOSING`.
- Opening while another modal is open stores the name as `pending`, closes the current one, and opens the pending one when the close transition ends.
- Each item has its own events (`open`, `opened`, `close`, `closed`), so an area can react to "my modal closed" and bring its interactive point back.
- `.js-main-focus` inside a modal receives focus on open, so keyboard and gamepad can act at once.

### 3.2 Open and close animation

Pure CSS. The container is `display: none; opacity: 0; transition: opacity 0.3s`.

1. Add `is-displayed` (sets `display: flex`).
2. Wait **two** animation frames, so the browser has laid the element out.
3. Add `is-visible` (sets `opacity: 1`), which starts the transition.
4. `transitionend` moves the state from `OPENING` to `OPEN`.

Closing removes `is-visible`; `transitionend` then removes `is-displayed`. There is no scale or slide, only the fade. Menu pages cross-fade with staggered delays. A click sound plays, at a lower playback rate for close.

### 3.3 What the 3D world does meanwhile

Less than it seems from the site:

- **No pause.** The ticker, physics and rendering keep running.
- **No blur and no dimming layer.** The stylesheets contain no `backdrop-filter`, and the container has no background. The panel sits over the live scene.
- **Input lock** is the whole mechanism: `inputs.filters.clear(); inputs.filters.add('modal')`. Actions whose categories do not include `modal` stop firing (section 10). The filter name is mirrored as a class on `<html>` (`input-filter-modal`), and CSS uses it to slide the menu button away and drop the canvas's grab cursor.
- The in-world "cinematic" views (his projects board) are a different thing: the filter becomes `cinematic`, the camera blends to a fixed shot, all interactive points hide, and the vehicle's body is disabled.

### 3.4 One place decides what Escape does

`ClosingManager.js` (109 lines) binds a `close` action (Escape, gamepad Cross) and walks a priority list: an open dropdown, then an open modal, then the menu, then an open area view; if nothing is open, Escape opens the menu. It also makes modal and menu mutually exclusive, and restores the gameplay filter when either closes.

---

## 4. Physics

### 4.1 Setup (`Physics/Physics.js`, 314 lines)

- `new RAPIER.World({ x: 0, y: -9.81, z: 0 })` and `new RAPIER.EventQueue(true)`. Solver parameters are left at defaults.
- **Timestep is variable:** each tick sets `world.timestep = ticker.deltaScaled` and calls `world.step(eventQueue)` once. With the 1/30 clamp and the 2× scale, a step is at most 1/15 s of game time. There is no accumulator and no interpolation.
- Collider defaults: density 0.1, friction 0.2, restitution 0.15. Body defaults: linear and angular damping 0.1.
- Bodies under the water line get damping 1 while submerged.

### 4.2 Describing a prop (`Objects.js`, 364 lines)

`objects.add(visualDescription, physicalDescription)` returns `{ visual, physical }` and links them both ways (`body.userData.object`, `object3D.userData.object`). Typical dynamic prop (`World/Bricks.js`):

```
type 'dynamic', position, rotation, friction 0.7, mass 0.1, sleeping true,
colliders [ { shape 'cuboid', parameters [hx, hy, hz], category 'object' } ],
contactThreshold 15, onCollision (force, position) => play a hit sound
```

`objects.addFromModel(model)` builds the same description from the Blender naming in section 1.5.

For props that repeat, the visual is not a mesh. It is a bare `Object3D` "reference" that receives the body's transform, and `InstancedGroup` copies references into `InstancedMesh` matrices, only for references flagged `needsUpdate`. Each prop class flags its awake bodies every tick.

### 4.3 Sleeping

- Every prop is created with `sleeping: true`, so nothing simulates until touched.
- `Objects.update()` skips the transform copy for sleeping or disabled bodies.
- When the camera's focus point crosses into a new whole-unit cell, every awake body farther from it than the visible radius is put to sleep with `body.sleep()`.
- The player's body has `canSleep: false`.

### 4.4 Reset and respawn

- At creation each physical stores `initialState = { position, rotation, sleeping }`.
- `resetObject(object)`: disable the body, set translation and rotation to the initial state, zero linear and angular velocity, reset forces and torques, snap the visual. One frame later re-enable it, and put it to sleep if it started asleep. One frame after that, flag the visual for update. A `reseting` flag stops re-entry.
- **Automatic:** any body whose Y falls below the water depth (-1.5) is reset.
- **Manual:** `game.reset()` plays the full-screen wipe, calls `objects.resetAll()`, then resets each stateful area and flags every instanced group. It is reached from an interactive point in the world and from an options button.
- **Player respawn** (`Player.respawn`, `Respawns.js`): wipe in (2 s), teleport to the **closest** named respawn point with zero velocity, wipe out (4 s). Bound to R and to an options button.
- **Self-rescue:** upside down for 3 s triggers a flip impulse, and repeats until upright. Moving less than 0.5 units in 3 s raises `stuck`, which shows an "Unstuck" button on touch.
- A subtle one: when explosive crates reset, **all** dynamic bodies are disabled for one frame so the teleporting crates cannot hit anything and re-trigger.

### 4.5 Collision groups

Three membership bits (`all`, `object`, `bumper`) and three named categories built as `(membership << 16) | filter`:

| Category | Member of | Collides with |
|---|---|---|
| `floor` | all | all |
| `object` (default) | all, object | all, bumper |
| `bumper` | bumper | object |

The bumper is an extra, massless, slightly larger box on the car that touches props but not the ground, so props are pushed before the real chassis reaches them. A category can be set per collider from a Blender custom property.

### 4.6 Collision events

A collider gets `ActiveEvents.CONTACT_FORCE_EVENTS` and a force threshold only if its description has `onCollision` or `contactThreshold` (default 15; lanterns 10; letters 5; explosive crates 0). After the step, `eventQueue.drainContactForceEvents` finds both bodies, computes `force = event.maxForceMagnitude() / (mass1 + mass2)`, and calls each body's `onCollision(force, position)`. A commented-out block in `Objects.js` records that giving every dynamic object a collision callback was removed as "too expensive".

---

## 5. Camera

All in `View.js` (788 lines).

### 5.1 Follow

- Perspective, **FOV 25°**, near 0.1, far 200. The long lens gives the near-isometric look.
- The camera sits at `focusPoint + offset`, where the offset is spherical: `phi = 0.31π` on high quality (0.27π on low), `theta = 0.25π`, radius 15 to 30. The compass angle never changes.
- `focusPoint.trackedPosition` is the player. `focusPoint.position` equals it while `isTracking` is true. `smoothedPosition` chases `position` with `lerp(t = delta × 10)`.
- **Free look:** dragging (mouse, two fingers, or the right stick) turns tracking off and pans `position` across the ground. Any gameplay action turns tracking back on. During the intro a "magnet" pulls the focus back toward the player with a strength that grows with distance.
- **Narrow screens:** `ratioOverflow = max(1, (16/9) / viewportRatio) - 1` is added to the maximum radius (× 9), so portrait screens pull back instead of cropping.
- **Roll kick:** a damped spring on camera roll (`pullStrength` 100, `damping` 4) that events can kick for impact.

### 5.2 Zoom

`zoom.baseRatio` in 0..1 maps to the radius range. The wheel changes it by 0.05 per notch, pinch changes it, a gamepad stick click toggles it. On high quality the camera also pulls back with speed: `smoothstep(focusSpeed, 5, 40) × -0.4`. The applied ratio is smoothed with the same `delta × 10` lerp.

### 5.3 Cinematic transitions

`view.cinematic.start(position, target)` tweens `progress` 0 → 1 over 1.5 s with `power2.inOut`; `end()` tweens back over 1 s. Each frame the follow camera is computed as usual, then blended toward a dummy camera at the cinematic shot: `position.lerp(shot.position, progress)`, `quaternion.slerp(shot.quaternion, progress)`. Because the follow camera keeps updating underneath, the return is always to the correct place. On narrow screens the shot is pushed back along its view line.

There are three camera objects: `defaultCamera` (computed), `freeCamera` (debug orbit), and `camera` (what renders; a copy of one of the others).

### 5.4 "Optimal area"

A key shared number. `optimalArea.update()` casts the four frustum corners of the camera at maximum zoom onto the ground plane, giving a quad, a centre, a radius, and near and far distances. It is recomputed only on debounced resize. Then:

- the shadow camera's size and position follow it;
- fog near and far come from its near and far distances;
- the grass patch is sized to it and follows it;
- props beyond its radius are put to sleep;
- cursor raycasts ignore shapes beyond it;
- areas are culled against its quad.

### 5.5 The intro reveal

`Reveal.js` (236 lines) and `World/Intro.js` (342 lines).

- **The mask.** Every material ends with the same step: take the fragment's XZ distance from the spawn point; **discard if it is greater than `reveal.distance`**; within `reveal.thickness` (0.05) of the edge, output a bright emissive colour instead. One float uniform therefore opens the whole world as a growing disc with a glowing rim. A grid floor uses the inverse test, so the grid shows outside the disc.
- **Loading:** a thin ring (radius 3.5, thickness 0.04) lies on the ground at the spawn point. Its shader discards by angle, so it draws itself around as progress goes 0 → 1. The value is smoothed toward the real progress each frame.
- **Step 0, loaded:** the ring scales to 0 (1.5 s, `power4.in`). Then `reveal.distance` goes 0 → 3.5 (2 s, `back.out(1.7)`): a small disc of the world with the car on it. A "start" label, which is a texture chosen by input mode, and a sound toggle pop in next to it. Input is still filtered to `intro`.
- **Click to start:** a `RayCursor` sphere of radius 3.5 at the spawn point (hover brightens the rim by 22%), or Enter, W, an arrow key, or gamepad Cross.
- **Step 1, started:** `audio.init()` and a reveal sound; `reveal.distance` goes 3.5 → 30 (2 s, `back.in(1.3)`) and is then set to 99999; the zoom eases out; the input filter becomes `wandering`; the camera starts tracking.
- **Step 2, done:** interactive points appear, deferred world parts are built, intro meshes, materials and textures are disposed and their tick listeners removed, the menu may pre-open.

`#skip` in the URL runs the intro at 4× and skips the click.

---

## 6. Loading

- **What the loader shows:** no DOM loader. The page background is a dark CSS gradient, the canvas appears as soon as batch 1 is in, and the only indicator is the ring from section 5.5. There is no percentage and no text.
- **Batching:** `ResourcesLoader.load(files, onProgress)` takes rows of `[ name, path, type, modifier? ]`, picks a cached loader by type (`texture`, `textureKtx`, `gltf` with Draco and KTX2 attached), runs all requests in parallel, calls `onProgress(remaining, total)` after each, and resolves with a `{ name: resource }` map. The optional modifier sets filters, wrapping and colour space as the file lands. Results are cached by path. **One failed file rejects the whole batch**; there is no retry.
- **Progress** is a file count (`1 - remaining / total`), not bytes.
- **Fonts:** a hidden `.fonts-loader` block in the HTML uses each font once so the browser fetches it at page load. Canvas-drawn labels need the font present when they are drawn.
- **Audio does not load in either batch.** Each sound is a Howler object made when its system registers it, loading in the background. Nothing plays until `audio.init()` runs on the start click, which satisfies browser autoplay rules. Music tracks use `preload: false` and load on first play.
- **Shader warm-up:** section 1.2, step 6.

---

## 7. Audio

`Audio.js` (769 lines), on Howler.

### 7.1 Manager design

`audio.register(options)` returns an item and files it under a named **group** (default `all`). Options: `path`, `group`, `loop`, `autoplay`, `volume`, `rate`, `preload`, `antiSpam` (seconds, default 0.1), `positions` (one or more `Vector3`), `distanceFade` (units), `onPlay(item, ...args)`, `onPlaying(item)`.

- `item.play(...args)` returns early if audio is not initialised or the item played less than `antiSpam` seconds ago; otherwise it runs `onPlay` (which sets volume, rate and position from the arguments) and plays.
- `group.playRandomNext(...args)` plays a different member from the last one, so repeated hits do not sound identical. `group.play()` cycles in order.
- Systems register their own sounds next to their logic. `Audio` itself registers only ambience and shared one-shots.

### 7.2 Global loops versus positional

- **Global loops** (engine, wind, rain, crickets): `autoplay`, `loop`, volume 0, and an `onPlaying` callback that runs **every tick** and sets `item.volume` and `item.rate` from game state. Volume is eased with a fast attack and a slow release (factor 10 up, 2.5 down). The engine's pitch follows throttle.
- **Positional** (fires, impacts, birds): each tick, for a playing item with `positions`, find the position closest to the camera's **focus point**; transform it into camera space, normalise it, scale Z by 0.1, and pass it to `howl.pos()`. That yields left-right panning only. Loudness with distance is a separate linear fade: `remapClamp(distance, 0, distanceFade, 1, 0)`, with `distanceFade` between 13 and 25 units.
- One looping sound can serve several places by listing several positions; only the nearest is heard.
- Random ambience is a self-rescheduling delayed call with a coin flip (bird every 0.5 to 5.5 s by day, owl every 30 to 90 s at night), placed 30 units from the camera in a random diagonal direction.
- Every tick, an item's final volume is `item.volume × distance fade`, and an item below 0.01 is muted.

### 7.3 Impacts from physics

Path: collider threshold → contact force event → `onCollision(force, position)` → `audio.groups.get('hitBrick').playRandomNext(force, position)` → the group's `onPlay` copies the position and sets

- volume = `base × remapClamp(force, 5, 20, 0, 1)²` for bricks and metal, or `base × remapClamp(force, 0, 200, 0, 1)` for the default thud;
- rate = `0.9 + random × 0.2`.

Each item has `pool: 2` and the 0.1 s anti-spam. Three material families exist: default (7 samples), brick (4), metal (3).

### 7.4 Mute and focus

- `mute.toggle()` calls `Howler.mute()`, saves `soundToggle` in `localStorage`, sets `is-audio-muted` on `<html>`, and emits `muteChange` so in-world and menu buttons update. Bound to the L key in every input filter.
- Window `blur` mutes everything and pauses music. `focus` restores, unless the user had muted. He uses `blur` and `focus`, not `visibilitychange`, so the site also goes silent when another window takes focus.
- The keyboard class releases every held key on `blur`, so nothing sticks.
- There is no explicit game pause when the tab is hidden. The browser stops animation frames, and the delta clamp absorbs the gap on return.

---

## 8. Day and night, lighting, fog, grading

### 8.1 The cycle

`Cycles/Cycles.js` (311 lines) is a keyframe interpolator over a 0..1 loop. `DayCycles` runs a 4 minute day derived from `Date.now()`, so every visitor sees the same time of day. Four presets (day, dusk, night, dawn) are placed at stops; values blend with `smoothstep` between neighbours. Named **intervals** (`night` 0.25 to 0.7, `deepNight` 0.35 to 0.6) emit an event on entry and exit. An **override** can blend any property toward a forced value over N seconds. For us only the night preset matters, held constant.

### 8.2 What night is made of

The night preset changes six things: light colour (a saturated blue) at intensity **3.8** against 1.2 by day; shadow colour (a deep violet-blue); two fog colours (dark blue and dark plum); and fog range (`fogNearRatio` -0.85 against 0.3 by day, so fog begins in front of the nearest visible ground and the whole frame is hazed).

There are **no point lights and no spot lights** at night. Lamps are:

- an emissive mesh that is `visible` only during the `night` interval (the `glass` child of each pole light);
- a few sprite "fireflies" around each lamp, scaled in over 5 s;
- the bloom pass.

### 8.3 The shading model

One material class for nearly everything (`Materials/MeshDefaultMaterial.js`, 135 lines). It extends the Lambert node material but replaces the output, so three.js lighting is used **only to obtain the shadow-map value**. In order:

1. Base colour: a palette texture lookup, a flat colour, or a custom node.
2. **Fake bounce light:** faces pointing down and within 1.5 units of the ground are mixed toward the terrain colour beneath them.
3. A thin white line where geometry meets the water surface.
4. Multiply by `lightColor × lightIntensity`.
5. **Core shadow:** `smoothstep` on normal · light direction, with wide edges (-0.25 to 1), so the turn from light to shade is soft and broad.
6. **Drop shadow:** from the shadow map, captured as a float.
7. `shade = max(core, drop)`, and the colour is mixed toward **`baseColor × shadowColor`**. Shadows are a saturated tint of the surface, never grey or black. This one line carries most of the look.
8. Fog mix.
9. Alpha test, then the reveal mask.

Flags (`hasCoreShadows`, `hasDropShadows`, `hasLightBounce`, `hasFog`, `hasWater`, `hasReveal`) switch steps off per material. All uniforms are shared objects owned by `Lighting`, `Fog` and `Reveal`, so one write changes every material.

### 8.4 The light and its shadow

One `DirectionalLight` with a shadow map (2048 on high, 512 on low; bias -0.001, normal bias 0.1, radius 3 or 2). Its position and target follow the camera's optimal area each tick, and the shadow camera is sized to that area's radius, so the map always covers exactly what is on screen.

### 8.5 Fog and background as one thing

`Fog.js` (49 lines). The fog colour is not constant: it is a **screen-space radial gradient** between two colours, and the same expression is the scene background. Fog strength is a linear range on view depth. A distant object therefore fades to exactly the background colour behind it and its silhouette vanishes, with no skybox.

### 8.6 Emissives and bloom

- Emissive materials are unlit: `colour / luminance(colour) × intensity`, intensity 1.5 to 2.7. Dividing by luminance means different hues reach the same brightness, so they bloom equally.
- "Radial gradient" emissives mix two colours by distance from the UV centre: one quad reads as a glowing lamp face.
- Bloom: threshold **1**, strength 0.25, smooth width 1, 5 mip levels on high and 2 on low. Only values above 1 bloom, which means only emissives.
- No tone mapping pass is set; the pipeline converts colour space and adds bloom.
- High quality adds a tilt-shift blur: strength rises with vertical distance from screen centre (`smoothstep(0.2, 0.5, |v - 0.5|)`), a 25-tap hash blur of at most 0.003 UV. He names it `cheapDOF`.

---

## 9. Performance

- **Two quality levels** (`Quality.js`, 48 lines): 0 high, 1 low. The default is low when the user agent looks mobile. A menu button toggles it and a `change` event lets systems react live.

| Setting | High | Low |
|---|---|---|
| Shadow map | 2048 | 512 |
| Shadow blur radius | 3 | 2 |
| Bloom mips | 5 | 2 |
| Tilt-shift blur | on | off |
| Water | blurred refraction | flat |
| Camera pitch | 0.31π | 0.27π (sees less distance) |
| Speed zoom-out | on | off |
| Shader warm-up | on | off |

- **Resolution:** pixel ratio capped at 2. MSAA only when the ratio is below 2. No dynamic resolution scaling and no frame-time adaptation.
- **Draw order:** `renderer.sortObjects = false`. He assigns `renderOrder` to UI meshes, but with sorting off three.js draws in scene order; `overlay.moveOnTop()` re-adds the wipe mesh to the scene to make it draw last.
- **Instancing** for everything repeated: bricks, fences, benches, lanterns, pole lights, tree trunks, foliage, flowers. Static instance buffers use `StaticDrawUsage`.
- **Grass** is one mesh of 280 × 280 = 78,400 blades (3 vertices each) that follows the camera; blades are placed, wind-bent and hidden in the vertex shader.
- **Culling:** 16 of 20 `frustumCulled` assignments set it to `false`, for shader-moved or instanced meshes. Real culling is per area (section 2.6) and by physics sleep distance (section 4.3).
- **Work avoidance:** proximity tests gated by distance moved; far-prop sleep test gated by whole-unit camera movement; instance matrices written only for flagged references; expensive resize work on the 400 ms debounced event; areas out of view skip `update()`.
- **Noise** (`Noises.js`) is rendered once into textures and sampled everywhere.
- **Debug only by URL hash:** `#debug` builds the Tweakpane panel, `#stats` the counters, `#skip` shortens the intro. Shipping builds carry no debug cost.

---

## 10. Input

`Inputs/Inputs.js` (333 lines) and one class per device.

### 10.1 Actions and filters

- An **action** is `{ name, categories: [...], keys: [...] }`. Keys are strings: `Keyboard.KeyW`, `Keyboard.Enter`, `Gamepad.cross`, `Gamepad.r2`, `Pointer.any`, `Wheel.roll`. Any system calls `inputs.addActions([...])` for the actions it owns.
- Devices call `inputs.start(key, value)`, `end(key)`, `change(key, value)`. Each finds the actions listing that key and emits an event named after the action, plus generic `actionStart` and `actionEnd`. An action tracks `active`, `value` (analogue for triggers), `trigger`, and the set of `activeKeys`, so it ends only when the last bound key is released.
- **Filters** are a set of active category names: `intro`, `wandering`, `racing`, `cinematic`, `modal`, `menu`. An action may start only if one of its categories is in the set. Changing mode is `filters.clear(); filters.add('modal')`.
- The filter set is observable and mirrors itself onto `<html>` as `input-filter-<name>` classes; the input mode does the same with `is-mode-mouse-keyboard`, `is-mode-gamepad`, `is-mode-touch`. CSS reacts with no extra JavaScript.
- Systems either subscribe (`inputs.events.on('interact', fn)`) or poll (`inputs.actions.get('forward').active`).

### 10.2 Bindings he ships

Move: arrows or WASD, d-pad, triggers. Interact: Enter, E, F, gamepad Cross. Close: Escape. Respawn: R. Mute: L. Map: M. Zoom: wheel. Plus car-specific actions.

### 10.3 Devices

- **Keyboard** (48 lines): emits both `event.code` and `event.key`. Ignores key presses while focus is in an input, textarea or contenteditable, except Escape. Releases all on window blur.
- **Pointer** (195 lines): mouse and touch write "upcoming" values in their event handlers; `update()` once per tick turns them into `current`, `delta`, `down`, `up`, `move` and pinch data. All consumers therefore see one consistent state per frame.
- **Gamepad** (437 lines): polled each tick. Mapping tables per browser and pad, because Firefox reports a PS5 pad differently from the standard mapping. Dead zone 0.2, with a re-mapped "safe" value beyond it. Detects Xbox versus PlayStation to swap button glyphs.
- **Touch stick** (`Nipple.js`, 278 lines): not a DOM joystick. It is a ring drawn **in the world around the car**. The finger's ray is intersected with the ground plane; direction from the car steers, distance between radius 2 and 4.5 is throttle (cubed), a tap inside the inner radius jumps, and two fingers pan and pinch the camera.
- **Touch buttons** (`InteractiveButtons.js`, 114 lines): DOM buttons (Interact, Unstuck, Previous, Next, Open, Close) in a bottom strip. Systems add and remove names from a set; the strip shows what is in the set. Visible only in touch mode.
- **Mode detection:** the last device that produced input sets the mode, and a `modeChange` event lets prompts swap glyphs.

---

## 11. Defects spotted: do not inherit

Read from source only; none was reproduced.

1. **"Closest point" is not closest** (`InteractivePoints.js:590-603`). The running minimum is never updated, so the last in-range point in array order wins.
2. **Pinch distance drops Y** (`Pointer.js:146`): `Math.sqrt(dX * dX, dY * dY)` ignores its second argument.
3. **Uncategorised actions always fire** (`Inputs.js:190`): the comment says "forbid", the code returns `true`.
4. **A tween on a missing property** (`View.js:451, 458`): `cheapDOFPass.strength` is not defined on the node in `Passes/cheapDOF.js`.
5. **State depends on `transitionend`** (`Modals.js:26`). If the transition does not run (reduced motion, `transition: none`, hidden tab) the modal can stay in `OPENING` or `CLOSING`.
6. **Links open with `window.open` from game code.** From a gamepad press there is no user activation, so pop-up blockers can stop it.
7. **`renderOrder` with sorting off** (section 9) has no effect.

---

## 12. TSL to GLSL, for our WebGL2 build

| His TSL | Ours |
|---|---|
| `uniform(x)` shared between materials | One `{ value }` object placed in several materials' `uniforms`. |
| `material.outputNode = Fn(...)` | The end of our fragment shader, or `onBeforeCompile` replacing a chunk near `#include <dithering_fragment>`. |
| `positionWorld` | A `vWorldPosition` varying written in the vertex shader. |
| `x.discard()` | `if (...) discard;` |
| `receivedShadowNode` capturing the shadow as a float | A `ShaderMaterial` with `lights: true` and the shadow-map chunks, reading `getShadowMask()`. |
| `rangeFogFactor(near, far)` | `smoothstep(near, far, viewDepth)`. |
| `viewportCoordinate`, `screenUV` | `gl_FragCoord.xy`, and that divided by a resolution uniform. |
| `scene.backgroundNode` | A sky mesh or a full-screen triangle drawn first. |
| `RenderPipeline`, `pass()`, `bloom()` | `EffectComposer`, `RenderPass`, `UnrealBloomPass`, `OutputPass`, on a half-float target. |
| `instancedArray(...).toAttribute()` | `InstancedBufferAttribute`. |
| `SpriteNodeMaterial` with a position node | Instanced quads billboarded in the vertex shader. |
| Pre-render into a cube target | `await renderer.compileAsync(scene, camera)`. |

---

## What we should adopt in 02:17

Concrete, for Vite + vanilla ES modules + `WebGLRenderer` + Rapier 0.21 on a sphere of radius 40 m. Items marked **(ours)** go beyond what he does.

### Architecture

1. **One `Game` object, one ordered tick.** A tiny `Events` class with priorities, and a ticker that clamps delta. Write the order as a table in `docs/CONTRACT.md` and keep it true. Proposed order: 0 time and input → 1 cat intent → 2 gravity per body → 3 physics → 4 copy bodies to meshes, reset, sleep → 5 cat state → 6 camera → 7 zones, interactive points, moonlight → 8 world effects → 9 instance matrices → 10 audio → 998 render.
2. **Keep time scale at 1.** His 2× is tuned for a car. Our animation is on twos at 12 poses a second and needs real time.
3. **Content as data.** A `src/data` module listing each findable detail: id, label, kind (`link` or `card`), URL or card id, and the name of its `ref` anchor. Adding a detail is then one row plus one empty in Blender.
4. **Debug behind a URL hash** (`#debug`), never in the shipped path.

### Blender exports

5. **Adopt the naming contract**, because our models come from Python scripts and names are free to generate:
   - `ref<Name>` empties for anchors: `refInteractivePoint<Id>`, `refSpawn<Name>`, `refZone<Name>`, `refLamp`.
   - `<name>PhysicalDynamic` / `<name>PhysicalFixed` parents, with unit-primitive children `cuboid*`, `tube*`, `ball*`, `hull*` scaled to size.
   - glTF extras for `mass`, `friction`, `restitution`, and our own data.
   - Material names as the contract between Blender and code.
   - Repeated props as one master plus transform-only placements, built into `InstancedMesh`.
6. **On a sphere, an anchor's rotation matters** (ours): its local up must be the surface normal, so code can read orientation as well as position. Export anchors as empties with full transforms.
7. **Compression later, same recipe:** uncompressed in development, `gltf-transform` Draco (and KTX2 if we ship textures) as a build step, switched by an env flag. His sizes show whole-world geometry near 1 MB is realistic.

### Interactive points

8. **Same mechanic, our own marker.** States `HIDDEN`, `CONCEALED`, `OPEN`; one active point; `temporaryHide()` and `recover()` for the intro and for dollhouse views.
9. **Proximity:** straight-line 3D distance from the cat to the anchor is fine at this scale. Test only after the cat has moved 0.2 m. **Pick the true nearest, and use two radii** (ours): open inside 2.0 m, close outside 2.6 m, so a point does not flicker at the edge.
10. **Marker in the fragment shader** from a distance field with one `uThreshold` uniform animated between the three states, so no texture is needed and it stays crisp. Label as a canvas texture in our hand-lettered font, revealed by a UV offset with discard.
11. **Wait for the font** (ours): `await document.fonts.load('700 64px Kalam')` before drawing any label canvas, or the label bakes in a fallback font.
12. **Billboard it** (ours). His fixed rotation works only with a fixed compass camera. Ours travels round a planet, so copy the camera quaternion to the few visible markers each frame.
13. **Mouse as a second way in:** analytic sphere tests against a camera ray, no mesh raycasts.
14. **Links through a card** (ours): interaction opens a small DOM card containing a real `<a target="_blank" rel="noopener">`. The visitor's click on that anchor is the user gesture, so nothing is blocked, and it matches rule 15 ("a link offered on interaction").

### Modals and menu

15. **DOM modals found by `data-name`,** a four-state machine with a `pending` slot, per-modal events, and one closing manager that owns Escape.
16. **Use `<dialog>` with `showModal()`** (ours). It gives the focus trap, Escape, and `::backdrop` for nothing. Listen for its `close` event to restore the input filter. If we want the world to soften behind a card, `::backdrop { backdrop-filter: blur(...) }` does it with no render pass; he has no blur at all.
17. **Do not hang state on `transitionend` alone** (ours): end the state from the Web Animations `finished` promise or add a timeout.
18. **Input lock by filter, world keeps running.** Keep his choice: a living scene behind a card is part of the charm, and it removes pause bugs.

### Physics

19. **Fixed timestep** (ours; he uses variable). We apply our own gravity each step, and that is only stable at a constant step: accumulate clamped delta, step at 1/60 up to 4 times a frame, and interpolate the cat and the camera target between the last two states.
20. **Props start asleep, and gravity must not wake them** (ours). With world gravity off, apply gravity only to bodies where `!body.isSleeping()`, using `resetForces(false)` then `addForce(force, false)`. Both signatures were checked in the installed Rapier 0.21 typings. A sleeping body does not move, so its "down" does not change.
21. **Store `initialState` at creation; one `resetObject`** using his sequence: disable, teleport, zero velocities and forces, re-enable next frame, sleep if it started asleep.
22. **Automatic reset on a sphere** (ours): reset a body when its distance from the planet centre is below `R - 2` or above `R + 30`.
23. **Sleep far props:** when the cat has moved a metre, sleep awake bodies more than about 25 m from it.
24. **Named spawn anchors and "closest spawn" respawn,** with a short wipe. Also a `stuck` detector (moved less than 0.5 m in 3 s while input is held) offering a way out.
25. **Collision groups:** start with his three (ground, object, sensor shell). The shell around the cat lets props react a moment before the body arrives, which suits "knocks things off ledges".
26. **Contact force events only on colliders that make sound,** each with its own threshold. Do not enable them everywhere; he tried and backed out.

### Camera and intro

27. **Focus point + smoothed follow + offset,** with the offset built in the cat's local frame (ours): up is `normalize(catPosition)`, or the building's up indoors. Carry the camera heading forward each frame by the smallest rotation that takes the old up to the new up (`Quaternion.setFromUnitVectors`), so there is no pole to flip at.
28. **Frame-rate independent smoothing** (ours): `1 - exp(-k × dt)` in place of `dt × 10`.
29. **Cinematic blend by one `progress` value** over the live follow camera: `lerp` position, `slerp` rotation, ease in-out. Use it for the dollhouse interior view, for a card that wants a close-up, and for the last stretch of the fall into the room. For the long fall from orbit, interpolate distance on a log scale (ours); a straight lerp looks like a lunge at the end.
30. **Long lens.** FOV 25° is why his world looks like a model. Try 25° to 30° for ours.
31. **One "visible cap" value** (ours, after his optimal area): the angle of planet the camera can see, computed on resize. Drive the moonlight's shadow frustum, prop sleep distance, cursor tests and culling from it.
32. **The shared discard mask is the cut-away tool** (ours). The same pattern, one shared uniform and a `discard` in every wall material, gives the dollhouse view its removed near walls: discard wall fragments on the camera side of a plane through the room.
33. **Staged world build:** step 0 title objects only, step 1 the world, step 2 the things that can wait. Dispose title-only objects after Begin.

### Loading and audio

34. **Two batches.** Batch 1 is whatever the loading clock and title need. Batch 2 is the world, in parallel with `RAPIER.init()`. Progress as files done over total, eased toward the target, mapped to the clock: `minutes = round(progress × 137)` shown as `HH:MM`, reaching 02:17.
35. **Handle a failed file** (ours): retry once, then say so on the loading screen.
36. **Warm shaders** with `await renderer.compileAsync(scene, camera)` before enabling Begin.
37. **Audio starts on Begin.** Create or resume the `AudioContext` inside that click handler.
38. **His manager shape on plain Web Audio,** since our sound is synthesised: `register({ group, make, loop, antiSpam, position, distanceFade, onPlay, onPlaying })`; `group.playRandomNext()`; a per-tick `onPlaying` for loops (lift hum, cooler, stove) with fast attack and slow release; panning from camera-space direction plus a linear distance fade measured **from the cat**.
39. **Impacts:** `force = maxForceMagnitude / (mass1 + mass2)`, volume on a squared ramp between a low and a high force, pitch varied ±10%, 0.1 s anti-spam per voice.
40. **Mute** saved in `localStorage`, mirrored as a class on `<html>`, with a `muteChange` event. Silence on `visibilitychange` (ours) as well as on blur; release held keys on blur.

### Night look

41. **One material family with shared uniform objects** for light direction, light colour, shadow tint, fog and masks. A grade change is then one uniform write.
42. **Tinted shadows:** shade = `albedo × shadowTint`, lit = `albedo × lightColour × intensity`, blended by `max(form shadow, cast shadow)`. For our cel look replace his soft `smoothstep` with two or three hard bands and put the pencil hatching in the shaded band.
43. **Lamps without lights:** emissive faces above 1.0 feeding a bloom pass with threshold 1, colour divided by its luminance so amber and coral bloom alike. Warm light pools on the ground come from the shader, not from `PointLight`s (ours): a small uniform array of lamp positions and radii, or pools painted into vertex colours by the Blender script.
44. **Fog and sky from one function,** so far geometry fades to the sky colour at that pixel. On a 40 m planet the horizon is close, so fade by angle from the cat rather than by depth (ours).
45. **The moonlight travels with the player** (ours; in `BRIEF.md`). A fixed directional light would leave half the planet black. Define its direction in the cat's local frame and fit its shadow map to the visible cap, as he fits his to the optimal area.
46. **Fake bounce:** tint downward faces near the ground with the ground colour. Cheap, and it suits clay.

### Performance

47. **Two quality levels with a `change` event,** switching shadow map size (2048 / 512), bloom on or reduced, outline and grain quality. Pixel ratio capped at 2; MSAA only below 2.
48. **Horizon culling per building or block** (ours, in place of his ground-quad test): hide a group when `dot(normalize(groupCentre), normalize(cameraPosition))` is below the visible-cap cosine, and skip its `update()`.
49. **Instancing** for every repeated prop; write matrices only for awake bodies.
50. **Leave three.js object sorting on** (ours). If it is ever turned off, `renderOrder` stops working.
51. **Gate periodic tests by movement,** and do expensive resize work on a debounced event.

### Input

52. **Action map with category filters,** key strings such as `Keyboard.KeyW`, and the filter set mirrored to `<html>` classes. Filters for us: `title`, `intro`, `play`, `card`, `cinematic`.
53. **Keyboard by `event.code`** so WASD works on any layout; ignore keys while typing in a field; release all on blur.
54. **Pointer state sampled once per tick.**
55. **Bindings:** move WASD and arrows, relative to the camera; jump Space; run Shift; interact E and Enter; meow on a key of its own; back Escape; mute M.
56. **Gamepad is cheap to add** with the standard mapping only, dead zone 0.2. Touch waits (rule 26); when it comes, his contextual DOM buttons are the simple part to take.

---

## What we must not copy

Technique is free to learn from. These things are his identity, or simply his, and stay out of 02:17.

- **Code, verbatim.** Our repo carries no open licence (rule 6). MIT requires his copyright notice to travel with any substantial portion, so we copy none: we write our own from the patterns above. No file, class body or shader is to be pasted or ported line by line.
- **Any asset from the repo:** models, textures, the palette image, noise and pattern textures, key-glyph images, sounds, the three music tracks, fonts, favicons. That includes "temporary" use.
- **The car** and everything that comes with it: the red off-road vehicle, per-wheel suspension tricks, the horn, boost and speed lines, tyre tracks, the flip rescue.
- **The interactive point's look:** the white-outlined dark diamond with an inner line, the label sliding out sideways from behind it, the key-cap icon beside it, the paper sound. Rule 16 takes the mechanic ("walk up, a label appears, interact"). Our marker, label shape, lettering and sound are our own.
- **The intro:** the ring that draws itself as a loader, the glowing circular reveal of the world from the spawn point, the click-inside-the-circle start, the grid floor outside it. Rule 17 asks for a loader unique to us; ours is the clock.
- **The full-screen wipe:** diagonal hatched pattern over a two-tone purple gradient.
- **His colours:** the purple-black UI pair (`#251f2b`, `#1d1721`), the red menu tab, the orange, purple, blue and green emissive gradients, his day, dusk, night and dawn presets. Our palette is indigo, slate blue, dusty lavender, amber and coral, and our night values are tuned from our own key art.
- **His fonts:** Amatic SC for labels and titles, Nunito for body text, Pally.
- **His menu:** the tab on the screen edge, side navigation with preview and content panes, and its pages (options, controls, achievements, behind the scenes).
- **His places and jokes:** the bowling alley, cookie stand, altar, toilet cabin, time machine, racing circuit with leaderboard, lab and projects boards, career timeline, social statue and its fan gag, bonfire reset with the "Res(e)t" label, explosive crates, the tornado, the Konami code, seasonal events.
- **Systems that are his signature:** achievements with unlockable car colours, the multiplayer "whispers" with country flags, the day and year cycles and live weather, the console art.
- **Names and words:** area names, label text, UI copy, achievement titles.
- **The layout of his world:** an island in water with areas along a road from a landing spot.

---

## Not verified

- The repo was never run, so nothing here was observed on screen. The live site may differ from this commit.
- Timings come from GSAP calls read with the 2× time scale in mind; on-screen durations were not measured.
- The `.blend` source was not opened. Naming conventions come from the exported `.glb` files and the parsing code.
- `PhysicsVehicle.js`, `CircuitArea.js`, `LabArea.js`, `ProjectsArea.js`, the weather, water, snow and multiplayer files were skimmed, not read in full; they are car- or content-specific.
- The claim that `renderOrder` has no effect with sorting off was checked against three.js 0.187 in this project's `node_modules`, not against his running build.
- Every item marked **(ours)** is a proposal that no one has built or tested yet.
