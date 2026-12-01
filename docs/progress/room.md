# Model: room

State: DONE

## Brief

Build everything that is in the owner's room: `tools/blender/build_room.py` → `public/models/room.glb`. Follow `docs/progress/_model-brief.md`. Spec: `docs/CONTRACT.md` section 4.2 (and 4.1 for the walls around it, which another task builds).

This is the first place a visitor sees up close, from a dollhouse camera at the front-right (+x, −y in Blender) looking down at about 40 degrees. Coordinates are the building's: the room's floor is at z = 3.10, interior x −0.5..4.3, y −2.0..3.8. The walls, floor and window hole belong to `home`; build only the contents. For your own previews you may add a stand-in floor and the north and west walls, but keep them out of the export (`export_glb(objects=...)`, or delete them before `finish`).

References: `docs/refs/me-desk.webp` (his real desk; keep what the contract lists, drop the clutter) and `docs/refs/me-portrait.webp` (for the sleeping figure: take only black hair with a messy fringe, skin tone, rectangular dark-framed glasses, black top; a stylised clay figure, not a likeness).

What matters most:

- **The bed scene.** The human asleep on his side under a blanket, on the wall side of the bed, with room beside him for the cat. It should read instantly as "someone asleep" from above: a head on a pillow, hair, a shoulder in a black t-shirt, a blanket mound. `breath` is the mound the engine will scale gently, so give it its origin at its base.
- **The desk.** Monitor, light bar, PC tower with a glowing glass side, keyboard on a black desk mat, mouse, headphones on a wooden stand, steel bottle, puzzle cube, small clock, toy snake. The monitor faces the room (−y). `sign_monitor` and `sign_clock` are planes with 0..1 UVs, facing −y, set 2 mm in front of their surface.
- **Things to knock over.** Every `dyn_` prop sits where a cat could push it off an edge.
- **Colliders** (`col_` boxes) for the bed, bedside table, desk, wardrobe, chair seat and chair back, PC tower and monitor, so the cat can jump on them and cannot walk through them. Keep them simple: one or two boxes each.

Root: `room_root` with `floor: 1`. Everything is its child.

## Acceptance

`inspect_glb` shows, all under `room_root`:

- `human` with child `breath`; `spawn_cat_bed`; `keyboard`; `glow_pc`
- `sign_monitor`, `sign_clock`, `sign_poster_a`, `sign_poster_b`
- `pt_about` (kind card), `pt_detent` (kind card), `pt_window` (kind look), `pt_pc` (kind thought), `pt_locked_bath` (kind thought); each with `label` and `radius`
- `zone_keyboard` (a thin box just above the keys)
- `cam_intro_bed`, `cam_intro_room`, `cam_window`
- `light_monitor`, `light_pc`, `light_nightlamp`
- `dyn_mouse`, `dyn_bottle`, `dyn_cube`, `dyn_snake`, `dyn_chair`, `dyn_bowl`, each with `mass`
- `col_` boxes for the furniture listed above
- Everything inside x −0.5..4.3, y −2.0..3.8, z 3.10..5.9. Under 60,000 triangles. Under 80 nodes.

Previews: iso from the front-right, top, a close-up of the bed, a close-up of the desk.

## Done

- `tools/blender/build_room.py` builds headless, exit 0, in about 5 s. Output `public/models/room.glb` (619 KB, 28,356 tris, 41 nodes, 28 materials).
- Previews (5 look-and-improve rounds): `tools/blender/out/previews/room_iso.png`, `room_top.png`, `room_bed_iso.png`, `room_head_iso.png`, `room_desk_iso.png`. Stand-in floor and N/W walls appear in previews only (`stage` empty, not exported).
- Acceptance checked with `inspect_glb`: every node and extra in the list is present under `room_root` (`floor: 1`); all geometry inside x -0.5..4.04, y -1.8..3.8, z 3.10..5.39.
- Extra palette key: `blanket` #a84b4f (the quilt and the mound over him).
- Contents: bed + quilt + pillows, him asleep (`human` > `breath`, `human_head`, `human_legs`), bedside table with folded glasses, phone, night lamp (`glow_nightlamp`), window sill, rod and ochre curtains, desk with mat, Detent keyboard (red Esc, yellow Enter, steel knob), monitor + light bar, PC (`glow_pc` on its +x side, blue fans on the front), headphone stand, tripod camera aimed at the bed, steel almirah with suitcase, bathroom door with tower bolt, two posters above the bed, rug, cushion, books, backpack, pedestal fan aimed at the bed, slippers.

## Next

Nothing for this task. For the engine builder: see Gotchas.

## Gotchas

- `cam_window` sits at y 4.1, just outside the glass as CONTRACT 4.2 says; that is outside the room bounds in the acceptance list (it is an empty, no geometry).
- `col_chair_seat` and `col_chair_back` are **children of `dyn_chair`** (acceptance asks for them; CONTRACT 3 says a dyn_ has no col_ child). The engine should either build a compound body from them or skip col_ under dyn_ and use the chair's bounds.
- `pt_detent` uses kind `card` (acceptance and details.js); CONTRACT 4.2 still says `link`.
- `cam_intro_room` is inside the room's top front-right corner (to stay in bounds) with extra `fov: 55`; a wider pull-back may need a camera outside the room.
- Tripod camera meshes must not be named `cam_*` (lib treats them as tagged marks and they escape the static join).
- The head is modelled upright under a temporary pivot empty, then joined and the pivot deleted; same trick for the fan head.
- No collider for the human mound: the cat walks through his blanket.
