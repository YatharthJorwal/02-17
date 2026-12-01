# Model: home

State: DONE

## Brief

Build the owner's building, "B-2/17": `tools/blender/build_home.py` → `public/models/home.glb`. Follow `docs/progress/_model-brief.md`. Spec: `docs/CONTRACT.md` section 3 (especially "Dollhouse cut-away" and "Zones") and section 4.1, which gives the floor plan and every coordinate.

A two-storey Delhi apartment house, seen two ways: from the street at night as a warm, lived-in building (`docs/refs/keyart-building-closeup.webp` and `keyart-city-dusk.webp` for mood; make it Indian: grilles on windows, a window cooler, an AC unit, a black rooftop water tank, a dish, a clothesline, cable stubs, distempered pastel walls, a raised plinth), and from inside as a dollhouse with its front and right walls dissolved away.

Get the structure right before the decoration:

1. **Slabs and walls as separate, tagged pieces.** Every wall piece carries `floor` and, where the contract says, `hide_in` or `cut`. A wall that gets hidden leaves a 0.12 m stub that is never hidden. Door frames and leaves are separate and never hidden. Never join pieces with different tags.
2. **Openings are real gaps** in both the visible walls and the colliders: the front door (x 2.0..3.1), the room door (x 0.6..1.5), the lift gate opening, the window hole in the room's north wall (x 0.2..1.6, z 4.0..5.2).
3. **Colliders:** `col_` boxes for each floor slab (with the lift shaft left open in the first-floor slab), every wall segment (split around door gaps), the closed doors, the parapet, and a ramp box under the front steps. A cat is a ball of radius 0.16: leave no gap it could fall through and no lip above 0.15 m that it must cross.
4. **The lift** exactly as the contract describes: `lift_cabin` modelled at the top stop with its own `col_` children, two see-through collapsible gates with a `col_` child each.
5. **Zones:** `zone_gravity` (kind gravity), and `zone_hall0`, `zone_hall1`, `zone_room`, `zone_lift` (kind room, with `room` ids `hall0`, `hall1`, `room`, `lift`).
6. **Then the life:** tube lights in both halls, letter boxes and an electric meter board in the lobby, nameplates, a doormat, the stoop with a lemon-and-chilli charm and a tulsi pot, lit and dark windows on every face, the roof clutter.

The contents of the owner's room are another task (`room`); leave the room empty, with a finished floor and walls.

## Acceptance

`inspect_glb` shows:

- `zone_gravity`, `zone_hall0`, `zone_hall1`, `zone_room`, `zone_lift`, with `kind` and `room`
- `lift_cabin` (with `col_` children), `lift_gate_0`, `lift_gate_1` (each with a `col_` child), `pt_lift_0`, `pt_lift_1` (kind lift)
- `pt_locked_1`, `pt_locked_2`, `pt_locked_3` (kind thought)
- `sign_house`, `sign_lift_0`, `sign_lift_1`, `sign_name_home`, `sign_name_1`, `sign_name_2`, `sign_name_3`
- `spawn_street`, `cam_title`
- `light_` markers: both halls, the stoop, the lift
- Wall pieces carrying `floor` and `hide_in` per the contract; the roof assembly at `floor: 2`; ceilings tagged `cut: "ceil"`
- A foundation skirt down to z = −1.0
- Bounding box about 9 × 8 in plan (plus the stoop), about 7 to 8 tall with roof clutter. Under 60,000 triangles. Under 90 nodes, not counting `col_`.

Previews: the street view (front iso), back iso, top, and two "dollhouse" previews made by hiding what the cut-away rules would hide for `room` and for `hall0` (hide, render, unhide before export), to prove a camera at the front-right can see the floors.

## Done

- `tools/blender/build_home.py` builds and exits 0 (about 12 s). `public/models/home.glb`: 42,938 triangles, 910 KB, 48 non-`col_` nodes (107 with colliders). Inspect dump: `tools/blender/out/home_inspect.txt`.
- Structure: walls per segment with 0.12 stubs + one `col_` per segment, openings real in mesh and colliders (front door, room door, gate openings, north window hole), floor-1 slab with the lift hole, ceilings `cut: "ceil"`, roof `floor: 2` / `cut: "roof"`, foundation skirt to z -1.0, ramp collider under the stoop (rise 0.45 over 1.2).
- Acceptance ticked against inspect: all 5 zones with kind/room; `lift_cabin` with 5 `col_lift_*` children; both gates with `col_` children; `pt_lift_0/1`, `pt_locked_1..3`; all 7 signs; `spawn_street`, `cam_title`; `light_hall0`, `light_hall1` (flicker), `light_stoop`, `light_lift`.
- Life: tube lights, meter board, letter boxes, nameplates, two doormats, lemon-and-chilli charm, tulsi chaura, lit/dark grilled windows with chhajjas on all four faces, cooler, AC unit, water tank, dish, clothesline, potted plants, mumty, cable stubs, downpipe.
- Previews (3 look rounds): home_iso, home_back_iso, home_top, home_front, home_stoop_iso, home_doll_room_iso, home_doll_hall0_iso.
- No extra palette colours added.

## Next

- Nothing for this task. Engine side: see Gotchas on the lift cabin's missing `floor`.

## Gotchas

- `lift_cabin` and its children carry **no `floor`**: the cabin moves between floors, so the engine should treat it as on the cat's floor. Its ceiling has `cut: "ceil"` only. The cabin's south wall is barred above 0.5 m so the cat stays visible even if nothing hides it.
- Floor-0 east wall: only the hall part (y -3.8..-2.2) has `hide_in: "hall0,lift"`; the part beside the two closed flats is never hidden, so the closed flats stay closed boxes. The flats (floor 0) and the neighbour's flat (floor 1) get a lid at ceiling height tagged without `cut`, so they stay closed when the slab above is hidden.
- Slab split: floor-1 slab visual z 2.96..3.10 is `floor: 1`; ceilings are 0.06 plates (2.90..2.96, 5.90..5.96). Walls run slab-top to 2.96 / 5.96. Slab colliders span 2.90..3.10 and 5.90..6.10.
- Signs and the stoop bulb on hidden walls carry the same `floor`/`hide_in` as the wall (`sign_house`, `glow_stoop`, `sign_name_home` with `hide_in: "room"`).
- Front door leaves are propped open into the hall and have thin `col_front_leaf*` boxes; passage between them 0.84 m. The room door leaf has `col_room_door_leaf` inside the room, none in the gap.
- `spawn_street`: Blender local +Y (three -Z) faces the stoop. Back-iso preview uses a runtime-only `lib.VIEWS["back_iso"]`; lib.py is untouched.
