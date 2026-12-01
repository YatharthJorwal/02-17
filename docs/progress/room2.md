# Model: room2 (room rebuilt with CONTRACT 8.6)

State: DONE

## Brief

Edit `tools/blender/build_room.py` (read `docs/progress/room.md` first) and rebuild `room.glb` with CONTRACT 8.6: the bedside clock, the static bowl with `bowl_food`, the bag of cat food, `pt_clock`, `pt_bowl`. Everything else in the room stays exactly where it is, with the same node names.

- The clock sits on the bedside table (x 1.2..1.65, y 3.25..3.7) where it can be seen from the dollhouse camera at the front-right (+x, −y, above) and from the bed: turn its face toward −y, angled a little to +x. Move the phone or the glasses a few centimetres if they are in the way. Dark body, two round bells or a snooze bar on top, short legs.
- Bowl and bag: by the wall to the right of the room door, where `dyn_bowl` is now (look it up in the script). The bag stands against the south partition; the bowl 0.35 m to its side. Kibble: `bowl_food` is a low dome of small brown lumps (a new palette colour is fine), also a few spilled pieces on the floor as part of the static room.
- Acceptance: `inspect_glb` shows `bedclock`, `sign_bedclock`, `pt_clock`, `bowl`, `bowl_food` as a child node of `bowl`, `col_bowl`, `bag_food` with its origin on the floor at the bottom edge nearest the bowl, `sign_bag`, `col_bag`, `pt_bowl` (kind `bowl`); no `dyn_bowl`; every node the old `room.glb` had is still there (compare the two inspect outputs before and after); under 31,000 triangles. Close-up previews of the bedside table and of the bowl corner, looked at.

## Done

- `tools/blender/build_room.py` rebuilt, exit 0. `public/models/room.glb`: 680 KB, 30,668 tris, 50 nodes, 31 materials.
- Inspect before/after: `tools/blender/out/room_before.txt`, `room_after.txt`. Only change in node names: `dyn_bowl` gone; added `bedclock`, `sign_bedclock`, `pt_clock`, `bowl` > `bowl_food`, `col_bowl`, `bag_food` > `sign_bag`, `col_bag`, `pt_bowl`. All acceptance items pass.
- Previews looked at (4 rounds): `tools/blender/out/previews/room_bedside_iso.png`, `room_bedside_front.png`, `room_bowl_iso.png`, `room_bowlback_back.png` (stand-in walls hidden, shows the printed front), `room_bowlback_top.png`.
- New palette keys: `kibble` #7a4a26, `kraft` #c99a5b. Clock face uses `coral_neon` (emissive, default strength 4).

## Next

Nothing for this task.

## Gotchas

- Glasses moved 6 cm toward the front (gy 3.37 -> 3.31); phone moved (+0.04 x, -0.03 y). Nothing else moved.
- `bedclock` (728 tris): Blender centre (1.34, 3.48) on the table top z 3.65, turned +20 deg about Z (face toward -y, a little +x). Origin at the room origin (joined node). Body `plastic_black`, bezel `slate`, bells `cloth_red`. `sign_bedclock` 0.18 x 0.08, a root child (not under bedclock). `pt_clock` at Blender (1.34, 3.48, 3.97): thought, "Clock", 0.9.
- `bowl` (288 tris, steel, 0.284 across, 0.094 high, hollow lathe): origin on the floor at Blender (1.8, -1.8, 3.10). `bowl_food` (752 tris) child, origin at the inner bottom centre, local (0, 0.02, 0) in three. `col_bowl` 0.28 x 0.28 x 0.06. `pt_bowl` Blender (1.8, -1.8, 3.44): bowl, "Bowl", 0.8.
- `bag_food` (716 tris): 0.34 x 0.18 x 0.52, centre Blender (2.32, -1.888); origin at Blender (2.15, -1.888, 3.10), the middle of its west bottom edge (nearest the bowl). Printed front (fish, paw, `sign_bag` 0.2 x 0.14) faces +y into the room, so the dollhouse camera sees its plain back. `sign_bag` is a child of `bag_food` so it tips with it. `col_bag` is a root-level box at the bag's full size. To tip toward the bowl: rotate the bag node about its local three.js +Z, positive angle (top goes to -X).
- Spilled kibble (5 lumps) is in `room_static`.
- `lathe()` in the script calls `lib._mesh` (private); lib has no lathe helper.
