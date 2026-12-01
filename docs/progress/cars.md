# cars

## Brief

(from docs/progress/_wave2.md, "## cars")

`tools/blender/build_cars.py` → `car_a.glb`, `car_b.glb`, `car_c.glb`, exactly CONTRACT 8.4. They drive round the main street for ever, so they are seen from behind, from the side and from above.

- `car_a`: a small rounded city hatchback, 3.3 long × 1.5 wide × 1.45 high. `car_b`: an old boxy three-box sedan with chrome bumpers and a roof carrier with a tied bundle, 3.9 × 1.55 × 1.4. `car_c`: a three-wheeled goods tempo, a small cab in front and an open load bed with sacks and a tarpaulin behind, 3.2 × 1.4 × 1.7 (wheels: `wheel_f`, `wheel_bl`, `wheel_br`).
- Toy proportions: tall cabin, big wheels (radius 0.3 or more), thick bumpers. Dark `glass` windows (no driver needed; the tempo's cab has dark glass too). A number plate plane coloured `auto_yellow` or `cream`, no text. One small dent or a garland or a "horn please"-style painted flourish (shapes only, no words) per car.
- Body colour on `paint_body`, bumpers and trim on other keys, so the engine can repaint only the body.
- Acceptance per car: `body`, the wheel nodes with origins at the wheel centres and axle along X, `glow_head`, `glow_tail`, `light_head` as specified, `col_body`, `col_roof`; sits on the ground (wheels touch z = 0); under 9,000 triangles; iso, side and top previews looked at, and one preview of all three in a row with `auto.glb` beside them for scale.

## State

DONE

## Done

- `tools/blender/build_cars.py` (`-- a b c line`, none = all). Builds exit 0.
- `public/models/car_a.glb` 4,320 tris 106 KB; `car_b.glb` 6,768 tris 172 KB; `car_c.glb` 6,292 tris 154 KB.
- Previews `tools/blender/out/previews/car_{a,b,c}_{iso,side,top,front,back}.png` and `cars_lineup_{iso,front}.png` (with `auto`), all looked at. Three look-and-improve rounds (tempo cab arch closed, sedan cabin made taller, hatch flourish brought out of the body).
- inspect_glb: every acceptance item passes (nodes, wheel origins at centres, wheels touch y=0, light_head 2.2 m ahead of the real front bumper, under 9,000 tris).

## Next

- Nothing. Engine: spin `wheel_*` about local X; repaint `paint_body` only.

## Gotchas

- Sizes (L x W x H, overall incl. bumpers and mirrors): car_a 3.31 x 1.61 x 1.45 (body 1.44 wide); car_b 3.98 x 1.76 x 1.41 (body 1.48, mirrors stick out); car_c 3.29 x 1.56 x 1.70 (body 1.4).
- Wheels: car_a `wheel_fl/fr/bl/br` r 0.32 at x +-0.62, y +-1.05; car_b same names r 0.33 at x +-0.64, y +-1.25; car_c `wheel_f` (0, -1.12) and `wheel_bl/br` (x +-0.58, y 1.0), r 0.30. Axle X, origin at the centre, z = r.
- Role keys: body `paint_body` (defaults car_a #d0543f, car_b #5f86b0, car_c #e08a2e); bumpers `slate` (a), `chrome` (b), `plastic_black` (c); glass `glass` (the shared palette key, as the brief names it; it renders mid blue-grey in previews, dark at night is the engine's grading); plates `cream` (a, b), `auto_yellow` (c); side trim `slate` (a), `chrome` (b), `cream` stripe (c).
- Extra palette keys (5): `lamp_warm` #fff0c8 (emit 3.0), `lamp_red` #ff3b30 (emit 2.5), `chrome` #d3dae2, `jute` #b39462, `marigold` #f08a1c.
- Nodes per car: `body`, wheels, `glow_head`, `glow_tail`, `light_head` (#ffe9b0, r 4, i 1, 0.5 up, 2.2 m ahead of the front-most vertex), `col_body` (ground to bonnet: 0.9 a, 0.85 b, 1.1 c), `col_roof` (the cabin). No sign_, pt_, dyn_, spawn_.
- Details: car_a a painted wave and three dots on the hatch; car_b marigold garland on the grille, roof carrier with a roped cloth bundle; car_c a petal fan over a stripe on the tailgate, sacks under a roped blue tarpaulin.
