# tools (wave 3)

State: DONE

Brief: `docs/progress/_wave3.md`, section "tools". Owns `tools/map.mjs`, `tools/lint_models.mjs`, `tests/layout.test.js`, `docs/progress/tools.md`, `docs/progress/lint.md`.

## Done

- `tools/lint_models.mjs [names] [--radius 28] [--json|--md]`: floaters, feet, gaps under skirts, z-fighting, unreachable doors, counts. Run over all 62 models; `docs/progress/lint.md` written (grouped by build script, worst first; top findings eye-checked, the mandir slippers are in it). Regenerate: `node tools/lint_models.mjs --md`, then keep the hand-written "Confirmed by eye" header of lint.md (it is not generated).
- `tools/map.mjs`: writes `tools/blender/out/map-north.svg`, `map-south.svg`, `map-street.svg` (footprints from GLB drawn bounds, solid colliders outlined, roads incl. future `at`/`kind`, PATCHES, people, dogs, walk paths). Works for any `PLANET_RADIUS`. Exports geometry helpers the test uses. NOT looked at as pictures (no SVG rasteriser here and no browser allowed): checked numerically (no NaN, footprints have right sizes).
- `tests/layout.test.js`: ids unique, GLB per asset (`PENDING` empty), solid-footprint overlap, carriageway, PATCHES limits (16 discs, 40 paths), cast not inside solids. 6 pass + 1 expected fail.

## Gotchas

- KNOWN_FAILING = `{ overlap: true }` at the top of the test: the present layout has `car x pole`, `cycle_0 x cycle_1`, `arrow_garden x lamp_s_0` (the owner's arrow in a lamp). It runs as `it.fails`; the layout task fixes the town, sets it to `{}` (vitest will say so when it starts passing). `LAYOUT_STRICT=1 npx vitest run tests/layout.test.js` shows the real list.
- Footprints = `col_` boxes above 0.35 m, knockable bodies included. Fence-like rails and gates may cross by 0.3 m at joints (CHAIN/GATE sets in the test).
- Carriageway: vehicles are checked by their centre (>= 3.3 m); everything else by its nearest collider corner (>= 3.4 m). Cones have no collider so pass.
- Linter false alarms: thin hanging bits (garland tassels on `mandi_gate`, mirrors on `car_c`) show as floaters; undersides below 0.6 m are not reported as z-fights. `room` (inside `home`) is checked against the parent's floors.
- Models not built yet (dog, villa*, site*, gali*) are not in lint.md: rerun it when they land. `node tools/map.mjs` prints "no GLB yet for: ..." for missing assets (pink dots).

## Needs from others

- Layout task: fix the three overlaps, empty `KNOWN_FAILING`, own `PENDING`/`ALLOW`.

## Checked

- Reran `npx vitest run tests/layout.test.js`: 6 pass, 1 expected fail (overlap), as reported.
- `node tools/lint_models.mjs mandir` (R 28 and 34, `--json`): the slippers show as floaters (0.176 to 0.189 m at R 28, 0.15 at R 34, matching d^2/2R), so radius is a parameter, not hardcoded.
- `node tools/map.mjs` writes the three SVGs, no NaN. Read the test: all six brief checks are present.
- Fixed nothing. Open: SVGs not viewed as pictures; dog/villa/site/gali models not yet linted.
