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
