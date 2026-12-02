# ground (wave 3)

State: DONE

Brief: the section "## ground" in `docs/progress/_wave3.md`. Owns `src/render/toon.js`, `src/render/ground.js`, `src/render/signs.js`, `src/audio/audio.js`.

## Done

- Ground: `MAX_DISCS` 16, `MAX_PATHS` 40; kinds `gali` 5, `dirt` 6, `lawn` 7, `stone` 8 in `toon.js` `patchColor`; `ground.js` knows them and leaves out a patch of an unknown kind. Empty slots are now all-zero `Vector4`s (the default w of 1 read as kind 1 and broke the shader's early `break`; the test caught it).
- Signs: `{ scribble: true, size, color }` lines, `spec.qr` (17x17 made-up code, three eyes, lines split above/below), seeded from node name + line texts. `createScreen` sizes a tall sign's canvas tall (width along the node's own X).
- Sounds: `rustle`, `woof`, `whine`, `splash`, `clatter`, `thud`, `hoist`, `shoo`; five meows (`MEOWS`: chirp, plaintive, question, grumpy with growl, double) picked by `pickOther` (never the same twice), peaks 0.28-0.34 (old 0.1). Every sound's envelopes sum to <= 0.6; master 0.7, ambience 0.06. `play` debounces the same name (0.05 s, meow 0.3 s).
- `tests/ground.test.js` (11 tests) green; full `npx vitest run` green (68).
- GLSL re-read: helpers in scope, uniform array sizes match, no new varyings. Not seen in a browser (task may not run one).

## Next

Nothing. The layout task (second wave) adds ring roads (`ROADS` `at`/`kind`) to the shader's road test; that is theirs.

## Gotchas

- How to use each kind in `PATCHES`: path `{ from, to, width, kind: 'gali' | 'dirt' | ... }`, disc `{ at, radius, kind: 'dirt' | 'lawn' | 'stone' | ... }`. Every kind works as either.
- The loops in the ground shader only find the top patch and `break` at the first empty slot; the patch is painted once after them. `ground.js` must keep the slots filled from the front (`drawable()` does) and empty slots must be all zeros.
- `gali` draws its drain only on a path: along its right-hand edge walking `from` -> `to`. Swap the ends to move it to the other side. Slabs and lawn stripes lie along the path's direction; on a disc they lie east-west.
- `qr: true`: half the lines (rounded up) go above the code, the rest below. A scribble line takes `size` like text; its `text` is ignored.
- Same sign name + same line texts = same scribble and code. Two copies of a sign with the same name look identical; give the copy its own name to differ.

## Checked

Independent check: read the full diff of toon.js, ground.js, signs.js, audio.js; reran `tests/ground.test.js` (11) and the full suite (68), green. Verified by reading: GLSL helpers (`hash`, `noise`, `uRadius`, `cameraPosition`) are in scope, no reserved-word identifiers, uniform sizes follow MAX_DISCS/MAX_PATHS, empty slots all zero, path "right side" sign matches cross(pb, pa), nothing assumes R = 34 (all use `uRadius`), `createScreen` change fits `lib.plane` (width along X) and the monitor. Meows are five, no repeat, debounce per name. Fixed nothing. Open: shader not compiled and sounds not heard (no browser allowed).
