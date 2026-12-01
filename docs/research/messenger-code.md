# Messenger (Abeto): how it is built

Research for 02:17. Read this before touching `src/render/*`, `src/camera/*`, `src/cat/walker.js` or `src/audio/*`.

- **Studied:** the production bundle of messenger.abeto.co as mirrored in `github.com/arafays/messenger-copy` (folder `reference/messenger.abeto.co/`, captured 2026-06-16). Main file: `assets/App3D-BLRWK1h9.js`, 1,903,113 characters, three.js **r180**, Svelte 5 shell, pmndrs `postprocessing` 6.37.8.
- **Method:** read only. Nothing from the clone was run, installed or opened in a browser. The copy's own `src/` (an AI-assisted SvelteKit port) and its `AGENTS.md` were not used as evidence.
- **Copyright:** everything below is described in our own words. Numbers are facts about their build. Do not copy their shaders, models, textures, fonts, audio, palette or layouts into 02:17.
- **Marks:** `CONFIRMED` = seen in the bundle. `INFERRED` = worked out from what was seen, or from the numbers.
- **Offsets:** `@1341691` means character offset 1,341,691 in `App3D-BLRWK1h9.js`. See "How to find things again" at the end.

## Summary: the ten things that matter

1. The planet is **fixed at the origin and the character moves on it**. Up is `normalize(position)`, recomputed every frame. CONFIRMED
2. **No physics engine.** A capsule is pushed out of a triangle collision mesh with `three-mesh-bvh` (shapecast), 60 fixed steps a second, 3 substeps each. CONFIRMED
3. The cel look is **one custom shader**: three.js Phong lighting chunks, then the lit value is cut into **two bands** (base colour, shadow colour). Colours come from a **16×16 palette PNG** addressed by UV. CONFIRMED
4. Outlines are a **post-process**, not an inverted hull. The scene renders once into **two targets** (colour+id, depth+normal+mask). A 5-tap cross compares **id, depth and normal** with the four neighbours. CONFIRMED
5. Lines are **1 texel offset, dark grey (#363a3c), fade out between 5 and 80 units**, and are **broken up by a noise mask** each material writes. There is **no screen-space wobble, no paper grain, no hatching** in their build. CONFIRMED
6. The sun and its shadow map **follow the player** and keep the same angle in the player's local frame, so it is always the same time of day wherever you stand. CONFIRMED
7. The camera is a **spherical follow rig** (FOV 45, distance 5.1, 79° from up) with ray and closest-point collision, and an **"overwrite" pose blended by one number** for cut-scenes and dialogue. No zoom control. CONFIRMED
8. The world is **10 chunks × 4 levels of detail**, each level one `BatchedMesh`. Chunks are hidden by frustum and by a **horizon test** (dot product of directions from the planet centre < 0.45). CONFIRMED
9. Almost all UI (dialogue, bubbles, menus, title button) is **drawn in WebGL**. HTML is only the loading spinner and the "WebGL2 not supported" message. CONFIRMED
10. Resolution is capped hard: **DPR ≤ 1.15** on normal screens, ≤ 1.5 on dense ones, with an adaptive multiplier down to 0.6. No MSAA; **SMAA** runs last. CONFIRMED

---

## 1. World on a sphere

Source: collision class `@1340000–1353400`, character wrapper `@1507000–1512000` and `@1608500–1617000`, planet scene `@1623378`.

### Who moves

- The planet meshes are static (`matrixAutoUpdate = false`; the shader comment says the terrain is "not moved"). The character's position changes in world space. CONFIRMED
- Every frame, before the character update: `up = normalize(position)` (falls back to +Y at the exact centre). NPCs do the same. CONFIRMED
- The character's orientation is rebuilt each frame from `up` and a single heading angle (`rotationHorizontal`): take the current forward, rotate by the heading change around `up`, re-orthogonalise against `up`, build a look-at matrix. No quaternion slerp for the body. CONFIRMED
- Sea level is radius **22** (footsteps switch to water, the character gets a wet line below it). Spawn points are at radius **25–27**, the mountain temple at **~36–40**. So the walkable land is a sphere of roughly **R ≈ 25** with relief. INFERRED from coordinates in the code
- The character is about 1 unit tall. INFERRED (talk distance 2.5, camera distance 5.1, jump apex ≈ 0.58; the mesh itself was not decoded)

### Movement and gravity

All values are per fixed step (1/60 s). CONFIRMED unless marked.

| Parameter | Value | Note |
|---|---|---|
| Fixed step | accumulate `delta / 16.667 ms`; run one step per whole unit; draw `lerp(prev, next, remainder)` | |
| Substeps per step | 3 | collision resolved in each |
| Move acceleration | 0.005 × input (input length ≤ 1) | sprint multiplies input by 1.3 |
| Gravity | −0.00981 along `up`, only while not on floor | |
| Jump impulse | 0.15 along `up` | buffered for 75 ms after the key press |
| Damping | velocity × 0.92 each step; × 0.65 when standing still on ground (blended in at 0.05) | this is the only friction |
| Speed clamp | `0.9 × capsuleRadius × substeps` per step | stops tunnelling |
| Top walking speed | ≈ 0.0575 per step ≈ **3.45 units/s** (4.5 sprinting) | INFERRED: `a·d/(1−d)` |
| Jump apex | ≈ **0.58 units**, reached in ≈ 10 steps | INFERRED by iterating the numbers |
| Lap of the planet | ≈ 45 s walking at R = 25 | INFERRED |
| Capsule | radius = 20 % of the model's bounding-box height; segment = height − 2 × radius | |
| Floor test | a touched triangle counts as floor when `normal · up > 0.7` (slope under ≈ 45°) | |
| Heading | eases toward the input direction at 0.075 per step; also eases toward actual velocity when moving faster than 0.0035 | |

Input is camera-relative: forward = camera→target direction projected onto the tangent plane (two cross products with `up`), then the 2D input vector is rotated into that basis. CONFIRMED

One step, paraphrased:

```
if moving: accel = inputVector rotated into (camera forward, up) basis * 0.005
if not onFloor: accel += up * gravity
velocity = (velocity + accel) * damping;  clamp length
repeat 3 times: capsule.position += velocity / 3;  push capsule out of triangles
                remove the velocity component along the push direction
onFloor = any push came from a triangle with normal·up > 0.7
```

### Ground and collisions

- Collision geometry is **separate from the visible world**: five files `hitmesh_0..4.drc` are merged into one mesh. A worker builds the BVH and sends it back serialised. CONFIRMED (the hitmesh files are not in the mirror, so their size is unknown)
- Resolution is the standard three-mesh-bvh capsule recipe: for every triangle near the capsule's box, find the closest points between triangle and capsule segment; if closer than the radius, move the segment out by the difference. The total displacement of the segment is applied to the character. CONFIRMED
- **Ground height is never computed.** The character stands where the capsule is pushed to. One downward ray per step only decides "am I really in the air?" (more than 0.25 above anything, for longer than 45 ms) and drives the land event (fall of more than 0.3). CONFIRMED
- **Auto-step:** when moving on the floor, three probes ahead (up to 2 radii) ray-cast down from 2 radii above. If one finds a walkable surface between 0.1 and 1.5 radii higher, acceleration is redirected up toward it, and the sideways velocity cancel is skipped for that step. CONFIRMED
- Falling out of the world (10 units below the collider's bounding box) snaps back to the spawn. CONFIRMED
- No navmesh. NPCs that walk follow authored curves (`*-curve.drc`) at a fixed speed. CONFIRMED

---

## 2. Camera

Source: base camera `@870453`, follow camera `@1282816`, controls `@1383664`, dialogue lock `@1611989`, play-in `@1625700`.

### Lens and rig

| Item | Value | Mark |
|---|---|---|
| Field of view | 45° vertical, perspective | CONFIRMED |
| Near / far (gameplay) | 0.2 / 175 | CONFIRMED |
| Follow pose | spherical around the look target: radius **5.10**, polar angle **78.7°** from up (from the offset vector (0, 1, 5)) | CONFIRMED |
| Pitch limits | 45° to 135° from up | CONFIRMED |
| Look target | top of the capsule plus an offset in character space: landscape (−0.65, 0, 1), portrait (−0.25, 0, 0.5). The character sits off-centre and the camera looks past it. | CONFIRMED |
| Camera up | the character's `up`, copied every frame | CONFIRMED |
| Zoom | none in gameplay (only the intro's orbit camera listens to the wheel, and it is disabled there). iPhone landscape sets `camera.zoom` to the aspect ratio. | CONFIRMED |

How it frames the curved horizon: nothing special is done. With R ≈ 25 and the eye about 2 above ground, the horizon is `sqrt(2·R·h) ≈ 10` units away, about two camera distances. The low pitch (79°) puts that horizon in the upper third and the sky dome fills the rest. INFERRED

### Follow behaviour

All "lerp" values are per-frame factors at 60 fps, converted with `1 − (1 − k)^(delta/16.67ms)` so they are frame-rate independent. CONFIRMED

| What | Factor |
|---|---|
| Target follows character (world) | 0.175 |
| Target offset settles (local) | 0.0125 landscape, 0.03 portrait |
| Yaw re-centres behind the character | 0.03 × a facing factor: 0 when the character walks straight at the camera (so it never swings round), 1 when it faces sideways or away. Standing still uses 0.025 instead of the factor. |
| Pitch returns to default | 0.03 |
| Pose smoothing (yaw, pitch) | 0.075 automatic mode, 0.3 manual mode |
| Distance smoothing | 0.035; 0.35 while colliding |
| Auto-centre weight | fades in at 0.0125 after the user lets go, drops at 0.1 when they drag |

- **Two control modes.** "Automatic": hold the mouse, the character walks toward the pointer relative to its own screen position, and the camera swings behind by itself. "Manual": WASD or arrows plus drag to orbit; on touch a virtual stick (75 px) bottom-left and a second finger orbits. Which mode is the default was not traced. CONFIRMED (modes), not verified (default)
- **Drag sensitivity:** a drag across the full screen width is one full turn of yaw; full height is the whole pitch range (90°). CONFIRMED
- **Pointer sway:** the camera position rotates around the target by up to (−0.075, −0.05) rad with the pointer position, eased at 0.05. **Drift:** the look target wanders by a sum of sines, amplitude 0.07 rad, roll 0.02 rad, speed 0.2. Both are scaled by one `touchAmount` number that cut-scenes turn down. CONFIRMED
- **Collision:** (1) ray from target to the wanted camera position against the collision mesh; a hit shortens the distance to 0.9 × hit distance. (2) Then up to 10 times: if the closest collider point to the camera is nearer than 0.75, shorten by 5 % of the default distance. (3) When clear, grow back by the same 5 % per frame. Triangles carrying a `skipcollision` vertex attribute are ignored by the camera (not by the character). CONFIRMED

### Cut-scenes and dialogue

One mechanism covers all of them: the rig has an **overwrite pose** (target, radius, polar, yaw) and an **overwriteAmount** 0..1. The final pose is the follow pose blended toward the overwrite pose. Scripts set the pose once and tween the amount. CONFIRMED

| Moment | Overwrite pose | Tween |
|---|---|---|
| Arriving on the planet | starts at radius 12 with the target lifted 2 along up, same angles | here the amount is held at 1 and the overwrite pose itself eases to the follow pose: 2 s (`power1.out`) on a first visit, 3.25 s (`inOut`) on a return; camera collision off meanwhile |
| Opening monologue | radius 2.5, polar 85.5°, yaw turned 162° so the camera faces the character | 0 → 1 over 2.5 s |
| Talking to an NPC | target = NPC head height, radius 2.5, polar 81°, yaw = direction to the NPC + 0.4 rad (over the shoulder) | 0 → 1 over 1.3 s; back over 1.25 s |
| Customising the character | radius 3.5, polar 90°, tries 8 directions by ray cast for a clear view | 0 → 1 over 1.5 s |

During NPC dialogue the player is also slid to a conversation distance (between `0.7 + radius` and `1.25`) and turned to face the NPC, controls are off, and `touchAmount` drops to 0.1. CONFIRMED

---

## 3. Shading and outlines

Source: base material `@1193789` (vertex), `@1199251` (fragment), setup `@1598354`; outline function `@1174216`; gameplay outline pass `@1579829`; render pass `@1104812`.

### The cel look

- **One `ShaderMaterial` with `lights: true`** for terrain, buildings, characters, NPCs and carried objects, switched by `#define`s. It includes three.js's own Phong and shadow-map chunks, so three's lights and shadow maps just work. CONFIRMED
- **Colour source:** `atlas.png`, **16×16 pixels, 375 bytes**, nearest filtering. Every vertex UV points at one swatch. There are no painted textures on the world. CONFIRMED
- **Lights:** one white directional light, intensity 3. A hemisphere light option (`#25577c` / `#2f2f2f`, 0.7) is passed to the scene but no code that consumes it was found. CONFIRMED (directional), INFERRED (hemisphere unused)
- **Bands: two.** `lit = directDiffuse × shadow`. `cut = smoothstep(0.2, 0.4, lit)` for the world, `smoothstep(0.1, 0.15, lit)` for characters (harder edge). `colour = mix(shadowColour, baseColour, cut)`. CONFIRMED
- **Shadow colour is derived, not authored:** convert base to HSV, hue − 0.02, value × 0.5, convert back. CONFIRMED
- **Highlight:** a hard-edged specular spot (threshold 0.01, strength 0.075) only on surfaces not facing straight up; none on characters. CONFIRMED
- **Shadows:** `PCFSoftShadowMap`, one map of **2400²** (1024² on iPhone), orthographic half-size 24, bias −0.0001, normal bias 0.07. The map halves when the adaptive resolution multiplier drops below 0.9. CONFIRMED
- **The light follows the player.** Its position is the camera target plus a fixed offset (100 units away, 36° from up) expressed **in the character's local frame with the heading cancelled**. So the sun angle is constant relative to wherever you stand on the sphere. CONFIRMED
- **Detail without textures:** a 256² tiling noise sampled triplanar in world space drives grass-on-top masks, wet bands near the sea, rock striations and a ±3–5 % value variation. CONFIRMED
- **Fog:** exponential-squared, density 0.011, blending between a near and a far fog colour. CONFIRMED
- **Near-camera dissolve:** fragments within 0.1–0.5 units of the camera are discarded in thin horizontal stripes (period 0.015 units) instead of clipping. A second dot-pattern dissolve (`mod` of world position, 0.15–0.3 unit cells) hides the player and fades far objects. CONFIRMED
- **Faces:** eyes and mouths are sprite strips (4 frames across) chosen in the shader. Blinks come from three overlapping timers (periods 22, 34, 57 in units of 1/3 s). Talking picks a random mouth frame 8 times a second. CONFIRMED

### What each material writes

The scene is rendered **once** into a render target with **two colour attachments, half-float, plus depth**. CONFIRMED

| Attachment | Channels |
|---|---|
| 0 "color" | rgb = shaded colour; **a = surface id** (a per-surface random number from a vertex attribute `surfaceId`) |
| 1 "info" | r = `1 − depth` computed from clip z/w in the shader; g,b = normal packed with a sphere map; **a = outline mask** (0 = never draw a line here, 1 = normal) |

Rules that follow from this (all CONFIRMED):

- **Every** material in the scene writes attachment 1, including sky, particles, speech bubbles and text. A material that forgets would leave garbage there.
- Transparent materials use custom blending with alpha source factor 0 and destination factor 1, so they never overwrite the id channel.
- A material can cheat: floating specks write a fake depth so distance fading does not remove their line; the sky writes two different ids for cloud and clear sky so clouds get an ink edge.

### The outline pass

A full-screen material run straight after the scene render. Paraphrased:

```
offset = (1 / textureSize) * thickness * min(1, screenHeight / 1300)
read id, depth, normal, mask at centre and at left, right, down, up
for each of id / depth / normal:  gx = (left − centre) − (right − centre);  gy likewise;  v = length(gx, gy)
edge_k = remap(remap(v, lo_k, hi_k), threshold_k, threshold_k + 0.2)      // two-stage soft threshold
depth threshold is raised by (1 − centreNormal.z)                          // fewer false lines on grazing surfaces
mask = mask of the nearest of the five samples;  mask *= fade(viewDistance, 5 → 80)
line = clamp(edge_id + edge_normal + edge_depth) * mask
colour = mix(scene, lineColour, line);  then a 32³ colour-grading LUT
```

| Uniform | Gameplay | Title scene |
|---|---|---|
| Thickness | 1 texel offset (so a line is about 2 px wide in the render target) | same |
| Resolution scale | `min(1, height / 1300)`; below that height the id signal is also weakened toward 0.6 | same |
| Line colour | `#363a3c` (dark neutral grey, not black) | `#373f42` |
| Id range → threshold | 0.0001 → 0.0002, then 0.1 | same |
| Depth range → threshold | 0.0001 → 0.01, then 0.1 + (1 − n.z) | then 0.25 + (1 − n.z) |
| Normal range → threshold | 0.4 → 0.5, then 0.3 | same |
| Smooth margin | 0.2 | same |
| Distance fade | full at 5 units, gone at 80 | 50 → 300 |

- **Line breaks** come from the mask, written per material: terrain multiplies it by thresholds of the triplanar noise (lines vanish in patches); characters use a cheap sum-of-six-sines noise in model space, `step(0.3, n)` on the noise remapped to 0..1, which removes roughly a tenth of each contour (fraction INFERRED from the noise statistics); disabled objects write 0. CONFIRMED
- **Extra hand-drawn lines** (rock strata, grass edges, wet line) are made by **adding noise-driven offsets to the surface id**, so the id edge detector draws them. No line geometry. CONFIRMED
- **Wobble:** none on world outlines. Words searched with zero hits: wobble, jitter, boil, grain, hatch, halftone. The lively feel comes from (a) the broken lines, (b) animation on **stepped time** (`floor(time × 2) / 2` for specks and galaxies, 8 fps mouths), (c) per-glyph position jitter of 0.0025 units on speech text, re-rolled about 1.6 times a second, (d) the 8-frame hand-drawn loader. CONFIRMED
- **Water** is rendered afterwards into its own half-float target that shares the scene's depth texture. The outline pass lays water over the scene and recolours any line that is under water to the water colour. CONFIRMED
- **After the outline pass:** tetrahedral 3D LUT (32³), then the frame goes to a final triangle that adds two slanted white wipes, a flash (vibrance + brightness) and a dark menu overlay, then the UI pass, then **SMAA (preset "high")** which also does output encoding. CONFIRMED
- The UI layer has its own, simpler 5-tap outline on its own target, colour `#455762`. CONFIRMED

---

## 4. Sky and background

Source: gameplay sky `@1643870`, title sky `@1238329`, specks `@1269560`, galaxies `@1273921`, atmosphere `@1256379`.

- **Gameplay sky:** an inside-out sphere of radius 55 around a planet of ≈ 25. Its shader multiplies two samples of a 512² cloud noise (one scrolling at 0.0005 per second), then **thresholds at 0.27**: flat cloud shapes, two cloud tints blended by screen height, one sky colour. Cloud and clear sky write different ids, so the outline pass inks the cloud edges. CONFIRMED
- The sky sphere is **re-oriented to the player's frame every frame**, then counter-rotated by 90 % of the player's frame change. Clouds therefore slide past at about a tenth of your walking speed (parallax), and the texture poles stay out of sight. CONFIRMED
- **Title sky:** a flat-colour inside-out sphere (radius 150 × 4). All the life comes from the layers in front of it. CONFIRMED
- **Floating specks:** `THREE.Points` built from a 4 KB authored point cloud with a random RGB per point. A 256×16 strip holds 16 little marks; each point picks one, alpha-tested (no blending). Size = `screenHeight / 50..70` px. Rotation and a small vertical bob change on stepped time, **twice a second**. The larger ones write outline mask 0.1 and a fake near depth so they get a faint ink edge. They fade in over 2 s while the cloud rotates 135° over 4 s. CONFIRMED
- **Galaxies:** a few quads on a shell, each a 128² mask minus a little noise, thresholded and discarded, three flat tints chosen by id, rotated in **steps** (0.06 rad, twice a second), some flipped, some turned into discs. CONFIRMED
- **Atmosphere:** an inside-out sphere just outside the title planet (radius 38); triplanar noise × a fresnel term, thresholded at 0.3 and discarded, one flat colour. Reads as wisps of cloud around the globe. CONFIRMED
- Birds are GPU-instanced meshes following authored curves, with wing flapping in the vertex shader. CONFIRMED

---

## 5. Title and intro

Source: main controller `@1866175`, title scene `@1573064`, title blocks `@1263500`, button `@1568881`, loader markup and `assets/style-BgpnrCnL.css`.

### Loading screen

- HTML, not WebGL: a centred 90×90 SVG of **8 hand-drawn frames** (an envelope and the word "loading", each frame redrawn slightly differently as polylines). CSS shows one frame at a time, 0.125 s each, with a `visibility` keyframe animation and staggered delays. That is an 8 fps line boil with no JavaScript. CONFIRMED
- It is shown before the first scene and again while the planet builds after Begin. CONFIRMED

### Title scene

- A **separate scene with its own lighter assets**: a single low-detail planet mesh (337 KB), water, trees and clouds, plus sky, atmosphere, specks, galaxies, birds, cables, a waterfall, the title and a button. The playable planet is not loaded yet. CONFIRMED
- Camera: orbit camera 120 units out, looking slightly below centre, auto-rotating; user rotate/zoom/pan disabled; a little pointer sway. CONFIRMED
- **Title:** nine letter blocks in a 3×3 grid, one `BatchedMesh`, parented to a point 45 units in front of the camera so it stays fixed on screen while the planet turns behind it. Invisible boxes in a second batched mesh are the hit targets. Hover: scale 1.05 then elastic back. Swiping across a block flips it half a turn with an elastic ease (2.5 s) and plays one of three sounds. CONFIRMED
- **Button:** a small 3D mesh with vector text. It reads "BEGIN" for a new visitor and "ENTER" when saved progress exists (`localStorage`). CONFIRMED
- **Play-in timeline** (seconds): planet group rises from 80 below (0.2–2.45), tumbles half a turn forward (0.2–2.2), scales 0.3 → 1 (0.2–6.5), spins 270° (0.35–6.0); atmosphere 1.45; blocks from 2.35, each 0.075 later than the last, flying out from the centre block with random spin and an elastic ease over 3 s; galaxies 2.2; birds 2.7; button 3.3; input enabled at 3.0. CONFIRMED

### On Begin

| t (s) | What happens |
|---|---|
| 0 | Button and title input off; button spins away |
| 0.2 → 1.2 | Auto-rotate speed and pointer sway ease to 0 |
| 0.2 → 2.7 | Camera yaw −45°, polar → 1.7 rad, custom ease |
| 0.6 → 3.35 | Camera distance 120 → 40 (the zoom toward the planet) |
| 0.4 → 3.75 | Camera rolls −45° |
| 0.85 → 2.0 | A slanted white wipe covers the screen; a brightness flash builds from 1.0 and peaks at 2.0 |
| 1.5 | Loader spinner shown over the white |
| 2.0 | Title scene disposed, so the camera moves above are cut off about half way: **the zoom never finishes on screen**. The planet scene is built **now**, behind the white (adaptive resolution paused meanwhile) |
| ready | Flash fades over 1 s, second wipe opens over 2 s, loader hidden |
| ready → +2 | Follow camera eases from radius 12 to 5.1 (section 2) |
| first visit | Then: camera turns to face the character (2.5 s), three lines of monologue (click to advance), controls come back on as the camera starts its 2.25 s return |
| return visit | Controls on 2 s after the wipe starts opening; pointer sway returns over 4 s |

All CONFIRMED. The trick worth keeping: **the cut between two scenes is hidden under a white wipe, and the heavy load happens while the screen is white.** The zoom is never a continuous flight from space to street.

---

## 6. Assets

Sizes are from the mirror, which is incomplete (no `hitmesh_*`, no `full-lod-*`, no avatar or grass files). Totals are therefore a lower bound. CONFIRMED (what is listed), not verified (real totals)

| Kind | Format | Files | Size in mirror |
|---|---|---|---|
| Geometry | raw Draco `.drc` (not glTF) with a small JSON header naming attributes | 111 | 5.1 MB |
| Terrain, top detail | `full_0..9.drc` | 10 | 2.49 MB (220–324 KB each) |
| Tree foliage | `tree-leaves_0..4.drc` | 5 | 1.12 MB |
| Title planet | `intro/planet.drc` and friends | 7 | 0.44 MB |
| NPCs | mesh + bones + one file per animation clip, all `.drc` | 70 | 1.4 MB (median 16 KB) |
| Textures | KTX2 (Basis); noise and mask textures only | 19 | 0.65 MB without a debug UV checker |
| Palette | `atlas.png` 16×16 | 1 | 375 B |
| Colour grade | `lut.ktx2` 32×32×32 | 1 | 97 KB |
| Audio | Ogg | 54 | 4.6 MB (music 2.3 MB desktop / 1.1 MB mobile) |
| Fonts, icons | custom `.font` / `.icon` curve data for GPU vector text | 3 + 28 | 0.25 MB + 0.12 MB |
| JavaScript | one app bundle + 8 workers | 12 | 2.27 MB (1.9 MB app) |

- **How the world is split:** 10 chunk files per level, 4 levels (`full`, `full-lod-1`, `-2`, `-3`). Each file holds many sub-meshes tagged with a `batchId`; a worker splits them. All sub-meshes of a level go into **one `BatchedMesh`**, so a level is one multi-draw call. Low-memory devices (iPhones) load a `low/` set with 3 levels. CONFIRMED
- **Level choice per sub-mesh** by distance from the player to the nearest point of its bounding sphere: ≤ 6 → level 0, ≤ 12 → 1, ≤ 20 → 2, beyond → 3. CONFIRMED
- **Vertex attributes that carry the look:** `uv` (palette swatch), `surfaceId` (outline id), `elementId` (1 = natural rock/ground, else man-made), `skipcollision` (on the hit mesh), plus `batchId`. CONFIRMED
- **Instancing:** grass and butterflies are `InstancedMesh` patches built in a worker from a point-cloud file; each patch is culled by its bounding sphere. Characters (up to 15 networked players) share one `BatchedMesh` with a bone-matrix float texture, 32 bones each. CONFIRMED
- **Workers:** Draco decode, geometry split/instancing, BVH build, character mesh merge, image bitmap decode, glyph and MSDF generation, EXR. CONFIRMED
- **Animation:** each clip is its own `.drc` file turned into a three.js clip by their loader (how the tracks are packed inside was not traced). Blending is plain `AnimationMixer` weights driven by horizontal speed (idle / walk / run / air). CONFIRMED

---

## 7. UI

Source: UI scene `@1860471`, dialogue box `@1798609`, bubble and text materials `@1626900–1632000`.

- **Everything interactive is WebGL.** A separate orthographic UI scene (a 2D layer and a 3D layer) renders after the world, with its own outline pass. CONFIRMED
- **Text** is real vector text on the GPU: glyph outlines stored as curve and band textures and evaluated per pixel (the "Slug" approach), so it is sharp at any size. Fonts are pre-converted to `.font` files; icons to `.icon`. CONFIRMED
- **Speech bubbles in the world:** a camera-facing quad. The rounded rectangle is a signed-distance function in the fragment shader and the tail is a second small piece of the same mesh. Text sits 0.005 in front. Bubbles write depth and an outline mask, so the world outline pass draws their ink border, broken by noise like everything else. CONFIRMED
- **Text reveal:** each glyph slides in on a stepped curve (3 or 4 steps, random per glyph), one after another along the line at 35 characters a second (minimum 1 s a line); hiding shrinks glyphs in 1 or 2 steps. CONFIRMED
- **NPC prompt icon:** a small icon above the head that scales in within a set distance, bobs with a sine, and when active shows three bouncing dots. CONFIRMED
- **Dialogue box** (bottom of the screen): title plate, text box and a "next" arrow, appearing at 0, 0.1 and 0.3 s, with a sound on the last. Advances on click or key. CONFIRMED
- **Touch controls:** two ring sprites drawn in WebGL (move stick, jump flash). CONFIRMED
- **HTML is used for:** the loader, the unsupported-browser message, the canvas container (the canvas sits in a closed shadow root), and one empty `#global-ui` div. CONFIRMED
- Menu open/close dims the world through one uniform on the final triangle (0.6 s in, 0.3 s out). CONFIRMED

---

## 8. Audio

Source: audio controller `@1151771`, zone logic `@1601900`.

- Web Audio through three.js's `AudioListener` / `Audio` / `PositionalAudio`, wrapped in their own controller. No Howler. Starts muted. The listener is moved with the camera every frame using ramps. CONFIRMED
- **Ambiences never start or stop.** Seven loops (base + forest, city, factory, beach, waterfalls, temple) all start at volume 0 with `autoPlay` and `loop`. Only volumes change. CONFIRMED
- **Zones are spheres in world space**, each `{ centre, radius, margin }` (radii 10–27.5, margins 2–10). Per frame, for the first zone the player is inside: `volume = remap(distanceToCentre, radius → radius − margin, 0 → 1)`. That zone plays at `volume × 0.5`; every other zone is set to 0; the base bed always plays at 0.5. The fade width is the margin, so the cross-fade is spatial, not timed. CONFIRMED
- **Footsteps are one continuous loop**, not one-shots. Its volume eases (0.25 per frame) toward 1 when the walk+run animation weight is above 0.5 and the character is on the ground, else 0. A second loop (water) takes over when the player's distance from the planet centre is below 22. Both peak at 0.2. Surface is decided by altitude only; there are no per-material footsteps. CONFIRMED
- Jump and land are one-shots fired by physics events. CONFIRMED
- **NPC voices** are wordless clips (3 male, 3 female, 2 special) attached to the NPC as positional audio, started at a random offset and faded in and out over 0.2 s around each line. CONFIRMED (that they loop is INFERRED)
- Small one-shots have a `minTimeBetweenPlays` (0.2 s) so rapid triggers do not stack. CONFIRMED

---

## 9. Performance

Source: adaptive resolution `@866845`, renderer `@884686`, ticker `@654831`, terrain update `@1621300`.

| Trick | Detail | Mark |
|---|---|---|
| Resolution cap | DPR = `min(devicePixelRatio, 1.15)` when the device ratio is ≤ 2, else `min(ratio, 1.5)` | CONFIRMED |
| Adaptive resolution | multiplier 1.0 → 0.6 in steps of 0.1. Starts 2 s in. Every ≥ 4 s (≥ 5 fps samples): average < 30 → down; ≥ 60 → up. Gives up after changing direction 4 times. Paused during scene loads. | CONFIRMED |
| Canvas flags | `antialias: false, alpha: false, depth: false, stencil: false`; all rendering goes through targets | CONFIRMED |
| Anti-aliasing | none on the scene target; SMAA "high" as the last pass | CONFIRMED |
| Frame rate | plain `requestAnimationFrame`, no cap set (a cap exists in the ticker but defaults to off); delta clamped to 100 ms; everything scaled by `delta / 16.67` | CONFIRMED |
| Horizon culling | per terrain sub-mesh: `dot(playerDir, nearestPointDir) < 0.45` (more than 63° of arc away) → hidden. Water uses 0.4. | CONFIRMED |
| Frustum culling | done by hand per sub-mesh, together with the horizon test; three's own per-object culling is off | CONFIRMED |
| Distance hiding | props 15, grass and butterflies 25, NPCs 30, foliage 35 (distance from player to the object's bounding sphere) | CONFIRMED |
| Animation throttling | a character outside the view or beyond 75 units is not animated; inside, the update interval grows with distance up to 0.3 s | CONFIRMED |
| Draw calls | one multi-draw per terrain level, one for foliage, one for all players | CONFIRMED |
| Shadow map | follows the player, covers only ±24 units; halves when resolution drops | CONFIRMED |
| Shared uniforms | resolution, aspect, time and delta ratio live in one uniform buffer used by every shader | CONFIRMED |
| Loading | each scene is uploaded to the GPU before it is shown (`compileAsync` seen for the water scene); other players' geometry is uploaded 512 elements per frame; heavy parsing in workers | CONFIRMED |
| Far plane | 175 for a planet about 50 across, fog hides the rest | CONFIRMED |

---

## What we should do in 02:17

These are recommendations, not findings. They are written against `docs/CONTRACT.md` (R = 40 m, 1 unit = 1 m, Rapier with zero world gravity, flat-colour GLBs, HTML UI, synthesised sound). Where Messenger's numbers are reused they are starting points to tune by eye.

### A. Walker and gravity (`src/cat/walker.js`, `src/world/gravity.js`)

1. Keep the contract: fixed planet, `up = normalize(position)` outdoors, building up inside a gravity zone. This is exactly Messenger's model plus our zones. Blend `up` across the zone apron over about 0.3 s so the cat and camera do not snap.
2. Messenger proves a capsule-versus-triangles pushout is enough. With Rapier, use the kinematic character controller with `setUp(up)` each step, a slope limit near 45° (their floor test is `normal·up > 0.7`), auto-step, and gravity added by hand along `−up`. If Rapier's controller misbehaves on the curve, their recipe (3 substeps, pushout, cancel velocity along the push) is the fallback and needs no engine.
3. Start values scaled for a cat: damping 0.92 per 1/60 s step, 0.65 when idle; walk acceleration giving ≈ 1.6 m/s, run ≈ 2.5 m/s (contract wants a lap of R = 40 in about a minute at a run: 251 m / 60 s ≈ 4.2 m/s is a sprint, so decide which it is); jump buffer 75 ms; "in air" only after 45 ms without ground.
4. Build colliders from the `col_` nodes only, never from visible meshes. Messenger does the same with its hit mesh.
5. Drive direction from the camera: `rig.moveBasis` should project the camera's forward onto the tangent plane with two cross products, as they do.

### B. Camera (`src/camera/rig.js`)

1. One rig, spherical coordinates in the cat's local frame, plus an **overwrite pose and a single blend amount**. `flyTo`, the interior dollhouse view, the title fly-in and thought-bubble framing all become "set overwrite pose, tween the amount". This is the single most reusable idea in their code.
2. Start: FOV 45, near 0.1, far about 200. Follow distance 2.6 m, polar 76° from up, look target 0.35 m above the cat and 0.4 m ahead. Pitch limits 45°–110°. With R = 40 and the eye near 1 m up the horizon is about 9 m away, the same proportion as theirs.
3. Smoothing: target 0.175, yaw re-centre 0.03 × facing factor, pose 0.075, distance 0.035 (0.35 while blocked). Convert every factor with `1 − (1 − k)^(dt × 60)`.
4. Collision: Rapier ray from target to camera, shorten to 0.9 × hit, then a small sphere overlap test stepping in 5 % at a time, at most 10 steps; grow back 5 % per frame. Skip colliders of parts that are currently cut away (their `skipcollision` idea).
5. Add their two cheap life-givers: pointer sway (≤ 0.07 rad around the target) and a slow sine drift (0.05 rad, 0.2 Hz). Scale both by one number and turn it down in cut-scenes and interiors.
6. No wheel zoom to begin with. They ship without it.

### C. Render pipeline (`src/render/pipeline.js`)

1. **One render target, two attachments, half-float, with depth:** `new THREE.WebGLRenderTarget(w, h, { count: 2, type: THREE.HalfFloatType, depthBuffer: true })`. Attachment 0 = colour + surface id in alpha. Attachment 1 = depth, packed normal, outline mask.
2. **One toon `ShaderMaterial` with `lights: true`**, built in `adopt()` from the palette key in the material name. It must declare `layout(location = 1) out highp vec4 gInfo;` and write it. **Every drawable in the scene needs a material that writes both outputs** (sky, signs, glows, particles, the ground). Stock three.js materials will not. Put this in `RULES`-level notes for the render owner.
3. **Surface id without authoring:** in `adopt()` give each (node, material) pair a random id in 0..1 as a uniform or a constant vertex attribute. Different coloured parts and separate nodes then get ink between them for free; creases come from the normal test. Where a line is wanted inside one flat part, split the part in Blender.
4. **Outline pass** as in section 3: 5 taps, three signals. Begin with their thresholds (id 0.1, depth 0.1 + (1 − n.z), normal 0.3, margin 0.2), 1 texel offset, scale `min(1, height / 1300)`. Fade 4 m → 60 m. Line colour: a deep indigo from our palette rather than grey, and never pure black.
5. **Our wobble (they have none):** before sampling, offset the outline UV by a tiling noise × about 0.75 texel, and re-seed that noise on stepped time, `floor(t × 8) / 8`. Add the same stepped time to the line-break mask. This gives a boil at 8 fps that matches the 12 fps puppet. Test that it does not shimmer when the camera moves; if it does, anchor the noise in world space (triplanar) instead of screen space.
6. **Line breaks:** write the mask from a world-space noise threshold on buildings and ground (start near 10–15 % missing, as theirs), model-space on the cat (the same, raise it if the cat looks too tight).
7. **Night lighting, two bands plus pools:**
   - Moon = one directional light with one shadow map, aimed by `setFocus(position, up)` so its angle is fixed in the player's frame (their follow-light). Half-size about 18 m, map 2048², halve it when resolution drops.
   - Band cut `smoothstep(0.2, 0.4, lit)`; harder (0.1–0.15) on the cat.
   - Shadow colour derived in HSV like theirs, but pushed toward indigo: hue shifted toward 0.68, value × 0.55, saturation up a little. Derive, do not author a second palette.
   - `light_` pools: no shadows. In the shader, loop over the nearest 6–8 pools (sorted on the CPU each frame by distance to the focus), each adding `colour × step(threshold, falloff × max(N·L, 0))` in one or two hard bands. This is new work; Messenger has a single light.
   - Emission (`glow_`, lit windows) bypasses the banding and writes outline mask 0 on its bright face so glows are not ringed with ink.
8. **Paper and pencil (they have none):** do both in the outline pass so there is still only one full-screen pass: multiply by a tiling paper texture in screen space (strength about 4 %), and in pixels that fell in the shadow band (pass a flag in a spare channel, or compare luminance) add a hatch texture sampled in screen space at stepped time.
9. **Fog:** exponential-squared toward a near and a far night colour, as theirs. It hides the far side of the far plane and softens the horizon.
10. **Near-camera dissolve** in thin stripes within 0.1–0.4 m of the camera. It makes camera-through-wall moments read as drawn rather than broken.
11. Final order: scene (2 targets) → outline + paper + hatch + grade → fades/wipes → SMAA or FXAA with output encoding. Canvas created with `antialias: false, depth: false, stencil: false`.
12. **Draw calls, later:** the contract's "one material per palette colour" is fine for the test version. When the town grows, bake the colour into a vertex attribute (or a palette UV) in `adopt()` and merge static parts per building and per cut-away group, then move to `BatchedMesh` per level with `setVisibleAt`. Their whole terrain is one draw per level.

### D. Dollhouse cut-away (`src/world/buildings.js`)

Messenger has no interiors, so this is ours. Three pieces of theirs help:

1. Hide with a **dissolve, not a pop**: give cut-away nodes a `uCut` uniform and discard by a dot or stripe pattern over about 0.3 s, at stepped time. The outline pass then inks the freshly revealed edges with no extra work because ids and depth change there.
2. Exempt hidden nodes from camera collision (they stay solid for the cat, as the contract says).
3. Move the camera with the overwrite pose (B1): on `interior:change`, set the pose to the building's front-right view and tween the amount; on leaving, tween back.

Also: wall stubs (contract) need their own surface id so the kerb reads as a drawn line.

### E. Sky (`src/render/sky.js`)

1. Inside-out sphere at about 2.2 × R. Shader: two samples of one tiling noise, one drifting slowly, multiplied and **hard-thresholded** into flat cloud shapes; write a different id for cloud and for sky so clouds get an ink edge. Night colours from our palette.
2. Re-orient the dome to the player's frame each frame and counter-rotate by 90 % of the frame change, so clouds drift past slowly and no texture pole is ever overhead.
3. Stars and floating specks: `THREE.Points`, a small sprite strip, alpha test instead of blending, size tied to screen height, twinkle and rotation on stepped time (2 per second). For the title globe add a thresholded-noise atmosphere shell just outside the planet.

### F. Title and intro (`src/game/flow.js`, `src/game/intro.js`)

1. Follow their structure, not their layout: **a light title scene first, the heavy load hidden behind a full-screen cover.** For us the cover can be an ink wash or the clock face rather than a white wipe. Do not attempt one unbroken flight from orbit into the room.
2. Timing to aim for: title elements arrive within 3.5 s, staggered 0.075 s apiece, elastic settle; input opens at 3 s. Begin → cover fully closed by 2.0 s → reveal over 2 s → camera settles over 2–3 s → thought bubbles → controls on.
3. Hand-over as in their code: give control back at the moment the camera **starts** returning to the follow pose, not after it arrives (the return blend takes 1.25–2.25 s and walking during it feels fine), and restore pointer sway slowly (over the blend, or 4 s) so the first seconds are steady.
4. Returning visitor: change the button label and skip the monologue, as they do ("Begin" / "Continue" fits rule 25).
5. Loading: their 8-frame SVG line boil at 0.125 s a frame is a cheap way to make our clock look hand-drawn: draw the digits as 3–4 slightly different stroke sets and cycle them with CSS.

### G. Assets (Blender scripts, `core/assets.js`)

1. Keep GLB. Their raw Draco files buy little over GLB with Draco or Meshopt compression. Their whole top-detail terrain is 2.5 MB; aim for the test slice well under that.
2. Colour stays flat and palette-driven. Their entire world uses a 16×16 palette and a handful of noise textures (0.65 MB in total).
3. Levels of detail are not needed at our size until proven otherwise. If they are: distance bands 6 / 12 / 20 in their units scale to roughly 10 / 20 / 35 m for us.
4. Decode and build colliders off the main thread only if a load takes longer than about a second; they need workers because of volume, we may not.

### H. UI (`src/ui/*`)

1. Stay with HTML and CSS (contract). Their GPU vector text is a large system and gives nothing a web font cannot, except being inside the outline pass.
2. Borrow the feel: bubble anchored by projecting a world point each frame; text revealed in stepped increments at about 35 characters a second; glyph or line jitter re-rolled about 1.6 times a second (`steps()` animations); a wobbly border via an SVG turbulence/displacement filter re-seeded on stepped time; the three-bouncing-dots prompt above interactive points; staggered 0.1–0.3 s entrance of box parts.
3. Dim the world for cards with one uniform in the final pass (0.6 s in, 0.3 s out).

### I. Audio (`src/audio/audio.js`)

1. Start every ambience layer once at gain 0 and only move gains. Zones as `{ centre, radius, margin }` spheres from `layout.js`; gain = remap of distance across the margin; one base night bed always on. Indoors is simply another zone keyed on `interior:change`.
2. Footsteps as a continuous soft loop whose gain follows "moving and grounded" (ease 0.25 per frame); swap the loop by surface from the collider the cat stands on (`cat:step (surface)` already exists) rather than by altitude.
3. One-shots get a minimum re-trigger gap of 0.2 s. Start muted until the first click.

### J. Performance

1. `renderer.setPixelRatio(min(devicePixelRatio, 1.15))` on ordinary screens, `min(ratio, 1.5)` above 2. This matters more with a 2-target half-float scene than any other setting.
2. Adaptive multiplier 1.0 → 0.6 by 0.1 on 4 s windows (< 30 fps down, ≥ 60 up), stop after 4 reversals, pause during loads. Halve the moon shadow map below 0.9.
3. Horizon culling per building: hide when `dot(normalize(catPos), normalize(nearestPointOfBounds)) < 0.6`. With R = 40, an eye 1.2 m up and roofs at 7 m, a roof can be seen up to about 46° of arc away (cos ≈ 0.69), so 0.6 leaves a margin. Messenger's 0.45 suits its taller mountains. Turn the test off for the title globe.
4. Distance hiding for small props and light pools at about 25–35 m; they are beyond the horizon anyway.
5. Clamp frame delta to 100 ms. The contract's "at most 4 fixed steps a frame" already covers the rest.

---

## Not found, or not verified

- **Interiors, cut-aways, navmesh, physics engine (Rapier/Cannon/Ammo), Howler, wobble, paper grain, hatching:** searched, zero hits. They are not in Messenger.
- **Real download totals:** the mirror lacks the collision mesh, lower detail levels, avatar and grass files, and two files are fallback HTML pages. Sizes in section 6 are a lower bound.
- **Mesh statistics** (triangle counts, character height, building sizes): `.drc` files were not decoded, by the no-run rule.
- **Default control mode** (automatic or manual) and where the hemisphere light option is consumed: not traced.
- **How it looks in motion:** nothing was run. Visual claims (line width "about 2 px", "a tenth of each contour missing") come from reading thresholds, not from pixels. Check against `docs/refs/messenger-*.png`.
- three.js r180 was read; 02:17 uses r187. `count` on render targets, `BatchedMesh.setVisibleAt` and user-declared `layout(location = 1)` outputs in `ShaderMaterial` should behave the same, but confirm in the render proof.

## How to find things again

The clone lives in the session scratch folder and may be gone. To recreate: `git clone --depth 1 https://github.com/arafays/messenger-copy` into a new empty folder, and only read it (same rules as above). The mirror may change; offsets below are for the file named at the top.

| Topic | Offset in `App3D-BLRWK1h9.js` | Search string |
|---|---|---|
| Frame ticker, delta ratio | 654831 | `_averageFPS` |
| Maths helpers (frame-rate independent lerp) | 650005 | `lerpCoefFPS` |
| Adaptive resolution | 866845 | `class adaptiveDPR` |
| Base camera (sway, drift) | 870453 | `function baseCamera` |
| Renderer flags | 884686 | `new WebGLRenderer(` |
| Two-target render pass | 1104812 | `class MultipleRenderPass` |
| Final SMAA pass | 1104457 | `addSMAA` |
| Audio list | 1151771 | `class audioController` |
| Final wipes and flash | 1162603 | `class baseShader` |
| Outline function and thresholds | 1174216 | `float outline(` |
| Toon material (vertex, fragment) | 1193789, 1199251 | `fragment=` |
| Title planet material | 1221332 | `function introMaterial` |
| Title blocks | 1263500 | `title_vertical` |
| Specks, galaxies, atmosphere | 1269560, 1273921, 1256379 | `particle_sprites`, `Galaxies`, `class atmosphere` |
| Follow light and shadow | 1277561 | `class followCSM` |
| Follow camera | 1282816 | `isFollowCamera=!0` |
| Capsule collision and movement | 1340000 | `_performShapecast` |
| Batched skinned characters | 1353500 | `MAX_VERTICES_PER_CHAR` |
| Player controls | 1383664 | `class charactersControls` |
| Title scene and Begin animation | 1573064 | `class introScene` |
| Gameplay outline pass, water pass | 1578262, 1579829 | `class waterPass`, `class outlines` |
| Ambience zones, footsteps | 1601900 | `ambianceSpheres` |
| Dialogue camera lock | 1611989 | `lockCameraObject(){` |
| Terrain chunks, levels, horizon cull | 1618100 | `class terrain` |
| Planet scene, arrival animation | 1623378 | `class planet extends scene` |
| Bubble and vector text materials | 1626900 | `function bubbleMaterialGenerator` |
| Gameplay sky | 1643870 | `class sky{` |
| UI scene | 1860471 | `class uiScene` |
| Scene switching | 1866175 | `class mainController` |
| Loader CSS | `assets/style-BgpnrCnL.css` | `svelte-7zu2uc-sequence` |
