# park_play

## Brief
`docs/progress/_wave2.md` section `## park_play`. Script `tools/blender/build_park_play.py` -> bench, swing, slide,
seesaw, roundabout, bin_penguin, park_lamp, football (`public/models/*.glb`). Front = Blender -Y, long side along X
(slide: chute runs down toward -Y, so its 3.4 m length is along Y).

## State
DONE

## Done
- Script builds all eight (`-- <name> ...` builds some; `park` renders the layout; no argument does everything).
- All previews looked at; fixed the chute (wrong extrude plane), slide tris (dropped rim tubes), seesaw/football names.
- `inspect_glb` run on all eight; every asset under 3,500 tris; nodes as named below.
- Layout preview with `tree.glb`: `tools/blender/out/previews/park_play_layout_{iso,top}.png`.

## Next
- Nothing. Engine side: animate seat_l/seat_r, plank, spinner (axes below).

## Gotchas
- Added palette keys: `rust` #8a4a2e (chips), `beak_orange` #e8862c, `globe_warm` #fff1c9 (emissive 2.5).
- Roles: pipe frames `tarp_blue` (legs), `auto_yellow` (top bar, rails, plank), `cloth_red` (braces, bench iron,
  chute walls); `steel` chute bed and chains; `concrete` footings. No paint_* role keys (not asked).
- Static legs and footings go down to z = -0.25. The two dyn props (bin_penguin, football) sit on z = 0 (a sunk
  rigid body would be pushed out).
- Sizes / tris (from inspect_glb):
  - bench 1.60 x 0.55 x 0.93 (incl. 0.25 sunk), 2356 tris. `body`, `col_bench_seat`, `col_bench_back`,
    `spawn_sit` (0, 0, 0.44) Blender, identity rotation = faces asset front (three +Z).
  - swing 3.28 x 1.84 x 2.38 above ground, 2412 tris. `seat_l` (x -0.65), `seat_r` (x +0.65): origin on the
    top bar at z 2.3, chains + seat inside; swing about three.js local X. Colliders `col_leg_lf/lb/rf/rb`.
  - slide 0.86 x 3.44 (Y) x 1.94, 2892 tris. `col_chute` (sloped box), `col_runout` (flat end), `col_platform`
    (top 1.45), `col_ladder` (steep ramp at +Y).
  - seesaw 3.24 x 0.6 x 1.19, 2752 tris. `plank` origin at pivot (0,0,0.55) Blender; turns about three.js local Z;
    rest pose is rotated -14 deg about three Z (Blender +14 about Y): the +X end down on its tyre.
    `col_plank` (static, root child, rest pose), `col_stand`.
  - roundabout 2.0 across x 1.05 tall, 2628 tris. `spinner` origin on the axis at ground; turns about three.js Y.
    `col_roundabout` is an 8-sided cylinder with shape `hull` (round, so it is right whatever the spin).
  - bin_penguin 0.68 x 0.70 x 0.88, 2324 tris. One node `dyn_bin_penguin`, mass 9, no shape (bounds box).
  - park_lamp 0.4 x 0.4 x 2.61, 1128 tris. `glow_globe`, `light_globe` (z 2.44, #fff1c9, radius 4),
    `pt_lamp` (kind lamp, "Lamp", radius 1.4, at 0.8 m, 0.25 in front), `col_post`.
  - football r 0.128, 320 tris. `dyn_football`, mass 0.4, shape ball.
- No `sign_` nodes. lib has no two-material primitive: the football uses `lib._mesh` directly.
- An asset root named X means a mesh named X becomes X_2: don't name a part after its asset.
