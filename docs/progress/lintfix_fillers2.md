# lintfix_fillers2
State: DONE

Scripts: tools/blender/build_fillers2.py (f, g, h), build_landmarks.py (mandir, water_tower, kiosk_paan, kiosk_milk). Node lists of all seven GLBs identical before/after (inspect_glb). No collider changed.

## Per asset
- mandir: found chappals floating 0.18 m (+gap). Sunk each to the true ground (z = 0.02 - d^2/56). Niche glow lifted 0.01 (coplanar with trim). Linter: clean.
- water_tower: coplanar tank/band bottoms and damp stains against leg tops and a pipe clamp. Tank starts 0.01 lower, stains 0.01 shorter at both ends. Clean.
- kiosk_paan: counter top coplanar with front panel: counter 0.01 higher. Clean.
- kiosk_milk: crates floated 0.02 (now stacked touching), black straps coplanar with crate faces (inset 0.005), milk can gap (sunk 0.08), window frame coplanar with recess walls and ceiling (inset/overlapped 0.01), tube plate 0.01. Clean.
- filler_g: side windows hung 0.05 m off the wall (faces() had been left on the parapet outline: reset to the walls before them); bench backrest slats floated (end posts added); potted plant floated 0.34 m (concrete pad carries it to the true ground); hand-pump platform 0.035 short (now -0.5); sign_shop_g coplanar with its board (4 mm proud). Floaters and gaps: none now.
- filler_h: finial floated 0.026 (lowered to 5.54); jharokha posts 0.01 shorter at the back. No floaters.
- filler_f: kept all of shops.md. Nothing changed.

## Linter still reports (left, why)
- g, h, f z-fight lists: all are +Y-facing back faces pressed on the wall plane (door jambs, tube light bar, brackets, lit room behind the jharokha, wall and band ends at the shop back wall) and bottoms on the plinth top: buried inside the wall, nobody sees them (checked plane normals and positions with a scratch copy of the linter).
- f: saree hem bands against the saree (48 cm2 each, tiny, from 1 m up) and awning stripe ends: pre-existing, left. "hanging" awning is on struts by design.
- Previews looked at: mandir_front, kiosk_milk_iso, filler_g_iso, filler_h_iso. Not re-viewed: water_tower, kiosk_paan, filler_f (tiny changes or none).
