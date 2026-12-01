# Models: filler buildings

State: DONE

## Brief

Build five building shells that line the streets so the planet is not bare: `tools/blender/build_fillers.py` (one script, a function per building; `-- a` builds one, no argument builds all five) → `public/models/filler_a.glb` … `filler_e.glb`. Follow `docs/progress/_model-brief.md`. Spec: `docs/CONTRACT.md` section 4.6.

Look at `tools/blender/build_home.py` and `tools/blender/out/previews/home_iso.png` first: the fillers stand beside that building and must belong to the same street (same wall thicknesses, window style, parapets, plinths, roof clutter). They are shells: no interior, no rooms, no zones, doors and shutters closed. Each is placed several times, so they should not be too recognisable; keep the loud details small.

All: front faces −Y, origin at the centre of the footprint, a foundation skirt down to z = −1.0 (the ground curves away under them), a plinth, lit (`amber_window`) and dark windows with grilles, a roof with a parapet and a few of: black water tank, dish, clothesline, pigeon coop, solar heater. Each wall colour from the pastel palette keys (`wall_pink`, `wall_mint`, `wall_ochre`, `wall_sky`, `cream`, `lavender`), a different one per building, with a darker painted band at the bottom as Delhi houses have.

- **`filler_a`**: a two-storey house, 7 wide × 7 deep, about 7 tall. A front gate in a low boundary wall, a first-floor balcony with a railing and potted plants, an outside staircase stub. `sign_house_1` (number plate, about 0.5 × 0.25) by the gate.
- **`filler_b`**: a shop with a flat above, 6 × 6.5. Ground floor: one wide rolling shutter (down, with a padlock), a step, a painted board above it `sign_shop_1` (about 3.5 × 0.7). First floor: two windows and an AC unit. One `light_` bulb above the shutter (radius 3).
- **`filler_c`**: a single-storey row of two shops, 8 × 5, about 3.6 tall. Two shutters, two boards `sign_shop_2` and `sign_shop_3`, a tin awning along the front, stacked crates on the roof.
- **`filler_d`**: a narrow three-window-wide two-storey house, 5 × 7, with a cantilevered first floor (it sticks out 0.5 over the street), a grilled verandah, `sign_house_2`.
- **`filler_e`**: a single-storey old house with a courtyard wall, 7.5 × 7, about 3.8 tall: a big double door in a decorated frame, a low verandah with two pillars, a parked bicycle against the wall, `sign_house_3`. One `light_` bulb by the door (radius 3).

Sign ids must be exactly those (they are painted from `src/content/signs.js`). A sign is `lib.sign(...)` facing −Y, set 2 mm in front of the wall.

Colliders: a cat cannot get onto these roofs, so keep them few and simple. One `col_` box for the body, one per thing that sticks out below 1.5 m (steps, boundary wall, verandah floor, bicycle). At most eight per building.

Join hard: each building should come out as a handful of nodes (the joined body, the signs, the light marks, the colliders). Under 9,000 triangles each.

## Acceptance

Five `.glb` files. For each, `inspect_glb` shows: the sign nodes named above, the `light_` marks where asked, at most eight `col_` boxes, footprint as given within 0.3 m, skirt to z = −1.0, under 9,000 triangles, under 12 nodes not counting `col_`. A front iso preview of each that you have looked at, and one preview with all five in a row next to each other to judge them as a street.

## Done

- `tools/blender/build_fillers.py` builds all five (`-- a b ...` for some, `line` for the line-up only; no args = all + line-up). Each: one joined `body` node, its signs, its `light_bulb`, `col_` boxes.
- All five built, inspected and looked at twice: a 8186 tris / 6 cols (incl. ramp `col_stair`), b 5820 / 2, c 5132 / 2, d 5810 / 3, e 8032 / 8. Footprints within 0.16 m, skirt to −1.0, at most 4 non-`col_` nodes each. Acceptance passes.
- Line-up preview `tools/blender/out/previews/filler_lineup_{iso,front}.png` (home at the left end for scale), loaded from the saved `.blend` files.

## Next

- Nothing for this task. Round 2 looked at for every building and the line-up. Possible later polish: d's black verandah grille reads heavy; the lit window behind it barely shows.

## Gotchas

- A bevelled `lib.box` costs ~108 tris, a plain one 12. `bx()` here drops bevels ≤ 0.015 to 0; window sills are unbevelled too. That is what keeps a and e under 9,000.
- Chhajja depth 0.28 on fronts, 0.12–0.22 elsewhere, and the dish sits on a coping, so nothing overhangs the footprint by more than ~0.15.
- Signs: a `sign_house_1` (gate pillar), b `sign_shop_1`, c `sign_shop_2`/`sign_shop_3`, d `sign_house_2` (verandah pillar, 0.37 × 0.25), e `sign_house_3` (courtyard wall). Lights: `light_bulb` in b and e only (radius 3).
- Front heights differ: a's front is its yard wall (house face at y −2.0), d's ground floor is set back behind a verandah, e's courtyard wall is the front-right. Origins are footprint centres, so a row placed at equal depth will not line up on one face; that is fine for a mohalla.
- e has a courtyard (floor at 0.12, walls 2.0 high) with a floor collider, so a cat that jumps in can walk there.
