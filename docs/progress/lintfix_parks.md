# lintfix_parks
State: DONE
Owns: build_park_green/park_play/tree/pole/street_lamp.py and their GLBs (rebuilt: fountain, park_gate, fence, chhatri, tree_b, bush, flowerbed, bench, swing, slide, seesaw, tree, pole, street_lamp). Node lists, extras and colliders unchanged (inspect_glb compared: only bounds and tri counts moved).

## Per asset: found / changed / left
- fountain: 5 jet drops hung 0.47 m off the water -> moved in to r 0.14 so they touch the jet column. Terracotta band overhung the basin (0.19 m air) -> concrete `basin_skirt` r 2.04 under it, band r 2.04. Cream lip vs water sheet coplanar at z 1.37 -> sheets start at 1.36. Left: nothing.
- bush: sphere rim gap -> ball sunk 0.1 m. Left: 0.088 m under the round rim of the ball (any sphere on the ground has this; looks fine).
- chhatri: plinth top coplanar with the cream lip (68,000 cm2) -> plinth 0.01 lower (under the lip). Left: nothing.
- park_gate: iron leaves sunk to z -0.05 (gap 1.5 m out); strut bottoms coplanar with the cap -> struts start at 2.45. Left: nothing.
- fence: posts flush with kerb ends -> posts at x 1.44. Left: nothing.
- tree_b: flare sunk 0.08 m. Left: nothing.
- flowerbed: neighbouring leaning bricks shared planes -> every other brick pushed out 0.01 m. Left: nothing.
- bench: left: 0.12 m under the stretcher bar between the legs, by design (legs reach the ground; same as person3 note). Perch, spawn_perch, spawn_sit untouched.
- seesaw: end band flush with board top -> 0.09 tall; tyres sunk 0.05 m. Left: nothing.
- slide: platform posts ended flush with the platform top -> end 0.03 below. Left: nothing.
- swing: chains stopped 0.02 above the seats (seats hung) -> chains reach 0.47, into the seats. Left: nothing.
- tree: platform drum started on z 0 -> now from -0.12 (gap at 1.3 m). Left: nothing.
- pole: pink/sky posters shared top plane -> sky poster 0.02 shorter; collar sunk 0.05; cable loops floated 0.2 m off the shaft and stubs started in the air -> loops hug the shaft (r ~0.11), stubs start inside it. Left: nothing.
- street_lamp: footing sunk to -0.12 (gap); sticker 0.0075 off the door (z-fight); kite string and tail did not reach the kite -> string ends inside the kite, tail starts inside it. Left: linter still says the kite tail "hangs": false alarm, the kite is a 1 cm tilted sheet, the preview shows the tail attached.
- Clean already: tree_a, park_lamp, roundabout, football, bin_penguin (untouched; not rebuilt).
## Looked at previews
fountain, fountain_jet, pole, street_lamp_head, park_gate, swing, slide, seesaw, chhatri, flowerbed, tree_shrine: nothing poking or hanging left that the linter did not already explain.
## Gotchas
Run park_green/park_play with asset names as args to skip the garden/park scene render.
