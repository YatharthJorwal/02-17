# lintfix_fillers (owns tools/blender/build_fillers.py, filler_a..e.glb)
State: DONE

## Done (found -> changed -> linter now)
- filler_a: sign_house_1 coplanar with its plate (sign moved 5 mm out); yard concrete paving ran flush with plinth face (now laps 0.1 into it); padlock back flush with door leaf (now sunk 5 mm into it). Linter: clean.
- filler_b: dish floated on the parapet (added dish_stub from pole top to dish, arm starts at the dish); bulb arm ended above the cap (now ends inside it); shutter rails overlapped the shutter (now abut). Clean.
- filler_c: sign coplanar with board frame (board() sign 5 mm out, all boards); downpipe foot -0.3 -> -0.5; crate stack 2 cm gap (crates 0.37 tall); shutter pull handles floated 2 cm over the bottom bar (now overlap it); shutter rails. Clean.
- filler_d: dish as in b; pigeons floated 6 cm over coop roof (lowered 7 cm); terracotta floor inside the wall removed, verandah floor laps 5 cm into the wall (was flush with door back). Clean.
- filler_e: bicycle floated on the courtyard side (gap 0.47 m): added a concrete pavement slab (x 1.82..3.5, y -3.55..-3.2, z -0.6..0) inside the bicycle collider; carrier basket and saddle now joined by stay and seat post; bulb arm into the cap; sign_house_3 5 mm out.
- Doors: the row-house doors are closed and have steps/colliders as before; linter lists no door finding.

## Still reported
- filler_e: 1 z-fight, slate vs cream, 48 cm2 at (1.55, 3.5, 0.23): the plinth end (x 1.5..1.6) meets the courtyard north wall; the wall face is covered by its ochre dado 2 cm in front, so nothing visible flickers. Left.

## Checks
- inspect_glb node lists identical before/after for a..e (d: only triangle and material order changes). Previews looked at (iso) for a, b, c, d, e: nothing poking or hanging.
