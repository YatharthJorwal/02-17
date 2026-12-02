# lintfix_bazaar
State: DONE
Owns: tools/blender/build_bazaar_props.py, build_bazaar_stalls.py and their GLBs. Rebuilt: thela_a/b, light_string, stall_a..d (node lists identical before/after; sacks, basket, arrow_sign, barricade, mandi_gate untouched and not rebuilt).

## Per asset
- thela_a, thela_b: found axle_block 0.03 m under the beam (hanging). Changed: block 0.1 -> 0.15 tall so it meets the beam. Still reports 4 "gap" on tyre rims (0.05-0.1 m): the cells are the curved tyre edge, round wheel touches ground at its bottom; left.
- light_string: found bricks and guy pegs 2.7-3.8 m out, up to 0.3 m of air. Changed: bricks, peg and guy end sunk by d^2/56 (new `sink()`). Linter clean.
- sacks: 1 gap 0.096 m under a rounded sack edge at 0.93 m; the sack base is already at -0.08, left (bevelled corner, not visible).
- stall_a: baskets' rim top coplanar with basket top: rim raised 0.01. Remaining: 1 gap on a jute basket's tapered edge, left (base already -0.05). Z-fights clean.
- stall_b: slate sign coplanar with its frame (moved sign 0.01 out); crate posts coplanar with slat ends (posts inset 0.005): all 49 findings gone. Clean.
- stall_c: sign as above; dupatta hems coplanar with strips' undersides (hem 0.012 lower); bangle discs coplanar with board (sunk 7 mm, holes deeper); bangle frame thickened 0.035 -> 0.05 so its faces clear the board's. Clean.
- stall_d: sign as above; counter stripe/panel backs, chutney vs bowl tops, glass front vs post faces separated. Left: dyn_plate underside vs case base (face down, hidden); 1 "gap" on the red counter panel at the bevelled corner (body behind it runs to the ground).
- mandi_gate: owner said leave (beads on strings). basket, arrow_sign, barricade: linter clean, unchanged.
- "hanging" sign_stall_* now listed: the sign plane sits 1 cm in front of its slate frame on purpose.
Previews looked at: stall_c_close_front, stall_d_iso, thela_b_iso, light_string_iso: nothing poking or hanging.
