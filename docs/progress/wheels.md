# wheels

## Brief

`tools/blender/build_wheels.py` -> `scooter.glb`, `bike.glb`, `cycle.glb`, `auto_run.glb` (CONTRACT 8.4, `_wave2.md` ## wheels).
Two-wheelers: ONE `dyn_` node each (mass 30, 60, 12) with 3 `col_` box children, body on `paint_body`.
`auto_run`: moving auto in the `auto.glb` design with a driver; `body`, `wheel_f/bl/br`, `glow_head`, `glow_tail`,
`light_head`, `col_body`, `col_roof`. Under 7,000 triangles each.

## State

DONE

## Done

- Script written; all four built, previews looked at (iso, side, front, top each; `auto_run_driver_*` close-up;
  `wheels_lineup_*` with `auto` for scale). Two look-and-fix rounds (scooter cowl to a round blob, chrome trim band,
  bike engine cylinder, helmet stripe, tail bracket, cycle seat post).
- `inspect_glb` checked on all four.

## Next

- Nothing. Engine side: spin `wheel_*` of `auto_run` by distance / 0.21.

## Gotchas

- Run: `blender --background --factory-startup --python tools/blender/build_wheels.py -- [scooter] [bike] [cycle] [auto_run] [line]`.
  `line` needs `auto.blend` and the four `.blend`s in `tools/blender/out/`.
- Extra palette keys (added in the script, same values as build_cars.py): `lamp_warm`, `lamp_red`, `chrome`,
  `marigold` (unused), plus new `khaki` (driver's shirt).
- Body colour key on all four: `paint_body` (defaults: scooter #5fa8a0 teal, bike #b8322f red, cycle #2a2b36 black,
  auto_run #2f7d4f auto green). auto_run's hood stays `auto_yellow`.
- scooter: 0.69 x 1.77 x 1.27 m (W x L x H), 4,096 tris. `dyn_scooter` mass 30; `col_scooter_frame`, `_handlebar`, `_seat`.
  Wheels r 0.20 (part of the dyn). Nimbu-mirchi charm under the lamp.
- bike: 0.88 x 2.0 x 1.40 m, 4,856 tris. `dyn_bike` mass 60; `col_bike_frame`, `_handlebar`, `_seat`. Wheels r 0.30.
  The mesh leans 7 degrees to its left onto the side stand, but the col_ boxes stay upright: a leaning box would
  rest on an edge and topple the moment physics starts.
- cycle: 0.66 x 1.88 x 1.21 m, 4,592 tris. `dyn_cycle` mass 12; `col_cycle_frame`, `_handlebar`, `_can` (the milk
  can on the carrier, instead of a seat box). Wheels r 0.35, spoked. Frame box is 0.16 wide so it tips easily.
- auto_run: 1.46 x 2.705 x 1.725 m, identical bounds to `auto.glb`; 6,616 tris (body 4,772, each wheel 476).
  Nodes `body`, `wheel_f`, `wheel_bl`, `wheel_br` (origins at wheel centres, axle X, r 0.21), `glow_head` (one lamp,
  `lamp_warm` x3; the node keeps a 90 degree X rotation from the cylinder, harmless), `glow_tail` (`lamp_red` x2.5),
  `light_head` (0, -3.55, 0.5) radius 4 #ffe9b0, `col_body`, `col_roof`, plus `col_bonnet` (the cowl to 0.99 m, as
  in `auto.glb`, so the cat lands on it, not inside it). Driver: khaki shirt, navy trousers, `skin`, `hair_black`.
