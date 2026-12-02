# lintfix_newmodels (lint fixes: villa, site, gali scripts)

State: DONE

Owns build_villa.py, build_site.py, build_gali.py and their GLBs. `inspect_glb` node lists compared before/after each rebuild: identical (lift_gate_* origins moved under 5 mm, their colliders are unchanged in the world).

## villa (villa.glb) - changed
- Found 44 z-fights (glass vs frame, soffit battens vs soffit, a downlight vs a batten). Fixed: panes and mullions now run 2 cm into both rails at different depths; batten ends 1 cm short of the soffit ends; one downlight moved to x 3.37. Linter: 2 left, both buried (void rail end against the back-wall skin at y 3.8, under the floor band). Looked at villa_iso: fine.
- Other villa assets (agave, bollard, gate, lounger, olive, pergola, pool, sign, wall): linted, clean. Looked at pergola.

## site - changed
- site_frame: mortar beds overhang the brick ends (about 70 coplanar brick/mortar faces gone); lift-gate steel bars end inside the rails; plank ramp got two timber side boards (hull wedges) down to the true ground (5 air gaps gone; collider unchanged); net strip tweaked. Linter: 8 z-fights, all facing down (undersides of walk boards, a cage plate, a slab bottom), not visible.
- gravel_pile: leaning pan sunk 5 cm (gap 0.10 -> 0.05).
- Left, by design: plot_slab corner strings (0.25 m under the string between pegs; a string is hung), mixer tyres (round), rebar bundle (0.06 m, bars on a coil), brick_stack 12 mm mortar gaps. Other site assets clean. Looked at site_frame_iso and site_plot_iso: nothing floating or poking through.

## gali - nothing to change
- Linted all nine: only the leftovers already listed in gali.md (lamp bulb hangs from its arm, thela tyres and hanging scale, stall tarp hem 0.12 m over open front with legs showing). Looked at gali_lane_iso: fine.

## Gotchas
- lint_models "facing up" is +Z in Blender; its "at" is a centroid of many faces, not a point; each coplanar pair is per mesh component, buried faces count too.
