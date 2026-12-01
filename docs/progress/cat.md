# Model: cat

State: DONE

## Brief

Build the player's cat as a puppet of rigid clay parts: `tools/blender/build_cat.py` → `public/models/cat.glb`. Follow `docs/progress/_model-brief.md`. Spec: `docs/CONTRACT.md` section 4.3.

The cat is the hero of the whole site; it is on screen all the time. It should be charming at a glance: big head, short legs, chunky tail, a slightly judgemental face. Ginger (`fur_ginger`) with a cream chest, muzzle, paws and tail tip (`fur_cream`), a few darker stripes as separate shapes if they look good. Standing pose, about 0.45 long nose to rump and 0.28 at the shoulder; the head may be oversized (about 0.2 wide).

The engine animates the parts by rotating them, so pivots matter more than anything:

- Each named part is its own node, parented exactly as in the contract tree.
- A part's origin is its joint: the top of a leg (hip or shoulder), the base of an ear, the base of each tail segment, the neck for the head, the body centre for the body.
- All parts have rotation 0 and scale 1 in the rest pose, so the engine can treat rotation 0 as "standing".
- Legs must be able to swing forward and back by 40 degrees around X without showing a gap at the hip: overlap them into the body.
- Tail segments overlap each other like beads so the tail can curl.
- Eyes are separate nodes (`eye_l`, `eye_r`), each with its origin at its own centre, so scaling one in Z closes it.
- Stripes, muzzle, chest patch and paws are children of the part they sit on, or joined into it.
- Faces Blender −Y. Origin of `cat_root` on the ground between the paws.

## Acceptance

- `inspect_glb` shows every node in the contract tree, correctly nested: `cat_root > body > { head > { ear_l, ear_r, eye_l, eye_r, nose, whiskers }, tail_1 > tail_2 > tail_3 > tail_4, leg_fl, leg_fr, leg_bl, leg_br }`.
- No `col_` nodes. Under 8,000 triangles.
- Bounding box about 0.2 wide, 0.45 to 0.6 long with the tail, 0.3 to 0.36 tall.
- Previews: iso, front, side, top, and a close-up of the face. A second preview set with the legs rotated ±30 degrees and the tail curled (rotate, render, rotate back before export) to prove the joints hold up.

## Done

- `tools/blender/build_cat.py` builds and exits 0; writes `public/models/cat.glb`, previews `cat_{iso,front,side,top}`, `cat_face_{front,iso}`, `cat_pose_{iso,side}` (legs ±30, tail curled, head turned, one ear back, right eye closed; reset before export).
- Look rounds done: 5 (proportions, short legs, half-closed lids, tabby rings on back and tail, tail curl check).
- Acceptance (inspect_glb): full contract tree nested correctly, all rest rotations 0 and scale 1, no `col_`, 7,036 tris, 155 KB, 7 materials. Bounds 0.223 wide (whiskers; head 0.2), 0.587 long with tail, 0.341 tall.
- Pose previews show legs ±30 and a curled tail with no gaps at hip or tail joints.
- Extra palette keys (script top): `fur_stripe` #b5622a, `cat_eye` #c9d63a. Uses `wall_pink` for nose and inner ears.

## Next

Nothing. Possible polish later: the lids stand slightly proud of the face in 3/4 view (read as heavy brows).

## Gotchas

- Parts are built in world coordinates, joined by `part()` (origin moved to the joint), then re-parented with plain `location = world - parent_world` (valid only because every rest rotation is 0).
- The whole head block is laid out in its own numbers and moved by `HEAD_SHIFT`.
- Positive X rotation curls the tail up (towards +Z); negative straightens it.
- Whiskers are 0.009 m thick, under the 0.02 clay minimum, on purpose: thicker read as sticks.
