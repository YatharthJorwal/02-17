# lintfix_home (lint fixes: build_home.py, build_room.py, build_tapri.py)

State: DONE

All three rebuilt; `node tools/inspect_glb.mjs` node lists identical before and after; `npx vitest run tests/house.test.js tests/lift.test.js` green (13).

## home (build_home.py)
Found (R = 28): rooms `hall0` and `lift` "no way in on foot" (real: the ramp foot stopped at z -0.35 at y -5.2 where the true ground is -0.62, and its blunt end blocked the ground cell in front); dish on the roof floating (pole stood in air over the roof, dish 5 cm off it); skirt gap 0.095 under the tulsi chaura; z-fights: cooler box on the lit pane (7440 cm2), house sign 2 mm off its yellow backing (1320), stoop landing over the plinth top (492), the lift-shaft edge of the first-floor terracotta strip (60), cooler brackets in the sill (56); lemon-chilli charm hanging free of the door head.
Changed: plinth skirt, landing, steps and tulsi chaura down to z -1.3; stoop rebuilt as a 0.15 m landing abutting the plinth (no overlap) plus three steps (tops -0.09, -0.31, -0.53) to y -5.45; `col_stoop_ramp` now runs from the plinth edge (y -4.1, z 0.10) through the tread middles to y -5.7, z -0.775 (0.07 under the true ground), 28.7 degrees (walker allows 50); doormat moved onto the new landing; cooler box 1 cm off the wall; brackets 3 cm lower; sign 1 cm proud of its backing; shaft-edge strip starts 1 cm in; dish pole stands on the roof slab and runs into the dish; charm thread nailed into the door head; downpipe to -0.7; `spawn_street` lowered to z -0.85 (ground there is -0.92). Node list identical (only transforms of col_stoop_ramp, sign_house, spawn_street changed). house + lift tests green.
Linter still reports: 2 z-fights at (1.39 / 1.05, -2.2, 3.09): side faces of floor overlays buried between the two first-floor slab pieces, nobody can see them. 43k triangles over the 25k flag: home.md's budget is 60k, left.

## room (build_room.py)
Found: the two posters and their boards sat at x -0.5..-0.478, inside home's 3 cm mint lining of the west wall (face at -0.47): hidden in the game (the room previews draw their own mock wall, so they looked fine there); desk clock face 2 mm off its body; curtain rod 4 cm off the wall with nothing holding it ("hanging"); fan badge floating in front of the blades with no spokes ("hanging").
Changed: boards to x -0.47..-0.45, signs at -0.446 (4 mm proud); `sign_clock` 5 mm proud; two steel rod brackets from the rod ends into the wall; two crossed spokes on the front fan guard through the badge (part of `fan_head`, not the spinning blades). Node list identical (sign transforms only). room_iso looked at.
Linter still reports 15 z-fights: faces at x -0.5 (almirah, bath door and jambs, poster backs before) pressed into home's wall lining, the rug layers' and bed's undersides on/near the floor, the sill's and charger's backs in the north wall: buried or never seen. 32k triangles: over the 25k flag, room's own budget; left.

## tapri (build_tapri.py)
Found: two one-cell "gaps" (a splayed matka-stand leg and the dustbin's flared side crossing a cell above the ground at about 1.9 m out); 10 tiny z-fights (5 cm2 each) between the flame-tip cone bases and the flame ring's underside in `glow_stove`. The floor buzz the owner saw (plinth/lip tops in one plane) was already fixed by the shops task and the linter confirms no z-fight left there.
Changed: flame tips start 6 mm higher (inside the ring); matka legs nearly straight (r 0.16 to 0.18) and down to -0.32; dustbin down to -0.3 (top unchanged at 0.34). Node list identical. tapri_iso and tapri_matka_front looked at.
Linter: clean.

## Next
- Nothing.

## Gotchas
- The linter's touch test needs the gap under about 1 cm, not 2: overlap the parts.
- The linter's gap check reads any slanted part that crosses a 0.2 m cell above the ground as a gap: keep legs near the planet's edge close to vertical.
- Room things on the west wall must stand on x -0.47 (home's mint lining), not -0.5.
- `col_stoop_ramp` changed size and pitch (1.82 long, 28.7 deg, top at the plinth edge y -4.1); the stoop now reaches y -5.45 (was -5.2), the ramp collider y -5.7: 4.7 m from the street's middle with his building at 10.4.
- Previews are flat (no planet curve): skirts and steps to -1.3 look tall there; in game they are buried.
