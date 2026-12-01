# Wave 2 briefs (second pass, 2026-12-01)

One section per task. Each task keeps its own log in `docs/progress/<task>.md` (State, Done, Next, Gotchas): create it at the start with State: IN PROGRESS, rewrite it after each milestone, set State: DONE at the end.

## For every model task

Read first, in this order: `docs/progress/_model-brief.md` (how to build a model; all of it applies), `docs/CONTRACT.md` sections 1 to 3 and **section 8** (the planet is now radius 34; nothing big is flat; role palette keys for repainting), `docs/BRIEF.md` (look and mood), `docs/research/blender-pipeline.md` (`lib.py` and how to run a build). Look at `tools/blender/out/previews/street_lamp_iso.png`, `home_iso.png` and `tapri_iso.png`: that is the family your models join.

- One script per task: `tools/blender/build_<task>.py`, a function per asset, `-- <asset> ...` builds some, no argument builds all (see `build_fillers.py` for the shape). Each asset: `public/models/<asset>.glb`, a `.blend` and previews under `tools/blender/out/`.
- Blender: `"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup --python tools/blender/build_<task>.py -- <args>`. Other agents are building other models at the same time: write only your own files.
- Night scene, seen from 4 m behind a cat 0.3 m tall, and from far away on the title globe. Big readable shapes, saturated colour accents, one or two glowing things. Low poly on purpose: trees, people and props are chunky clay, not detailed.
- Indian and specific: the things a Delhi mohalla really has. Invent every name; copy no real brand, logo or vehicle design.
- Colliders: few and simple boxes. Anything the cat can jump on (under 1.3 m high) gets a collider on top.
- Lights: at most two `light_` marks per asset, radius 2 to 4.
- Say in your progress file, under Gotchas: each asset's size, triangle count, which palette key is the wall, the band, the trim and the door (or body, cloth), every `sign_` id with its size, every `light_`, `pt_`, `dyn_` and `spawn_` node.
- Six look-and-improve rounds at most per asset. Then `node tools/inspect_glb.mjs public/models/<asset>.glb` and check your acceptance list.

## room2

Edit `tools/blender/build_room.py` (read `docs/progress/room.md` first) and rebuild `room.glb` with CONTRACT 8.6: the bedside clock, the static bowl with `bowl_food`, the bag of cat food, `pt_clock`, `pt_bowl`. Everything else in the room stays exactly where it is, with the same node names.

- The clock sits on the bedside table (x 1.2..1.65, y 3.25..3.7) where it can be seen from the dollhouse camera at the front-right (+x, −y, above) and from the bed: turn its face toward −y, angled a little to +x. Move the phone or the glasses a few centimetres if they are in the way. Dark body, two round bells or a snooze bar on top, short legs.
- Bowl and bag: by the wall to the right of the room door, where `dyn_bowl` is now (look it up in the script). The bag stands against the south partition; the bowl 0.35 m to its side. Kibble: `bowl_food` is a low dome of small brown lumps (a new palette colour is fine), also a few spilled pieces on the floor as part of the static room.
- Acceptance: `inspect_glb` shows `bedclock`, `sign_bedclock`, `pt_clock`, `bowl`, `bowl_food` as a child node of `bowl`, `col_bowl`, `bag_food` with its origin on the floor at the bottom edge nearest the bowl, `sign_bag`, `col_bag`, `pt_bowl` (kind `bowl`); no `dyn_bowl`; every node the old `room.glb` had is still there (compare the two inspect outputs before and after); under 31,000 triangles. Close-up previews of the bedside table and of the bowl corner, looked at.

## person

`tools/blender/build_person.py` → `person.glb`, exactly CONTRACT 8.5. This one model is every person on the planet, so the base body must be neutral (neither clearly a man nor a woman without its optional parts) and the optional parts must change the silhouette a lot.

- Style: the sleeping human in `room.glb` and the cat (`tools/blender/out/previews/cat_iso.png`, `room_iso.png`). Clay figure, big head, simple dot eyes (`eye_l`, `eye_r`, separate so they blink), a small nose bump, no mouth or a tiny one. Mitten hands. Chunky shoes.
- Every joint pivot must be where the contract says, because the engine rotates the nodes: check by rotating `arm_l` 90 degrees about X in a test preview (the arm must swing forward from the shoulder, not detach) and bending `shin_l`, `fore_r`. Render one preview in a walking pose and one sitting (hips lowered, thighs forward, shins down) built by rotating the nodes, then restore the rest pose before export.
- Limbs overlap their parents inside the joint (a ball at each joint) so no gap opens when they bend.
- Optional parts: see the tree in the contract. Make each one bold: a turban is big, a bun is a clear ball, the dupatta drapes across the chest and down the back, the apron is a chaiwala's, the shawl wraps the shoulders, the skirt is a wide bell to the shins.
- Previews: the bare base; four dressed variants made by hiding parts (an uncle with moustache, bald ring and shawl; an auntie with bun, bindi, dupatta and skirt; a young man with short hair, glasses and phone; a chaiwala with cap and apron holding `item_glass`).
- Acceptance: every node in the contract tree present with that parent; pivots as described; the six `p_` materials and no stray skin-coloured key; under 6,000 triangles; the pose previews look right.

## cars

`tools/blender/build_cars.py` → `car_a.glb`, `car_b.glb`, `car_c.glb`, exactly CONTRACT 8.4. They drive round the main street for ever, so they are seen from behind, from the side and from above.

- `car_a`: a small rounded city hatchback, 3.3 long × 1.5 wide × 1.45 high. `car_b`: an old boxy three-box sedan with chrome bumpers and a roof carrier with a tied bundle, 3.9 × 1.55 × 1.4. `car_c`: a three-wheeled goods tempo, a small cab in front and an open load bed with sacks and a tarpaulin behind, 3.2 × 1.4 × 1.7 (wheels: `wheel_f`, `wheel_bl`, `wheel_br`).
- Toy proportions: tall cabin, big wheels (radius 0.3 or more), thick bumpers. Dark `glass` windows (no driver needed; the tempo's cab has dark glass too). A number plate plane coloured `auto_yellow` or `cream`, no text. One small dent or a garland or a "horn please"-style painted flourish (shapes only, no words) per car.
- Body colour on `paint_body`, bumpers and trim on other keys, so the engine can repaint only the body.
- Acceptance per car: `body`, the wheel nodes with origins at the wheel centres and axle along X, `glow_head`, `glow_tail`, `light_head` as specified, `col_body`, `col_roof`; sits on the ground (wheels touch z = 0); under 9,000 triangles; iso, side and top previews looked at, and one preview of all three in a row with `auto.glb` beside them for scale.

## wheels

`tools/blender/build_wheels.py` → `scooter.glb`, `bike.glb`, `cycle.glb`, `auto_run.glb` (CONTRACT 8.4).

- `scooter`: a classic step-through scooter on its stand, spare wheel on the back, 1.75 long. `bike`: a commuter motorbike on its side stand, leaning a little, a helmet on the mirror, 2.0 long. `cycle`: a black roadster bicycle with a carrier and a milk can, on its stand, 1.8 long. Each is ONE `dyn_` node (`dyn_scooter`, `dyn_bike`, `dyn_cycle`; mass 30, 60, 12) with two or three `col_` box children (frame, handlebar, seat). Body colour on `paint_body`.
- `auto_run`: read `tools/blender/build_auto.py` and its preview, and make the moving version in the same design: `body` (with a seated driver in a khaki shirt, built from simple clay shapes, hands on the handlebar), `wheel_f`, `wheel_bl`, `wheel_br`, `glow_head` (one lamp), `glow_tail`, `light_head`, `col_body`, `col_roof`. Green lower body on `paint_body`, yellow top stays `auto_yellow`.
- Acceptance: the nodes above; two-wheelers stand upright on z = 0 with the origin at the centre of mass; `auto_run` matches `auto.glb` in size; each under 7,000 triangles; previews looked at.

## fillers2

`tools/blender/build_fillers2.py` → `filler_f.glb`, `filler_g.glb`, `filler_h.glb`. Read `docs/progress/fillers.md` and `tools/blender/build_fillers.py` first: same street, same wall thickness, window style, parapets, plinths, skirt to z = −1.0, roof clutter. Shells: no interiors. These three must not look like the first five.

- `filler_f`: a corner sweet shop with a flat above, 7 × 6.5, two storeys. Ground floor open-fronted behind a glass counter lit from inside (`glow_counter`, a `light_shop` radius 3): trays of sweets as coloured blobs, a big kadhai on a stove at the front corner, a striped awning (`paint_cloth`). Board `sign_shop_f` (4 × 0.8) above the awning. Upstairs a rounded corner balcony with a railing and a drying saree. A side wall with a painted advertisement panel `sign_wall_f` (2.4 × 1.6).
- `filler_g`: a single-storey clinic, 7.5 × 6, about 3.6 tall. A verandah across the front with three pillars and two steps (with a ramp collider), a wooden bench on it, a green plus sign (a green plus, never a red cross) on a small lit box `glow_plus`, board `sign_shop_g` (3.6 × 0.7), a notice board `sign_notice_g` (0.9 × 0.7) by the door, a hand pump and a potted plant in front, a water cooler. One `light_verandah` radius 3.
- `filler_h`: an old haveli-style house, 8 × 7, two storeys. A deep arched doorway with a heavy studded double door, a projecting wooden balcony (jharokha) with small arches above it, carved brackets, a painted border along the top of the wall, a niche with a diya beside the door (`glow_diya`, `light_diya` radius 2), a stone bench (chabutra) along the front that the cat can walk on, number plate `sign_house_h` (0.5 × 0.25). Peeling paint shown as patches of a second wall colour.
- Role keys: `paint_wall`, `paint_band`, `paint_trim`, `paint_door` on all three (plus `paint_cloth` for the awning).
- Colliders: at most eight per building. Under 9,000 triangles each. At most six non-`col_` nodes each besides signs, glows and lights.
- Acceptance: as in the fillers brief, plus the role keys; a line-up preview of f, g, h with `filler_b` and `home` for comparison, looked at.

## landmarks

`tools/blender/build_landmarks.py` → `mandir.glb`, `water_tower.glb`, `kiosk_paan.glb`, `kiosk_milk.glb`. These are the things you recognise the neighbourhood by from far away.

- `mandir`: a small neighbourhood temple, 5 × 5 footprint, about 6.5 tall: a raised plinth with three steps at the front (ramp collider), an open-fronted sanctum with a soft orange glow inside (`glow_sanctum`, `light_sanctum` radius 3.5) and no idol or figure (a lit niche with a diya and flowers only), a stepped shikhara tower with a kalash on top and a saffron triangular flag on a pole, a brass bell hanging in the entrance low enough to see: the bell is its own node `bell` (origin at its top, so the engine can swing it) with `pt_bell` under it (`kind: "bell"`, label "Bell", radius 1.3). Marigold garlands along the front. Whitewashed walls on `paint_wall`, trim on `paint_trim`. The cat can walk onto the plinth and into the sanctum mouth.
- `water_tower`: a municipal overhead water tank, 4.5 across, 11 tall: four concrete legs with cross braces, a round tank with a domed top, a ladder, a pipe down one leg, a small pump room at the base with a tin door, stains under the tank. `sign_tower` (1.6 × 0.5) on the tank. A tiny red lamp on top (`glow_beacon`). Colliders: the four legs and the pump room only.
- `kiosk_paan`: a tiny paan and cigarette cabin on four legs, 1.6 × 1.3, 2.4 tall: a shuttered box with a fold-down counter, hanging packets as coloured strips, jars, a bulb (`light_bulb` radius 2.5, flicker 1, `glow_bulb`), board `sign_kiosk_paan` (1.4 × 0.35). Body on `paint_body`.
- `kiosk_milk`: a milk booth, 2.2 × 1.8, 2.6 tall: a white and blue cabin with a service window and a ledge, stacked crates beside it (static), a painted cow-less plain board `sign_kiosk_milk` (1.8 × 0.4), a tube light (`light_tube` radius 3, `glow_tube`). Body on `paint_body`.
- Acceptance: the nodes named; `mandir` under 9,000 triangles, the others under 5,000; skirts or legs down to z = −0.6; a preview with all four beside `home` for scale, looked at.

## park_play

`tools/blender/build_park_play.py` → `bench.glb`, `swing.glb`, `slide.glb`, `seesaw.glb`, `roundabout.glb`, `bin_penguin.glb`, `park_lamp.glb`, `football.glb`. A children's park in a Delhi colony: painted iron pipe in primary colours, chipped.

- `bench`: a cast-iron and wooden-slat park bench, 1.6 long. Colliders: seat and back. `spawn_sit` on the seat (an empty at the middle of the seat, facing forward: a person can be seated there).
- `swing`: an A-frame with two swings, 3.2 wide × 2.4 tall. Each seat is its own node `seat_l`, `seat_r` (origin at the top bar where its chains hang, so the engine can swing it; chains are part of the seat node). Colliders: the frame legs only.
- `slide`: a ladder up to a small platform and a steel chute, 3.4 long × 1.9 tall. Colliders: a ramp box along the chute (the cat can walk up it and slide down), the platform, the ladder as a steep ramp.
- `seesaw`: a plank on a central pivot, 3 m long; the plank is its own node `plank` (origin at the pivot). Collider: the pivot stand, and a box for the plank as a child of nothing (static, resting position: one end down).
- `roundabout`: a small merry-go-round, 2 m across; the turning part is the node `spinner` (origin on the axis). Collider: one low cylinder-like box.
- `bin_penguin`: the classic park dustbin shaped like a penguin with an open beak, 0.9 tall: ONE `dyn_bin_penguin` node, mass 9.
- `park_lamp`: a short lamp post with a round white globe, 2.6 tall. `glow_globe`, `light_globe` (radius 4, colour `#fff1c9`). A `pt_lamp` (`kind: "lamp"`, label "Lamp", radius 1.4) at 0.8 m.
- `football`: ONE `dyn_football` node, a ball of radius 0.13 with dark patches, mass 0.4, `shape: "ball"`.
- Acceptance: the nodes named; each under 3,500 triangles; everything sinks 0.1 m into the ground (legs go down to z = −0.25); a preview with all of them laid out as a playground with `tree.glb`, looked at.

## park_green

`tools/blender/build_park_green.py` → `fountain.glb`, `park_gate.glb`, `fence.glb`, `chhatri.glb`, `tree_a.glb`, `tree_b.glb`, `bush.glb`, `flowerbed.glb`. The garden park: quiet, a fountain in the middle.

- `fountain`: a round stone basin 4 m across with a two-tier bowl in the middle, water as flat discs of `screen_blue`-ish colour (a new palette key is fine) and a few chunky "splash" shapes: the top jet is its own node `jet` (origin at its base, so the engine can pulse it). `glow_water` (the water surface, faint), `light_fountain` (radius 4, cool colour `#9fd8ff`). Colliders: the basin rim as four boxes (the cat can walk on the rim), the centre. A coin or two on the bottom.
- `park_gate`: an arched entrance, 3.2 wide × 3.2 tall: two brick pillars, an iron arch with `sign_park` (2.2 × 0.5) on it, one leaf of the gate open. Opening 1.6 wide, no collider in it.
- `fence`: one straight 3 m length of low painted iron railing on a 0.25 m kerb, 0.9 tall in total, posts at both ends. One collider box. It will be placed many times around the parks, end to end along a curve, so the ends are plain posts.
- `chhatri`: a small domed pavilion on four pillars with a circular plinth, 3.2 across × 3.8 tall, a bench ring inside. Colliders: plinth (the cat walks on it), pillars.
- `tree_a`: a tall neem-like tree, 6.5 tall: a leaning trunk and five or six big rounded leaf blobs in two greens. `tree_b`: a flowering gulmohar-like tree, 5 tall, wide flat canopy with clusters of orange-red blobs. Low poly on purpose: under 900 triangles each. Collider: the trunk only.
- `bush`: a clipped round hedge ball, 1.1 across, 0.9 tall, under 300 triangles, no collider.
- `flowerbed`: a 2.4 × 1.0 bed edged with tilted painted bricks (white and red), marigolds and a rose bush as blobs. Collider: none (the kerb is under 0.12 high).
- Acceptance: the nodes named; fountain under 5,000 triangles, gate and chhatri under 4,000, the rest as given; trunks and posts go down to z = −0.6; a preview of a small garden laid out with all of them, looked at.

## bazaar_stalls

`tools/blender/build_bazaar_stalls.py` → `stall_a.glb`, `stall_b.glb`, `stall_c.glb`, `stall_d.glb`. The weekly mandi: a night market of temporary stalls along a street. Each stall is about 2.8 wide × 2.2 deep × 2.6 tall, open at the front (−Y), a tarpaulin or cloth roof on bamboo poles tied with rope, sagging and patched, and one bare bulb hanging at the front (`glow_bulb`, `light_bulb` radius 3, colour `#ffd28a`; `flicker` 1 on one of the four only). Tarpaulin on `paint_cloth` so the engine can make many colours.

- `stall_a`: vegetables: a sloping wooden table with heaps of chunky produce in clear colours (tomatoes, brinjals, green chillies, a pumpkin, cauliflower), a hanging balance scale, baskets on the ground.
- `stall_b`: fruit: stacked crates and a pyramid of oranges, bananas hanging in bunches from the frame, a watermelon cut open.
- `stall_c`: cloth and bangles: bolts of fabric in stripes, dupattas hanging from a rope across the front, a board of bangles as rings of colour.
- `stall_d`: snacks: a chaat and pakora counter with a big kadhai on a stove (`glow_stove`), stacked steel plates, a glass case, a kettle. (Its second light is `light_stove`, radius 2.)
- Each has a small price slate `sign_<asset>` (0.5 × 0.35) hanging at the front.
- Colliders: the table (the cat can jump on it and walk among the heaps), the poles as thin boxes; nothing for the roof. A few loose things per stall as `dyn_` nodes for the cat to knock off the table (two or three per stall, e.g. `dyn_tomato` ball, `dyn_orange` ball, `dyn_bangle_box`, `dyn_plate`), mass 0.1 to 0.4.
- Acceptance: the nodes named; each under 7,000 triangles; poles go down to z = −0.5; a preview of the four in a row as a market, looked at.

## bazaar_props

`tools/blender/build_bazaar_props.py` → `thela_a.glb`, `thela_b.glb`, `sacks.glb`, `light_string.glb`, `basket.glb`, `mandi_gate.glb`, `arrow_sign.glb`, `barricade.glb`.

- `thela_a`: a four-wheeled wooden hand cart piled with coconuts and a knife stuck in one, 2.0 × 1.1. `thela_b`: the same cart design with roasted corn or peanuts, a small coal stove glowing (`glow_coals`, `light_coals` radius 2) and a hand fan. Colliders: the bed.
- `sacks`: a pile of five jute sacks, one open and spilling onions, 1.6 across, 0.9 tall. Collider: two boxes as steps so the cat can climb.
- `light_string`: two bamboo poles 6 m apart (origin midway) with a sagging string of coloured bulbs between them at 3.4 m (`glow_bulbs` is one joined emissive mesh in several palette colours) and `light_string` (radius 4.5, at the middle, 3 m up). Colliders: the poles. It spans a street.
- `basket`: ONE `dyn_basket` node, a round cane basket of lemons, 0.45 across, mass 1.2.
- `mandi_gate`: a temporary cloth banner gate across a street: two bamboo towers 5.5 m apart wrapped in coloured cloth, a banner between them at 3.2 m with `sign_mandi` (4 × 0.7), marigold strings. Colliders: the towers.
- `arrow_sign`: a knockable wooden direction board like a hand-painted arrow on a short post with a wide foot, 1.0 tall: ONE `dyn_arrow_sign` node (mass 2.5) with `col_` children for the post and the board, and a child `sign_arrow` plane (0.62 × 0.22) on the board, the board cut to an arrow shape pointing to its local +X (Blender). It falls over when the cat runs into it.
- `barricade`: a yellow steel traffic barricade on two feet, 1.5 wide × 1.0 tall: ONE `dyn_barricade` node (mass 6) with `col_` children and a child `sign_barricade` plane (1.1 × 0.3).
- Acceptance: the nodes named; `mandi_gate` and `light_string` under 4,000 triangles, the rest under 3,000; legs and poles to z = −0.5; previews looked at, including the gate and the string spanning a 4 m road drawn as a grey strip.

## traffic (code)

Write `src/life/traffic.js`, the first draft of `src/content/traffic.js`, and `tests/traffic.test.js`. Read: `docs/research/trafficsim.md` (the owner's own project: carry over its persistent fleet and its car-following model), `docs/CONTRACT.md` sections 5 and 8.4, 8.8, `src/world/frame.js`, `src/content/layout.js` (`ROADS`, `PLANET_RADIUS`), `src/world/physics.js` (`addMover`), `src/main.js` (how modules are made and updated), `src/game/lift.js` (a small module in the house style).

- The road: the main street is the equator, a great circle of radius R in the plane normal to `ROADS[0].normal`, 5 m wide. Two lanes, one each way, 1.2 m either side of the centre line, keep left (India). A lane position is an arc length `s` in metres, 0 at longitude 0, growing eastward; the other lane runs the other way. The cross street has no traffic (a market stands on it).
- A persistent fleet, as in TrafficSim: the vehicles in `TRAFFIC.fleet` are created once and never removed; each keeps its identity, colour, driver temperament (a seeded speed factor) and position for the whole session, whether or not anyone is looking. `reset()` puts them back at their starting positions.
- Motion: the Intelligent Driver Model with TrafficSim's shape and limits, scaled to a lane where a cat walks: desired speed 3 to 5 m/s, a = 1.2, b = 2.0, T = 1.2 s, s0 = 1.5 m, hard clamp so two vehicles never overlap, jerk limit so stops look soft. Leader = the nearest vehicle ahead in the same lane (cyclic). Obstacles become virtual stopped leaders: the cat when it is within the lane corridor ahead (or within 1.3 m of the vehicle on any side), and any point in `traffic.blockers` (an array of functions returning a world position; people crossing will register there). A vehicle that has waited more than 2.5 s for the cat honks once (`app.audio?.play('horn')`, event `traffic:honk`) and waits; never drive through the cat.
- Pure core, thin shell: the simulation (lanes, IDM, leaders, obstacles) is plain functions over plain data with no three.js scene and no Rapier, so `tests/traffic.test.js` can prove: a lone car reaches its desired speed and holds it; a faster car behind a slower one settles at a safe gap and never overlaps (run 5 simulated minutes, check every step); a stopped obstacle ahead stops the car before it with no overlap, and it starts again when the obstacle goes; positions wrap round the circumference; `reset()` restores the start. Keep the shell (models, wheels, colliders) separate in the same file or a second one.
- The shell: for each vehicle `app.assets.instantiate(asset)`, `app.render.adopt(root, parts, { paint })`, add to `app.scene`, `app.physics.addMover(root, parts.colliders)`. Each frame place the root on the sphere at its lane position (origin on the ground, front along the direction of travel, up radial), spin the `wheel_*` nodes by distance over wheel radius, tilt the body a degree or two forward when braking, and dim nothing. If the model is missing, use a coloured box 3 × 1.4 × 1.2 with a toon material.
- `src/content/traffic.js`: `export const TRAFFIC = { lanes: [...], fleet: [...] }` with about seven vehicles: two `car_a`, one `car_b`, one `car_c`, two `auto_run`, each with its own `paint` colour for `paint_body`, a lane, a start position and a speed factor. Plain data, commented, easy for the lead to edit.
- Do not edit any other file. The lead wires `app.traffic` into `src/main.js`.
- Acceptance: `npm test` passes with the new tests; `npm run build` builds; the module follows the house style (short comments that say why, no classes, one `createTraffic(app, TRAFFIC)`); a 15-line note in `docs/progress/traffic.md` on how to wire it and what it assumes.

## people (code)

Write `src/life/people.js`, `src/life/person.js` (the puppet), the first draft of `src/content/people.js`, and `tests/people.test.js`. Read: `docs/CONTRACT.md` sections 5, 8.5, 8.8, `src/cat/puppet.js` and `src/cat/cat.js` (the cat is the model for how a puppet of rigid parts is animated at 12 poses a second), `src/world/frame.js`, `src/world/planet.js`, `src/ui/ui.js` (the thought bubble), `src/main.js`, `docs/BRIEF.md` (tone).

- People are part of the night: a chaiwala behind his counter, a man standing with a glass of tea, someone asleep on a bench, an uncle on a walk, a watchman on a chair, two women talking at the market, a child who should be in bed. Each one is an entry in `PEOPLE`: `{ id, at, look, pose, walk, react, lines }`.
  - `at`: `{ placement, x, y, z, heading }` (a point in a placement's own frame: x right, y up, z front, heading in degrees about up, 0 = facing the placement's front) or `{ lat, lon, heading }` on open ground.
  - `look`: `{ paint: { p_skin, p_hair, p_top, p_bottom, p_shoe, p_accent }, wear: ['hair_short', 'moustache', ...], scale }` (scale 0.62 makes a child).
  - `pose`: `stand`, `sit`, `squat`, `sip` (standing, lifting a glass now and then), `cook` (stirring), `sleep` (lying or slumped), `phone`, `talk` (gesturing), `sweep`.
  - `walk`: null, or `{ path: [[lat, lon], ...], speed, loop }`: the person walks the path along great-circle arcs, turns to face where they go, pauses at each point for a few seconds, and goes round for ever. Walkers stop when the cat is in their way and step round nothing.
  - `react`: what they do when the cat comes within about 2 m, and when the cat meows within 5 m (`cat:meow`): `look` (head follows the cat), `greet` (look, lean down a little, say a line), `shoo` (wave an arm, say a line), `startle` (jump back half a step, drop into a surprised pose), `feed` (hold a hand out), `ignore`. A reaction shows a line from `lines` with `app.ui.speech(id, { text, anchor, seconds })` and emits `person:react`. No reaction repeats within 8 seconds.
  - `lines`: short, warm, Delhi Hinglish in Latin script, as people really talk to a street cat at night; a few words each. The tone is fond, never crude.
- The puppet (`person.js`): `createPerson(parts)` → `{ setLook(look), pose(name), look: { yaw, pitch }, update(dt, state) }`, driving the nodes of CONTRACT 8.5 by name. Rest pose is standing. Each pose is a small table of joint angles plus a little stepped motion (breathing, a sip, a stir, a nod), changed 12 times a second like the cat. Walking swings arms and legs from the distance walked. Keep the pose tables as plain data so they can be tested and tuned.
- Each person is `app.assets.instantiate('person')` + `app.render.adopt(root, parts, { paint })`, parts hidden by `wear`, placed on the sphere or inside its placement's frame. One simple collider each (a box about 0.4 × 1.6 × 0.4 through `app.physics.addMover` on a small helper node), so the cat cannot walk through people. If `person.glb` is missing, use a capsule-like stack of two boxes with a toon material so the system can be seen working.
- Each person gets an interaction point of kind `person` (push it onto `app.interactions.points` in the shape that file uses, with a `world` vector you keep updated): poking a person makes them react at once.
- Walkers who cross the street register a blocker with `app.traffic?.blockers` while they are on the carriageway (within 2.5 m of the equator).
- Pure core, thin shell again: path following on the sphere, the reaction rules and cooldowns, and the pose tables are plain functions; `tests/people.test.js` proves a walker goes round its loop and comes back within a few centimetres, pauses at points, stops for the cat, that a reaction fires once and then waits out its cooldown, and that every pose table only names joints that exist in the contract.
- `src/content/people.js`: a first cast of about fourteen people using these places (the lead will move them): at the tapri placement `tapri` (a chaiwala behind the counter cooking, one man standing in front sipping, one sitting on the bench), on open ground near `lat 6, lon 3` (a watchman on a chair by the building, pose `sit`), three walkers on the pavements of the main street (paths at latitude +4.3 and −4.3 round part of the planet), two women talking and a snack seller near the north pole (the market), a child and a grandfather in a park near `lat -48, lon 0`, a man asleep on a bench near `lat 45, lon 180`, a sweeper near `lat -6, lon 60`. Give each a distinct look (clothes colours that read at night, different `wear`).
- Do not edit any other file. The lead wires `app.people` into `src/main.js` and adds `app.ui.speech`.
- Acceptance: `npm test` passes with the new tests; `npm run build` builds; house style; a 15-line note in `docs/progress/people.md` on how to wire it and what it assumes.
