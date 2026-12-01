# Model: tapri

State: DONE

## Brief

Build the chai stall: `tools/blender/build_tapri.py` → `public/models/tapri.glb`. Follow `docs/progress/_model-brief.md`. Spec: `docs/CONTRACT.md` section 4.4.

This is the one warm, lit place on the street at 02:17: the kettle is still on, nobody is there, and somebody left their glasses on the bench. It is where the visitor finds the owner's "Auren" project (the glasses). Reference for mood: `docs/refs/keyart-*.webp`; make it a Delhi roadside tapri, not a cafe.

- About 3.0 wide × 2.4 deep, 2.4 tall at the awning. Front (−Y) faces the road and is open.
- A wooden cart-like stall on a low plinth: four posts, a tin roof (`tin`), a blue tarpaulin awning (`tarp_blue`) sagging out over the front on two bamboo poles, a counter along the front with a gap at one side so the cat can walk in behind it.
- On and behind the counter: a gas stove with a big dented kettle (`glow_stove` for the flame, `light_stove`), a saucepan, a row of glass tumblers the cat can knock over (`dyn_glass_1` to `dyn_glass_4`, each about 0.09 tall, exaggerate to 0.11; mass 0.15), biscuit jars with red lids, a hanging bunch of crisp packets, a steel strainer, a small radio.
- A bare bulb hanging from the roof on a wire (`light_bulb`, `flicker: 1`, warm, radius 3.5).
- A painted board above the awning: `sign_tapri`, about 1.6 × 0.5, facing −Y.
- Outside, at the stall's right side (+x): a wooden bench about 1.2 long and 0.42 high, low enough for the cat to jump on. On it: `auren_glasses` (a pair of round-ish spectacles, folded open, modelled about 1.6 times real size so they read; this node is a plain mesh with that exact name) and a forgotten steel tumbler. `pt_auren` (kind `card`, label "Somebody's glasses", radius 1.3) at the glasses.
- A wooden stool, a water matka (clay pot) on a stand, a small dustbin tin.
- `col_` boxes: the plinth, the counter, the back and side panels, the posts, the bench top, the stool. Nothing above 2 m needs a collider. The ground under the stall is the planet itself; the plinth is at most 0.12 high so the cat walks straight on.
- No room zones and no gravity zone: it is too small to need them. Carry the plinth down to z = −0.3 so no gap shows where the ground curves away.

## Acceptance

`inspect_glb` shows: `sign_tapri`, `glow_stove`, `light_stove`, `light_bulb` (flicker 1), `dyn_glass_1..4` with `mass`, `auren_glasses`, `pt_auren` (kind card, label, radius), `col_` boxes as listed. Bounds about 3 × 2.4 (plus bench and awning) × 2.6. Under 25,000 triangles. Under 40 nodes, not counting `col_`.

Previews: iso from the front, front, top, a close-up of the counter, a close-up of the bench with the glasses.

## Done

- `tools/blender/build_tapri.py` written; builds exit 0. Three look-and-improve rounds used.
- inspect: 24 nodes (13 col_), 21.8k tris, 491 KB. All acceptance nodes and extras present. Extra palette key: `chai` (#c8925a).
- Extra nodes beyond the list: `glow_bulb` (bulb mesh, haloed), `tapri_body` (all static, roof included).

- Round 3: bigger stove flame. Previews checked (iso, front, side, top, counter front close-up, bench close-up). Acceptance passes.

## Next

Nothing. Possible polish: the iso preview shows mostly roof and awning; the bulb and stove read only from the front.

## Gotchas

- The awning hides the counter in the iso preview; the counter close-up uses the front view.
