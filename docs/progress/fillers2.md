# Models: filler buildings, second set (f, g, h)

State: DONE

## Brief

`docs/progress/_wave2.md` section `fillers2`. `tools/blender/build_fillers2.py` → `public/models/filler_{f,g,h}.glb`. f corner sweet shop with flat above (7 × 6.5), g single-storey clinic with verandah (7.5 × 6, ~3.6 tall), h old haveli (8 × 7, two storeys). Same street as `build_fillers.py`; role keys `paint_wall/band/trim/door` (+ `paint_cloth`). Main street is 7.6 m wide: nothing may reach more than 3.6 m forward of the origin (y >= -3.6).

## Done

- `tools/blender/build_fillers2.py`: `-- f g h` builds some, `line` renders the line-up only, no argument does all. It imports `build_fillers` for its helpers (window, door, plinth, roof, tank, clothesline, board ...) with `lib.run` stubbed during the import.
- All three built, inspected and looked at (f three rounds, g two, h two). Line-up `tools/blender/out/previews/filler2_lineup_{iso,front}.png` (home, filler_b, f, g, h) looked at: same street, clearly different from a–e.
- Previews: `tools/blender/out/previews/filler_{f,g,h}_{iso,front}.png`.

## Next

- Nothing for this task. Possible polish: g's two steps read as one grey block in the iso view; f's roof deck is plain.

## Gotchas

- Role keys per file (set per building from `ROLES` in the script): `paint_wall` wall, `paint_band` dado band at the bottom (and h's painted frieze), `paint_trim` everything build_fillers draws in cream (window frames, sunshades, slab bands, coping) plus h's sandstone doorway, jharokha roof and string course, `paint_door` doors/shutters (h: the studded door and closed window shutters), `paint_cloth` f's awning stripes only (the other stripes are `fur_white`).
- New palette keys: `saree_pink`, `peel` (h's flaking patches), `plus_green` (g's plus, emissive).
- **filler_f**: 8,796 tris; 7.19 × 6.89 (y −3.59..3.3), 9.8 tall incl. stair room and tank (roof 6.95). Nodes: `body`, `sign_shop_f` 4.0 × 0.8 (front, above the awning), `sign_wall_f` 2.4 × 1.6 (east side wall, faces +X), `glow_counter` (tube_white), `light_shop` r 3 amber. Colliders (7): body, upper, shop_floor (top 0.165, the cat can walk into the shop), wall_w, counter (top 0.99, walkable among the trays), stove (top 0.94), column.
- **filler_g**: ~6,650 tris; 7.7 × 6.7 (y −3.6..3.1; steps and pump reach −3.6), 3.6 tall at the parapet (aerial to 5.2). Nodes: `body`, `sign_shop_g` 3.6 × 0.7 (parapet over the verandah), `sign_notice_g` 0.9 × 0.7 (wall left of centre, by the door), `glow_plus` (white box + green plus on front and east faces), `light_verandah` r 3 tube_white. Colliders (8): body, verandah (top 0.415), steps (ramp, ~35°), bench (top 0.9), cooler, pump, pillar (middle one only), pot.
- **filler_h**: 8,638 tris; 8.08 × 7.08 (y −3.54..3.55), 8.0 tall incl. merlons and tank. Nodes: `body`, `sign_house_h` 0.5 × 0.25 (right of the door), `glow_diya` (in the niche left of the door), `light_diya` r 2 amber, flicker 1. Colliders (6): body, chabutra_w and chabutra_e (top 0.5, walkable), jamb_w, jamb_e, step (doorway threshold, top 0.2).
- Triangle budget: a bevelled `bx` box costs ~108 tris, an unbevelled one 12; bf.window's sunshade is always bevelled, so h's side and back windows have none.
