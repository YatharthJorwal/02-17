# bazaar_stalls

## Brief
`_wave2.md` section `## bazaar_stalls`, plus the lead's additions: origin on the ground at the middle of the footprint, open front −Y, nothing more than 1.2 m forward of the origin (y >= −1.2), slate `sign_stall_<x>` on each, everything static ONE mesh node, under 5,000 triangles each. Files: `tools/blender/build_bazaar_stalls.py` → `public/models/stall_{a,b,c,d}.glb`.

## State
DONE

## Done
- Script builds all four plus a market line-up (`-- stall_a ...`, `-- line`, or no argument for everything). It asserts per stall: under 5,000 tris, min y >= −1.2, exactly one plain (static) node.
- Previews looked at: `tools/blender/out/previews/stall_{a,b,c,d}_{iso,front,side,top}.png`, `stall_*_close_front.png`, `stall_lineup_{iso,front}.png` (the four in a row with `tapri` for scale).
- `inspect_glb` checked on all four: node names, extras, dyn masses.

## Next
- Nothing. Possible later: per-placement `paint_cloth` colours in `layout.js`, slate text in `signs.js` (`stall_a`..`stall_d`).

## Gotchas
- Shared frame on all four: 2.84 wide (x ±1.42) × 2.22 deep (y −1.12..1.10), tarp top 2.5 to 2.6 at the front, 2.2 at the back, sagging; bamboo poles at (±1.3, ±0.98) from z −0.5. Front reach: y −1.12 at most.
- Palette: role key `paint_cloth` = the tarp, its front flap and the back half-curtain (default colour differs per file: a blue, b orange, c magenta, d green). Patches on the tarp use fixed keys. New colours: `bulb_warm` #ffd28a (glow_bulb, emission 3), `jute` #c4a56a, `orange_fruit` #f08a24, `melon_red` #e8475a.
- Nodes per stall: `stall_<x>_body` (all static), `sign_stall_<x>` (0.5 × 0.35, hangs from the front bar at z 1.84, y −1.004, faces −Y), `glow_bulb`, `light_bulb` (radius 3, #ffd28a, intensity 1; flicker 1 on stall_b only), `col_pole_1..4` (0.1 × 0.1 boxes from z −0.5).
  - stall_a 4,680 tris: `col_table` (sloped 10.2°), `col_table_lip`; `dyn_tomato_1`, `dyn_tomato_2` (0.15, ball), `dyn_brinjal` (0.25).
  - stall_b 4,872 tris: `col_table`, `col_crates`, `col_crate_top` (tipped 14°); `dyn_orange_1`, `dyn_orange_2` (0.2, ball), `dyn_banana` (0.15).
  - stall_c 4,846 tris: `col_table`; `dyn_bangle_box` (0.3), `dyn_cloth` (0.4), `dyn_bangle` (0.1).
  - stall_d 3,894 tris: `col_counter`, `col_stove`; `glow_stove` (flame ring + tips), `light_stove` (radius 2, amber_window #ffb35c, intensity 0.8, flicker 1); `dyn_plate` (0.2, box), `dyn_tumbler` (0.15), `dyn_leaf_bowl` (0.2).
- Triangle counts include glow, sign and dyn meshes, exclude colliders.
- `sheet()` uses the private `lib._mesh` (lib has no grid helper). Marked with a shortcut comment.
- A `dyn_` prop whose plain name is already used by a static part gets suffixed by lib (`dyn_banana_37`); `loose()` renames to the exact name first.
- Python rewrite on Windows turned the script to CRLF line endings; harmless.
