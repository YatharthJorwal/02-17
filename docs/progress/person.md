# person

## Brief

(from `docs/progress/_wave2.md` ## person)

`tools/blender/build_person.py` → `person.glb`, exactly CONTRACT 8.5. This one model is every person on the planet, so the base body must be neutral (neither clearly a man nor a woman without its optional parts) and the optional parts must change the silhouette a lot.

- Style: the sleeping human in `room.glb` and the cat (`tools/blender/out/previews/cat_iso.png`, `room_iso.png`). Clay figure, big head, simple dot eyes (`eye_l`, `eye_r`, separate so they blink), a small nose bump, no mouth or a tiny one. Mitten hands. Chunky shoes.
- Every joint pivot must be where the contract says, because the engine rotates the nodes: check by rotating `arm_l` 90 degrees about X in a test preview (the arm must swing forward from the shoulder, not detach) and bending `shin_l`, `fore_r`. Render one preview in a walking pose and one sitting (hips lowered, thighs forward, shins down) built by rotating the nodes, then restore the rest pose before export.
- Limbs overlap their parents inside the joint (a ball at each joint) so no gap opens when they bend.
- Optional parts: see the tree in the contract. Make each one bold: a turban is big, a bun is a clear ball, the dupatta drapes across the chest and down the back, the apron is a chaiwala's, the shawl wraps the shoulders, the skirt is a wide bell to the shins.
- Previews: the bare base; four dressed variants made by hiding parts (an uncle with moustache, bald ring and shawl; an auntie with bun, bindi, dupatta and skirt; a young man with short hair, glasses and phone; a chaiwala with cap and apron holding `item_glass`).
- Acceptance: every node in the contract tree present with that parent; pivots as described; the six `p_` materials and no stray skin-coloured key; under 6,000 triangles; the pose previews look right.

## State

DONE

## Done

- `tools/blender/build_person.py` builds, exit 0. Writes `public/models/person.glb` (154,640 B, 5,820 tris, 34 nodes, 11 materials), `tools/blender/out/person.blend`, previews `tools/blender/out/previews/person_*`: `all_{iso,front,side}` (every part shown), `base_{iso,front}`, `uncle`, `auntie`, `youth`, `chaiwala_{iso,front}`, `sardar` (turban, beard, sleeves), `girl` (headscarf, bag), `face_{front,iso}`, `joints_{iso,side}` (arm_l −90, leg_l −40, shin_l +70, fore_r −90), `walk_{iso,side}`, `sit_{iso,side}`. Variant colours are set on the preview materials only and reset before export.
- Look rounds: 4. Acceptance checked with `inspect_glb`: full tree with the contract parents, rest rotations 0, only `p_*` + `plastic_black`, `cloth_red` (bindi), `glass`, `chai`, `screen_blue` (phone); no `skin` key.

## Next

Nothing. Possible polish: smoother blobs if the triangle budget is raised (blobs are capped at 12×6 to fit 6,000 with every optional part in).

## Gotchas

- Person's own left: `_l` parts are at **+X** (Blender and three). Note the cat uses the opposite (`leg_fl` at −X).
- Pivots (three.js world Y at rest): hips 0.86, torso 0.97, head 1.31 (neck base), arm_l/r 1.25 at x ±0.21, fore 0.99 at x ±0.25, leg 0.80 at x ±0.10, shin 0.43. Head top 1.70; with turban 1.855.
- Rotation signs (three.js, same as Blender X): arm/leg `rotation.x` negative swings forward; fore `rotation.x` negative bends the elbow forward; shin `rotation.x` positive bends the knee (foot back); torso/head `rotation.x` positive leans/nods forward. Sitting = hips.position.y 0.49, legs −90°, shins +90°.
- Optional part origins: head extras at the head centre (y 1.53) except moustache/beard/glasses/bindi at their own centre; items at the hand (`item_glass` at the glass centre); sleeves at the elbow; cloth on the torso near its middle; skirt at y 0.62.
- Roles: `p_skin` head/forearms/hands, `p_hair` hair/moustache/beard, `p_top` torso/upper arms/sleeves, `p_bottom` hips/legs/skirt, `p_shoe`, `p_accent` dupatta/apron/shawl/cap/turban/headscarf/bag. Extra key `chai` (#b9773e) for the tea in `item_glass`.
- `item_bag` hangs inside the `skirt` bell: do not combine them (the skirt hides the bag's lower half).
- Thighs and the apron/skirt intersect when the legs swing far; cloth is rigid on the torso/hips.
- Uses private `lib._mesh` for the cloth ribbons (dupatta, shawl flap); lib is unchanged.
- No colliders, points or lights, as the contract says.
