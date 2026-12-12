# Decisions

Newest at the bottom. **Owner** = Yatharth decided. **Claude** = Claude's call, open to change; nobody has approved it.

## 2026-11-30

| # | Decision | By | Why |
|---|---|---|---|
| 1 | The concept is "Night Shift", a small city at night, picked from five pitches. | Owner | |
| 2 | Renamed **02:17**. | Owner | |
| 3 | No hero text, no scroll-driven anything. It is an interactive sandbox; Bruno Simon's site is the closest inspiration. | Owner | |

## 2026-12-01

| # | Decision | By | Why |
|---|---|---|---|
| 4 | The player is a cat. | Owner | "the best" |
| 5 | The world is a real sphere, like Messenger, not a flat map bent by a shader. | Owner | Most distinctive; allows the zoom-in-from-space intro. |
| 6 | Indian setting. About a third of buildings are enterable. | Owner | |
| 7 | Cel shading plus ink outlines, mixed with the soft clay forms. | Owner | "mixing is good if it looks fine" |
| 8 | Always night. No dawn ending, no passing time. | Owner | Overrides Claude's "dawn when you've found everything" idea. |
| 9 | Only four projects appear: Pagani (parked car), DKCC (explorable property), Detent (keyboard in his room), Auren (glasses on the chai stall bench). | Owner | It is about him, not his web-building business. |
| 10 | No phone number anywhere, so no WhatsApp link either. | Owner | |
| 11 | Buildings are two floors at most. | Owner | Tall buildings splay out awkwardly on a small sphere. |
| 12 | The cat starts in his room, on the bed beside him. Room → hallway → lift → front door → city. | Owner | |
| 13 | Back button returns to the start screen; Begin resumes where the cat was; hard refresh resets; a Start over button exists. | Owner | |
| 14 | Desktop first; phones later. | Owner | |
| 15 | The repo has no open licence. | Owner | |
| 16 | Build a small test version first, before the full design and plan. | Owner | To judge the look before modelling a whole town. |
| 17 | Where ChatGPT's paragraph disagreed with the owner's brief (scroll controls time, oversized serif type, a vertical timeline, the name "Small Hours"), the owner's brief wins. | Claude | He wrote the brief; the paragraph was pasted. |
| 18 | The mohalla is in Delhi. | Claude | His site says he works from Delhi. |
| 19 | Planet radius is 40 m. | Claude | A full lap takes about a minute at a cat's run; an 8 m building base stays within 0.2 m of the curve. |
| 20 | Models are built by Blender Python scripts run in the background, not through the Blender MCP. | Claude | The MCP add-on accepted a connection but never answered, and the session has no Blender tools. Scripts also make every model reproducible. |
| 21 | Rendering uses three.js `WebGLRenderer` (WebGL2), not WebGPU. | Claude | Runs everywhere today; the look does not need WebGPU. |
| 22 | Physics is Rapier with world gravity off and gravity applied per body toward "down" at its position. | Claude | The only simple way to get a real sphere with flat-floored interiors. |
| 23 | Inside a building, "down" is the building's own down and the camera becomes a fixed dollhouse view with the near walls cut away. | Claude | Flat floors must feel flat; a follow camera cannot see into rooms. |
| 24 | The cat is a puppet of rigid clay parts animated in code at 12 frames a second. | Claude | Gives the stop-motion clay feel and avoids a skinned rig for the test version. |
| 25 | Fonts: Kalam for handwriting (bubbles, labels), DM Mono for the clock, Yatra One for painted shop signs. | Claude | Kalam and Yatra One cover both Latin and Devanagari, which Gaegu (proposed earlier) does not. |
| 26 | The title is our own treatment of the time, not blocks in Messenger's style. | Claude | It must not read as a copy. |
| 27 | In the test version the Pagani is a car under a dust cover, and the DKCC property is left out. | Claude | Both need careful modelling; the cover is true to Delhi streets and keeps the slice small. |
| 28 | Sound in the test version is synthesised in the browser, with no audio files. | Claude | No licensed sound library is on hand; real recordings are a later decision. |
| 29 | The loading screen is a clock that counts from 00:00 up to 02:17 as assets load. | Claude | Minimal, unique to this site, and it is the name. |
| 30 | Budget mode: keep the todo and status updated so work can resume after a usage limit. | Owner | "kinda short on dough" |
| 31 | Every task keeps its brief and progress in `docs/progress/<task>.md`, so any session can continue it. | Claude | Workflow resume is tied to one session and keeps nothing from an agent that was cut off mid-task. |
| 32 | The browser walkthrough of the two reference sites is dropped. | Claude | It was the costliest study and the owner called it optional; his screenshots and the code studies cover it. |
| 33 | Research agents run on cheaper models (Opus for the two proofs, Sonnet for the two reading tasks). | Claude | Budget. |
| 34 | The Blender MCP is now connected. Scripts stay the source of every model; the MCP is for looking at results in the owner's open Blender. | Claude | Scripts are reproducible and several can run at once; this replaces the reason given in decision 20. |
| 35 | The time is shown as four enamel number plates, like Delhi house numbers. They count up while loading, sit over the planet on the title, then move to the top-left corner and are the back button. | Claude | One object carries the name through loading, title and play; it is ours and belongs to a mohalla. |
| 36 | Ink outlines are a full-screen pass over a second render output (normal, surface id, distance), not inverted-hull meshes. | Claude | One pass for every model, lines where surfaces meet as well as at silhouettes, and they can wobble like a pen. |
| 37 | A knockable prop may carry `col_` children as its shape (a chair: seat and back). | Claude | One box around a chair is wrong for a cat that jumps on the seat. |
| 38 | The lift cabin is a fixed physics body that is teleported, not a kinematic one. | Claude | Rapier's character controller cannot take a step on a kinematic floor. |
| 39 | Outdoors the camera starts behind the cat when it leaves a building, and keys that are held keep their direction while the camera swings round. | Claude | Otherwise the cat walks out towards the camera and the player cannot see the street. |
| 40 | A lane of three houses and a lamp stands behind his building. | Claude | His window looked out on bare ground. |
| 41 | The thought bubble sits at the bottom of the screen when the cat is out of view. | Claude | The line said while looking out of the window was never seen. |
| 42 | `vite.config.js` sets an empty PostCSS config. | Claude | Vite was picking up a stray `postcss.config.mjs` from the user's home folder and failing. |
| 43 | Second pass, asked for after playing the test version: walls and roof fade instead of popping; new lines for the window and the monitor (the "rectangle" line goes); a bedside clock the cat reads before saying 02:17; a food bowl that empties and a bag that never does; a smaller planet with no repeated shop or house; parked autos, bikes and moving cars with their own driving (after his TrafficSim project); two parks; people, some of whom react to the cat; a weekly mandi over a long piece of street; a meow button, a show-controls button and arrow boards that can be knocked over; a working street lamp; a hunt for bugs and dead code. | Owner | His notes on the test version. |
| 44 | The fan in his room can be switched off and on. | Owner | Asked for as a small feature. |
| 45 | The planet's radius is 34 m (was 40). | Claude | "A tad smaller": one lap of the street is 214 m, and 34 row buildings fill it with no gaps. |
| 46 | Every building is the same eight models, each placement with its own wall colour, shop name or house number (`paint` and `signs` on the layout entry). Three new building models were added (f, g, h). | Claude | The owner asked for reuse without repeats. |
| 47 | The main street is 7.6 m wide: a lane each way at 1.4 m from the middle, parking at 3.4 m, kerb at 3.8 m, lamps at 4.2 m, people at 4.9 m, doors from 5.4 m. | Claude | Cars, parked two-wheelers, walkers and doorsteps kept running into each other on the old 6 m street. |
| 48 | Cars drive only on the main street, as one ring with a lane each way; the cat is a stopped car in front of them, and they honk after 2.5 s. The driving is the IDM car-following model from the owner's TrafficSim, with its persistent fleet. | Claude | One closed ring needs no junction logic, and the cross street belongs to the market. |
| 49 | A park or a market is many small models placed one by one, with the grass, sand and paving drawn by the ground shader (`PATCHES`). | Claude | On a 34 m ball nothing wider than 9 m can lie flat. |
| 50 | The mandi stands on the cross street over the north pole, closed to cars by barricades. | Claude | It is the one long street with no traffic on it. |
| 51 | All people are one puppet model with different clothes, skin, hair and props. | Claude | Fourteen people for the cost of one model. |
| 52 | A model's colours are merged into one mesh per node when it loads, and what is behind the planet is not drawn. | Claude | The fuller planet took about 2,250 draw calls a frame on the title screen; it now takes about 770, and 60 to 220 on the street. |
| 53 | A knockable prop sleeps until something touches it, and counts as resting when it has stayed in one place for half a second. | Claude | Oranges rolled off their sloping crate and cycles fell off their stands before anyone arrived; props on the ball shiver by millimetres and never passed the old speed test. |
| 54 | The back lane moved further from his building, and the water tower stands behind it. | Claude | A house there filled his window. |
| 55 | `details.js` may set a point's `radius` as well as its `kind`. | Claude | The bedside clock sits high and close to the window point; it needed a longer reach. |
| 56 | The multi-agent Workflow tool was refused by the permission system in this pass; twelve single background agents built the models, traffic and people instead. | Claude | Recorded so the owner can add a permission rule if he wants workflows. |
| 57 | Third pass, asked for after playing the second: a smaller, tighter planet; galis between the houses with uneven paving, parked cycles, hanging clothes and sleeping dogs to interact with; empty plots with building materials and one building under construction with a vertical lift and one or two workers; more people, none repeated, all persistent; cars fully climbable; the desk chair only slides; thinner glasses and charging cord by the bed; people do not react through walls; the arrow board out of the street lamp; the old man's legs; no flickering floors (chai shop); baskets spill their fruit, the pot and the dustbin are heavy, the bike and the scooter cannot be dragged; the camera never goes inside a wall or an object; the sweeper gets her broom; milk spills when a cycle falls; mandi slates match their stalls, more people there, some stalls covered like the Pagani; bushes are animated and rustle; benches (and the PC case) can be sat on; the sweet shop's sweets go inside the glass, a mangled Paytm sign and a scribbled menu on top, a man who keeps the cat out of the shop and the kadhai; a big, unique, explorable DKCC villa with an interactive sign linking to dkcc-pvt-ltd.netlify.app, rebuilt in our style from `Downloads/DKCC/site2`; Begin spins the globe to the cat and zooms in; more and louder meows; a hunt for hidden bugs and floating things (the slippers outside the mandir). | Owner | His notes on the second pass. |
| 58 | The planet's radius is 28 m (was 34). | Claude | "Reduce from 34 and tighten": a lap of the street is 176 m; the row band, two parks, the mandi, the villa and the site fill the ball with lanes between them. |
| 59 | Town plan: galis between row buildings lead to a back lane 15 m from the street on each side; north cap = mandi, the site and the back-lane houses behind his building, the children's park on the far side; south cap = the garden opposite his building, the DKCC villa compound on the far side. | Claude | Every new thing gets a place the cat reaches by a lane. |
| 60 | The villa is one house of at most 12 x 9 m on a stone plinth, with its pool, pergola, wall and gate as separate small models. | Claude | Nothing wide lies flat on a 28 m ball (decision 49). |
| 61 | The scooter and the bike become fixed; the cycle stays knockable. The dustbin weighs 45 kg and the cat's push is capped, so 25 kg or more does not move. | Claude | "Heavy, not draggable"; the cycle has to fall for its milk to spill. |
| 62 | The camera tests against what is drawn (the meshes near the cat), not only against colliders. | Claude | Tarpaulins, awnings and roofs have no colliders, and that is where it went inside things. |
| 63 | A cat standing on a moving car is carried by it. | Claude | "Fully climbable" is worth little if the car drives out from under the cat. |
| 64 | The construction site's board names DKCC as the contractor. | Claude, kept by the owner | DKCC is a construction company; it ties two of his things together. |
| 65 | This pass runs with multi-agent workflows and without budget mode. | Owner | He switched on ultracode for it. |
| 66 | The penguin bin in the park is heavy too (45 kg), like the dustbin. | Owner | Asked when told it would stay knockable. |

## 2026-12-02

| # | Decision | By | Why |
|---|---|---|---|
| 67 | Agents for the rest of the third pass run on Opus and Sonnet, not on the lead's model. | Owner | The first run used up the 5-hour limit. |
| 68 | The back lanes are two ring roads painted by the ground shader (`lane_n`, `lane_s`: 17.2 m from the street, 2.8 m wide). A clothesline in a gali narrower than its poles hangs slanted. | Claude | Nothing wide lies flat on a 28 m ball; a ring at one latitude is the one long thing that does. |
| 69 | The site's hoist waits at the ground and the lift in his building waits upstairs. A lift point that hangs outside every room is used from inside its own building. | Claude | The cat reaches the site on foot and wakes upstairs at home; the hoist's cage hangs off the slab edge, in no room. |
| 70 | Nothing stands within 0.23 m of any walker's path (`tests/layout.test.js` holds it). The pavement's cycles are parked along the kerb at 3.85 m and the tapri's chairs stand back from the walking line. | Claude | A walker is a box that nothing stops: the jogger and the delivery boy knocked the cycles over and spilled their milk before the cat ever got there. |
| 71 | The desk chair has a collider for its star base. The PC case's perch reaches the floor in front of the desk (radius 1.6 m). | Claude | The cat walked under the seat and never pushed the chair; the perch could only be found from the desk top. |
| 72 | The basket has a rim the cat cannot step over and a heavy bottom, so it tips and its lemons roll out; the crate of oranges is knocked the same way. | Claude | "When a basket is knocked, fruits fall down": the cat used to step onto it instead. |
| 73 | The villa's stair ends on a 1.2 m landing with a rail on its open side; its first-floor rails and the site's 0.4 m kerbs stop a walking or running cat. A jump still clears them. | Claude | The cat walked off the stair and off every slab edge. A cat that jumps a rail on purpose may fall. |
| 74 | Traffic keeps left: eastbound in the north lane, westbound in the south; the parked autos, scooters, bikes and the covered car were turned to match. | Claude | A reviewer found it driving on the right, in Delhi. |
| 75 | Pressing the hoist's point from the slab puts the cat inside the cage (within 0.4 m of its middle) before the gate shuts. A cat more than 1.2 m above a walker does not block it. | Claude | The label shows from the slab, so the cat rode up outside the cage; a cat on an awning stopped the pavement below. |

## 2026-12-12

| # | Decision | By | Why |
|---|---|---|---|
| 76 | Keep three milk cycles, add Fish Stop in the east row and let E take a fish and then eat it. | Codex | The owner asked for fewer cycles, drinkable spills and a fish theft interaction. |
| 77 | Fill the main and back rows with 18 more houses, including 16 accessible sitting rooms. | Codex | Narrow the ten galis while keeping the two ring roads and market approaches intact. |
| 78 | Keep cat thoughts in English. Use short Roman Hindi and Hinglish replies with callbacks in speech bubbles. | Codex | Make repeat visits sound different while keeping the existing dialogue format and sound design. |
| 79 | Preserve movement across room transitions and keep water shallow. | Codex | The camera can turn without reversing a held key. The pool stays compatible with the existing walker. |
| 80 | Keep galis between buildings only, and use the interior view in the construction lift. | Owner | Keep the park and villa approaches clear and avoid switching cameras in the cage. |
| 81 | Give the pool a shallow tiled basin, animated surface and wading. | Codex | Preserve walking and jumping controls while letting paws break the water surface. |
