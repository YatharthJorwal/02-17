# landmarks

## Brief

`docs/progress/_wave2.md` section `## landmarks`: `tools/blender/build_landmarks.py` -> `mandir.glb`, `water_tower.glb`, `kiosk_paan.glb`, `kiosk_milk.glb`.

## State

DONE

## Done

- Script written in the `build_fillers.py` shape: `-- mandir water_tower kiosk_paan kiosk_milk line`; no argument builds all four and the line-up. Exits 0.
- All four GLBs, .blends and previews written; previews looked at (iso, front, side, close-ups `mandir_sanctum_front`, `mandir_bell_iso`, `water_tower_base_iso`, `kiosk_paan_counter_front`, `kiosk_milk_window_front`) and `landmarks_lineup_{iso,front}` with `home` for scale.
- `inspect_glb` checked on each: nodes below present, triangle budgets met, everything reaches z = -0.6 or lower.

## Next

- Nothing. The engine side: `bell` swing and `pt_bell` kind `bell` need `src/content/details.js` entries (lead).

## Gotchas

Palette added in the script: role keys `paint_wall` #efe8da (whitewash), `paint_trim` #d0532c (sindoor red), `paint_body` (set per kiosk in `build()`: paan #2f8a7a teal, milk #2f5fb0 blue); extra colours `marigold`, `saffron`, `brass`, `beacon_red`, `milk_white`, `stain` (six).

- **mandir** 5.06 x 5.34 m, 7.14 tall to the flag tip (kalash top about 6.5). 7,842 tris. Walls `paint_wall`, bands/cornices/ledges/altar `paint_trim`, plinth skirt `slate` to z -1.0, floor and steps `cream`. Nodes: `body`, `bell` (origin at the hook under the porch slab, Blender (0, -1.15, 2.84), three (0, 2.84, 1.15); chain + bell + clapper; swing it about its local X in three.js, toward and away from the street), `pt_bell` (kind bell, label "Bell", radius 1.3, at z 1.3 under the bell; a sibling, not a child, so it does not swing), `glow_sanctum` (arched niche on the back wall + diya flame), `light_sanctum` (#ffa64d, radius 3.5, intensity 1.1). Colliders: `col_plinth` (top 0.55), `col_steps` (ramp, 3 visual steps of 0.18), `col_wall_n/w/e`, `col_pier_w/e`, `col_pillar_w/e`, `col_altar` (top 0.92), `col_tulsi`, `col_tower`. The sanctum mouth is 1.2 wide, open to the floor: the cat can walk in up to the altar. No idol, figure or text.
- **water_tower** 4.6 x 4.65 m, 11.1 tall. 4,762 tris. Tank `paint_wall`, bands and sign board `paint_trim`, legs `concrete`, pump room `terracotta` with a `tin` door. Nodes: `body`, `sign_tower` (1.6 x 0.5, front of the tank at z 8.81), `glow_beacon` (beacon_red, top). Colliders: `col_leg_1..4`, `col_pump` only. No light (the brief named none).
- **kiosk_paan** cabin 1.6 x 1.3 (2.11 x 2.16 with the propped shutter, counter and the stool outside), 2.42 tall. 3,586 tris. Body `paint_body`, trim `auto_yellow`. Nodes: `body`, `sign_kiosk_paan` (1.4 x 0.35, on the roof front), `glow_bulb`, `light_bulb` (amber, radius 2.5, flicker 1). Colliders: `col_cabin`, `col_counter` (top 1.0), `col_stool`.
- **kiosk_milk** 2.34 x 2.08 with the crates and milk can, 2.42 tall. 2,374 tris. Blue `paint_body` (lower half, band, roof, frames, sign board), white `milk_white`. Nodes: `body`, `sign_kiosk_milk` (1.8 x 0.4), `glow_tube`, `light_tube` (tube_white, radius 3). Colliders: `col_cabin`, `col_ledge` (top 0.97), `col_crates` (top 0.66), `col_can`.
- `bx()` here drops bevels of 0.015 or less, including the kind default when none is given (prop kind = 0.01): a bevelled small box costs ~100 tris. The kiosks went from 7,900 to 3,600 tris this way.
- `lib.emit(key)` makes the key glow for the whole file: the diya flame uses `coral_neon`, not `marigold`, or every garland would glow.
