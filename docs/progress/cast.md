# cast (wave 3, second wave)

State: DONE

Brief: `docs/progress/_wave3.md`, "## cast". Owns `src/content/people.js`, `dogs.js`, `details.js`, `thoughts.js`.

## Done

- `people.js`: 33 people, all re-placed for R 28 (pavement walk `W` = 4.9 m, back lanes 17.2 m). Helpers: `near(id, x, z, turn)` = a spot in a placement's own frame as open ground (so the layout test checks it), `seat(id)` = on a bench at x +0.4 (the cat's perch is at -0.5), `along(lat, a, b, 12)` stops along a circle of latitude, `lap(lat)` right round. Frames and lons come from `layout.js` (`MARKET`, `GARDEN`, `GALIS`, `LAYOUT` ids), no repeated numbers.
  - New: halwai (n_sweets stool, `shoo`, `near: 3.2`), annapurna_man (dozing on his stool), mazdoor (`helmet`, `vest`, `item_tasla`, spawn_worker_0), mistri (squatting at spawn_worker_1, first floor), sabzi_amma (squat), phal_wala (asleep on the sacks), choodi_wali, late_shopper and palledar (walk the market street), sweeper now holds `item_broom`, villa_guard, clothes_didi (gali_ne), charpai_dada (asleep on the gali_home_w charpai), swing_kid, press_wala (back_1 doorway), jogger (north pavement lap), chowkidar (`item_stick`, northern back lane lap, "Jaagte raho!"), doodhwala (southern back lane lap), delivery_boy (south pavement -> gali_se -> lane -> gali_s0 loop), old_lady (her door at s_b1_08 to the mandir steps and back).
  - auntie_bag crosses at lon -8.5 and -29.5 (clear of the covered car). chaiwala y 0.12 (the tapri plinth); chai_man moved off the tapri stool to x 0.1.
- `dogs.js`: 7 dogs: kaalu (gali_n180), bhoori (gali_sw), sheru (gali_home_e), chhotu (under the tapri bench), mitti (on site_sand), raja (mandi sacks), moti (by bench_watch). Each its own coat and lines.
- `details.js`: `milk`, `hoist_0..2` (lift), `dkcc` card (Claude's draft copy, link https://dkcc-pvt-ltd.netlify.app/), `pool` (thought).
- `thoughts.js`: `pool`, `milk`, `hoist_first`, `villa_first`, `perch_first`.
- Tests: `npx vitest run` 131/131 green (layout "standing" check green). Maps drawn (`node tools/map.mjs --png`) and looked at: north and south laps sit on the pavement and lane, the delivery loop runs up the galis' middles, auntie's crossings are clear of the car.

## Next

- Nothing in my files.

## Gotchas

- Placement-relative people (`at.placement`) are NOT checked by the layout test; they are checked by hand against GLB colliders: filler_f stool spawn (2.95, 0.605, 2.95) -> feet (2.95, 0.16, 3.3); site spawns; swing seat top 0.5 at x +-0.65 -> child feet y 0.22; tapri bench col x 1.85..2.25.
- `charpai_dada` sits on the charpai's lane side (local z -0.87, checked: lon -15.31 vs gali middle -15.2).
- If layout renames `stall_*`/market slots, the market people use `put(MARKET, x, slot)`: east row x +4.5, west row x -4.5 behind the stalls.

## Needs from others

- layout: a `plastic_chair` outside the villa gate (about `put(VILLA, -2.75, 10.8)`), then `villa_guard` can sit (`pose: 'sit'`, feet 0.42 in front of it). He stands for now.
- camera/flow (`src/game/flow.js`): say `think('hoist_first', true)` on the first hoist ride (it says `lift_first` for every lift now), `think('villa_first', true)` the first time `buildings.current` is the villa; props (`src/game/props.js`): `think`-equivalent `perch_first` once on the first perch (needs a way to reach flow's `think`, e.g. an event).

## Checked (independent check, 2026-12-02)

- `npx vitest run`: 131 of 131 green, including the layout "standing" test. 33 people (the lookKey test passes), 7 dogs, every brief person is present (halwai with `shoo` and `near 3.2`, two site workers with `helmet`/`vest`, `item_tasla`, squatting mistri on the first floor, mandi people, sweeper with `item_broom`, villa guard, clothes didi, charpai sleeper, swing child, press-wallah, jogger, chowkidar with `item_stick`, doodhwala, delivery loop, old woman to the mandir).
- Walks: points are at most about 12 m apart; the laps follow the pavement (4.9 m) and the lane (17.2 m); the test finds nobody inside a solid. The three dogs in galis lie within 0.6 m of their gali's middle line.
- Fixed: three people had only two lines (market_didi, market_bhabhi, snack_seller): each has a third now.
- Rule 4: no phone number or WhatsApp link in `src`. `dkcc` card links to https://dkcc-pvt-ltd.netlify.app/ and says it is Claude's draft. `signs.js` has `dkcc`, `site`, `hoist`, `qr_f`, `menu_f` (scribble lines); `details.js` has `dkcc`, `hoist_0..2`, `pool`, `milk`; `thoughts.js` has `pool`, `milk`, `hoist_first`, `villa_first`, `perch_first`.
- Still open (others own the code): `think('hoist_first')`, `think('villa_first')`, `perch_first` are not wired by flow/props; `villa_guard` still stands (no chair placed by layout). People tied to a placement (halwai, mazdoor, mistri, swing child, dogs on tapri/sand) were checked only against the GLB spawn numbers, not in a browser.
