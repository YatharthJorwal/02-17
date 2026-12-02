# layout (wave 3, second wave)

State: DONE (checked; the "standing" test is green now that cast re-placed people)

Brief: `docs/progress/_wave3.md`, "## layout". Owns `src/content/layout.js`, `src/content/traffic.js`, `src/content/signs.js`, `src/render/ground.js`, ground part of `src/render/toon.js`, PENDING/ALLOW in `tests/layout.test.js`, `tools/map.mjs` (`--png`).

## Done

- `PLANET_RADIUS = 28`, `M` = 2.046 deg/m. Town rebuilt (403 entries).
- Rows: `row(s, quarters)` lays each side in four quarters between anchors (lon 0, the cross street at +-90, lon 180) from item widths: backs 0.3 m apart at 12.5 m, slack goes between buildings only (galis keep their width). Items: `bld(...)`, `slot(w, make)`, `gali(id, dress)`, `plot(...)`. 13 north + 13 south row buildings kept (all names unique), plus tapri, paan cabin, peepal, milk booth, mandir, an open plot with a tree, two construction plots (`plot_n` lon ~105, `plot_s` lon ~-140).
- 10 galis (5 a side), 2.8 to 3.0 m wide at 9 m: lon 0 S (garden), +-15 N (beside his building), 180 N and S, and 52 N, -126 N, 47 S, -44 S, 136 S. Each has a `gali` path, patches, a clothesline (slanted where the lane is narrower than its 3.4 m poles) or `clothesline_b`, mostly a `gali_lamp`, and its own mix of cycles, charpai, dustbin, water drum, crates, sacks, a chair, a bench.
- Back lanes: `ROADS` entries `lane_n` / `lane_s` (`at: +-17.2`, width 2.8, kind `gali`). Shader: `MAX_ROADS = 4`, new `uRoadInfo[4]` (at, kind); asphalt test is `|asin(n.normal)*R - at| - w`, ring roads of a kind are painted with `patchColor` (q = metres round the ring, across, in from the edge). 5 `gali_lamp`s on each lane's row side (15.4 m). `tests/ground.test.js` has a ring-road case.
- North cap: mandi slots 4.0 m, gates 19.5 from the pole, barricades 21.5-22; 5 of 18 slots shut (4 `stall_covered`, 1 `thela_covered`, each its own `paint_cloth`); slates dealt per stall kind (`SLATES.a..d`). Behind his window (lon 0-4): `plot_back` slab + sand, bricks, tasla, a tree at lon 14, water tower at lon 8, 34 m. `SITE` at lon -30, 25 m: frame facing the lane, yard x -7.3..6.9, z -7.2..4.5 fenced on 3 sides (13 `site_fence`), materials inside, dirt disc. Back-lane houses back_0..3 at 22.8 m, lon 30, 50, 128, -130. Children's park r 8.5 at 29.5 m, lon 180.
- South cap: garden r 10 at 30 m lon 0 (gate north, path to the lane, gali_s0 to the street). `VILLA` compound at 31.3 m lon 180: X +-11.35, Z +-10 (28 `villa_wall`), gate mid-front, sign beside it outside, house at z -4, pool left / pergola right of the walk, 2 loungers, 3 olives, 3 agaves, 5 bollards, lawn disc + stone walk + stone terrace. 8 cross-street houses `sx_0..7` (2 per side of each arm, 6.8 m off the road, 13.2 to 25 m from the pole) and `lamp_x2`, `lamp_x3`.
- Signs (`signs.js`): `dkcc`, `site`, `hoist`, `qr_f` ("PeeTM"), `menu_f` (new helper `menu(title, dishes)`: scribble lines seeded by dish names). Annapurna (second `filler_f`) has its own `qr_f` ("PhonePaise") and `menu_f` (THALI) through `bld(..., more)`.
- `traffic.js`: car_a 3.5, car_c 3.65 x 1.7, auto_run 2.95 x 1.45; fleet starts unchanged (120 deg = 59 m apart).
- Exports for the cast: `GARDEN`, `PLAYGROUND`, `MARKET`, `VILLA`, `SITE`, `GALIS` (`{ id, side: 'north'|'south', lon, from: 5.4, to: 17.2, width }`), `PLOTS` ([lat, lon] of the row plots), `M`, `frame`, `put`.
- `tests/layout.test.js`: KNOWN_FAILING and `it.fails` removed: every check is a plain `it`. PENDING and ALLOW empty.
- `tools/map.mjs --png`: map-north/south/street.png beside the SVGs (node:zlib, shapes only, no text). `toPng(svg, ppm)` is exported: swap the SVG's viewBox for a close crop.

## Tests

- `npx vitest run`: 130 pass, 1 fails: layout "puts nobody and no dog inside something solid": `walk_uncle in car`, `walk_uncle in lamp_n_0`, `phone_boy in arrow_mandir`, `auntie_bag in car`, `sweeper in auto_3`. All from `src/content/people.js` numbers tied to R 34 (`WALK = 8.26` degrees is 4.9 m at R 34 but 4.0 m at R 28: the lamp and parking line). Not mine to edit; the cast task re-places everyone.
- Overlap, carriageway, ids, GLBs, PATCHES limits (11 discs, 21 paths): green.

## The maps, looked at (PNG, plus 20-24 px/m crops)

- Street strip: both rows continuous, backs 0.3+ apart, fronts about 1 m apart; galis read as lanes with patches and clotheslines at their mouths; lamps every ~22 m on both pavements, parked autos/scooters/bikes at 3.3-3.4, cycles at 4.4-4.6; tapri + paan cabin + tree east of the lon 0 gali, the peepal west of it.
- North: mandi across the pole; his building, the plot behind it, the site to its west (its back corner comes within about 1 m of the mandi's west stalls: tight but clear), water tower beyond; back-lane houses and trees fill both quarters; the park at lon 180. No bare stretch over 12 m except the 3.3 m strip behind each row (between 12.5 m and the lane at 15.8), which runs the whole way round, empty but for the gali mouths and lane lamps.
- South: garden below the pole road, villa above it, 4 houses on each arm of the cross street. Crowding: the villa's side walls are 1-2 m from the nearest cross-street houses; the garden's railing is 2 m from the road edge at the pole.

## Gotchas (numbers the contract should carry)

- Metres from the equator: kerb/doorsteps 5.4, row origins 9 (his building 10.4, tapri 7.6), row backs 12.5, back lane middle 17.2 (15.8..18.6), poles 44. A lap 176 m; at the backs 158.7 m.
- Quarter fill: each row quarter is 39.7 m at the backs; a building takes its drawn width (`WIDE`: a 7.1, b 6.1, c 8.05, d 5.2, e 7.6, f 7.2, g 7.7, h 8.1) + 0.3. `row()` warns in the console when a quarter is too full.
- Gali: item width 1.8 + 0.3 each side = 2.4 m at the backs, 2.8-3.0 at 9 m, ~3.2 at the kerb. Gali dress z = metres in from the kerb (5.4).
- Frames: GARDEN (-30 m, lon 0, gate +z north, r 10), PLAYGROUND (29.5 m, lon 180, gate +z south, r 8.5), MARKET (pole, +z to lon 90; slots every 4 m from -16 to 16, stalls at x +-4, gates z +-19.5), VILLA (-31.3 m, lon 180, +z north; walls x +-11.35, z +-10), SITE (25 m, lon -30, +z to the lane; yard x -7.3..6.9, z -7.2..4.5).
- Clothesline poles are 3.4 m apart as colliders: across a 3 m lane they must slant (the `gali()` maker does it), else they clash with the walls.
- The villa's side walls stand 0.25 m outside the front/back walls' ends: corners otherwise cross more than the test's 0.3 m joint slack on the curve.
- Ground shader: a `ROADS` entry with `kind` is a painted lane, without one it is asphalt with a kerb line; empty slots have width -1. ROADS[0] must stay the main street (people.js, traffic.js read it).
- Hand-placed things outside `row()` (street furniture, lane lamps, trees, back houses) are in lon or `mainN/mainS(metres)`: if a quarter's items change, re-run the test and look at the street crop.

## Needs from others

- cast: re-place `PEOPLE` for R 28 (the pavement walk is 4.9 m = 10.03 deg now; `WALK = 8.26` puts walkers in the lamps); then the "standing" test goes green.
- lead: CONTRACT 8.9 numbers above; DECISIONS line (Claude): back lanes are ring roads painted by the ground shader; galis slant their clotheslines.

## Checked (independent check, 2026-12-02)

- `npx vitest run`: 131 of 131 green. `tests/layout.test.js` is identical to HEAD (nothing weakened); `PENDING = []`, `ALLOW = []`, no KNOWN_FAILING, no `it.fails`, no skips.
- Brief items 1 to 11 found in `layout.js` (R 28; 10 galis, 5 a side, each dressed differently; both back lanes in `ROADS` with `at`/`kind` and in the shader; mandi 4.0 m slots, gates 19.5, 5 shut stalls, slates dealt per stall kind; site with fence and yard; plots; garden; villa compound; frames and `GALIS` exported). Row building names and plate numbers: a script found no duplicate board text; one duplicate kind + wall colour (back_1 and a cross house) was repainted.
- Shader GLSL read: uniform sizes (4 roads, `uRoadInfo` vec4[4]) agree with `ground.js`; two-argument `atan`, the ring test `asin(dot(n, normal)) * R - at`, and the asphalt kerb loop skipping rings are right. Not compiled or seen in a browser.
- Fixed: the four near-lane cross houses (sx_0, 2, 4, 6) reached 0.5 to 1.3 m into the back lane band: moved 1.35 to 1.75 m further along their arm. That left no room for the two far houses on the villa side (their corners hit the villa's side wall at any position that also clears the road), so those two were dropped: **six cross-street houses** now (the minimum the brief allows). The press shop on that arm was dropped with them (the north back lane already has the press-wallah).
- Fixed: lamps on the back lanes were up to 54 m apart (brief: 25 to 30 m): one added on each lane (lon 175 / 176); one lane lamp moved off a gali mouth.
- Measured with scripts: no solid in a lane band, gali corridor (only dressing against walls, and wall corners within 0.1 m of the painted edge), nothing on the main carriageway (test), no bare stretch over 8 m along either pavement at 7 m and 9 m. Doors of filler shells are closed (not enterable), so not checked; gates and enterable buildings have clear ground except the mandi gates' barricades (on purpose).
- Not checked: how it looks in a browser; the loose lamp, postbox or cycle that stands in front of a closed filler door (cosmetic).
