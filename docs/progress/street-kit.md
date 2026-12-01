# Models: street kit

State: DONE

## Brief

Build nine small street models, one script and one `.glb` each: `tools/blender/build_<name>.py` → `public/models/<name>.glb`. Follow `docs/progress/_model-brief.md`. Spec: `docs/CONTRACT.md` section 4.5. Do them in this order (the first two matter most), and update this file after each one, so a cut-off run loses one model at most. Shared code may go in `tools/blender/kit_common.py` if it helps.

Budget: two look-and-improve rounds per model, three for `auto` and `car_cover`.

1. **`auto`**: a parked Delhi auto rickshaw, green body (`auto_green`) with a yellow canvas hood (`auto_yellow`), three small wheels, one headlight, a windscreen with a single wiper, a meter, a rear bench visible through the open sides. About 2.6 long × 1.3 wide × 1.7 tall. Front faces −Y. `col_` boxes for the body and the roof so the cat can jump onto the bonnet (about 0.9) and then the roof. Under 12,000 triangles.
2. **`car_cover`**: a very low, very wide sports car asleep under a grey dust cover (add palette key `car_cover` #8d8f99). The cover drapes over the whole car with soft folds and a sag between the roof and the tail; it has slipped at the front-left corner so one wheel, a strip of dark bodywork and a sliver of a headlight show. The silhouette under the cloth should make a visitor think "that is not an ordinary car": long, low, a big rear wing lifting the cloth. Our own shape; no badge, no copy of a real car. About 4.6 long × 2.0 wide × 1.15 tall. Front faces −Y. `pt_pagani` (kind `card`, label "Something under a cover", radius 1.8) at the exposed corner. `col_` boxes: body, cabin hump, wing. Under 12,000 triangles.
3. **`tree`**: a peepal tree on a round brick platform (about 2.4 across, 0.45 high: the cat can jump on it). A thick, slightly twisted trunk, a canopy of five to eight big clay blobs in `leaf_dark` and `leaf_light`, about 6 tall. At the foot, on the platform: a tiny shrine niche with a lit diya (`light_diya`, warm, radius 2.2) and a few marigolds, a red thread tied round the trunk. `col_` for the platform and the trunk. Under 10,000 triangles.
4. **`postbox`**: a red India Post pillar box, a cylinder with a domed cap and a black base, about 1.2 tall and 0.45 across, a white collection-times plate. `pt_email` (kind `card`, label "A post box", radius 1.4). One `col_`. Under 3,000 triangles.
5. **`pole`**: a concrete electricity pole about 7 tall with two cross-arms, insulators, a grey transformer box at 3 m, a tangle of black cable stubs that end in the air after about 1 m (the engine draws no wires), a bundle of old posters wrapped round the base. One `col_` for the shaft. Under 5,000 triangles.
6. **`cone`**: an orange and white traffic cone, 0.5 tall (add palette key `cone_orange` #e8622c). The file holds one node, `dyn_cone`, `mass: 0.8`, origin at its centre of mass, standing on the ground (so the node sits at about z = 0.2).
7. **`crate`**: a wooden slatted crate, 0.42 cube, a few oranges or bottles inside. One node `dyn_crate`, `mass: 2`.
8. **`plastic_chair`**: the monobloc plastic chair found at every tapri, in `cloth_red`, about 0.8 tall, seat at 0.42. One node `dyn_plastic_chair`, `mass: 1.5`, with `col_` children for the seat and the back.
9. **`dustbin`**: a green swing-top municipal bin on a post, or a dented steel drum, about 0.8 tall. One node `dyn_dustbin`, `mass: 4`.

For the four `dyn_` props: use `lib.asset(name, kind="prop")`, then the single `dyn_` node as its child, with the node's origin at the centre of mass. Each under 2,500 triangles.

## Acceptance

Each of the nine `.glb` files exists and `inspect_glb` shows the nodes named above with their extras, the sizes above within 15 percent, and triangle counts under the limits. One iso preview per model that you have looked at.

## Done

- `auto` (3 rounds): 4,848 tris, 111 KB, size 1.46 × 2.71 × 1.73. Nodes: `body`, `col_bonnet` (top 0.99), `col_cab`, `col_body` (top 0.74), `col_roof` (1.55..1.71). Preview `auto_iso.png`, `auto_front_iso.png` looked at.

- `car_cover` (3 rounds): 9,240 tris, size 2.14 × 4.91 × 1.14 (length +7%). Nodes: `car`, `col_body`, `col_cabin`, `col_wing`, `pt_pagani` (card, "Something under a cover", 1.8) at the front-left. Palette added: `car_cover` #8d8f99. Cover is a heightfield shell (polar grid, `bmesh.ops.solidify`). Previews `car_cover_iso_fl.png`, `car_cover_corner_iso_fl.png` looked at. Only the exposed wheel is modelled.
- `tree` (2 rounds): 7,164 tris, size 4.6 × 4.1 × 6.0. Nodes: `tree_body`, `glow_diya`, `light_diya` (amber, r 2.2, flicker), `col_platform` (hull, 12-sided drum, top 0.49), `col_trunk`. Previews `tree_iso.png`, `tree_shrine_iso.png` looked at.
- `postbox` (1 round + fix): 1,888 tris, 0.5 × 0.52 × 1.22. Nodes `postbox_body`, `pt_email` (card, "A post box", 1.4), `col_postbox`. Preview looked at.
- `pole` (2 rounds): 3,988 tris, 2.2 × 2.1 × 7.08 (cable stubs reach ~1.1 m out). Nodes `pole_body`, `col_shaft`, `col_transformer`. Previews `pole_iso.png`, `pole_box_iso.png` looked at.
- `cone` (1 round): 416 tris, 0.36 × 0.36 × 0.5, `dyn_cone` mass 0.8, origin z 0.159. Palette added: `cone_orange` #e8622c (also used in crate for the oranges).
- `crate` (1 round + cut): 2,380 tris, 0.42 × 0.42 × 0.48 (oranges heap 6 cm over the rim), `dyn_crate` mass 2.
- `plastic_chair` (1 round): 1,732 tris (+2 col), 0.57 × 0.59 × 0.81, seat 0.42, `dyn_plastic_chair` mass 1.5 with children `col_chair_seat`, `col_chair_back`. Back faces +Y.
- `dustbin` (2 rounds + rim fix): 1,728 tris, 0.68 × 0.66 × 0.84, `dyn_dustbin` mass 4. Blue dented steel drum, lid askew.
- All four dyn files: asset root empty named after the model, one `dyn_<name>` child.

## Next

Nothing. Possible polish: the dustbin dent and rubbish barely read; the chair legs are round tubes, not the real L-section.

## Gotchas

- Join the dyn parts straight into `"dyn_" + NAME`: joining into NAME clashes with the asset root's name and lib renames it `NAME_2` (gave `dyn_cone_2`).

- Triangle budget: smooth tubes and bevelled small boxes are the cost. Cables: `sides=4`, not smooth; tiny boxes `bevel=0`.

- Side profiles: `lib.extrude(points (y, z), plane="xz", rot=(0, 0, 90))` turns an (x, z) outline into a (y, z) one (x maps to +y). Helper `side()` in build_auto.py.
- The exposed corner of `car_cover` is front-left (-x, -y): the default `iso` preview (from front-right) hides it. The script adds `lib.VIEWS["iso_fl"]` at runtime (lib.py untouched). Placement should turn that corner toward the path.
- `lib._mesh(name, bm, loc, rot, None, bevel, mat, None, {}, hard_angle)` turns a hand-built bmesh into a clay object (used by car_cover).
