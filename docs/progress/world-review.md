# World review, 12 December 2026

**Done locally.** The original GitHub main commit is 08f0fc85bd19758a31b426116564262c9de713fb. The preview uses local changes. No deployment or new remote branch.

## Brief

Make the neighbourhood feel closer and more lived in, fix the villa and construction site, and give the cat food interactions and the cast more character. Preserve the existing overnight setting, illustrated models and controls.

## Done

- Replaced two empty plots with houses and placed 16 compact, enterable homes, three on the main street and 13 across the back lanes. The two new designs include divans, rugs, wall art, rooftop pots, laundry, a tank or a dish. Ten galis now measure 2.27 to 2.47 m across at the row centre. Repositioned trees, washing lines and dogs to match the new street edges.
- Kept three of the nine milk cycles. Tip one, approach the white puddle and press E for Drink milk. The cat looks down and the puddle shrinks over 0.9 s. Start over restores the cycles. An elevated hit on a passer-by can no longer suspend milk in mid-air.
- Added eight market sellers covering the open counters and carts. Look for the blue Fish Stop board on the east row of the weekly mandi between snacks and cloth. Press E to steal one fish, carry it through a doorway if desired and press E again to eat. The seller restocks after 25 seconds. Start over puts a carried fish back.
- Restored the villa's sliding wall and posts when viewed from the balcony. Raised the pool surface clear of the curved ground and matched its collision plane, edging and ladder. The shallow surface still supports the cat.
- Rebuilt the construction stair with 18 treads, a continuous walkable slope, a clear landing and headroom. The hoist still reaches all three levels. Moved the worker clear of the route and hid the upstairs worker whenever the cutaway hides his floor.
- Corrected the reversed bench, inward-facing tea stall chairs and a narrow chair collider that made the chair fall over. Matched seated hips to the bench and grounded dogs by the sand, bench and lanes.
- Changed the camera to follow the cat through a 0.62 s doorway transition. The direction of held movement keys survives a doorway crossing. A steeper angle keeps the site gate and balcony planter out of the centre of view.
- Rewrote the opening, cat thoughts, 41 neighbours and seven dog reactions. Each person and dog gets at least three short lines. The seller reacts to repeated theft, the watchman covers for the cat after a fish meal and the milkman notices its whiskers. Start over clears their memory. These are on-screen lines with the existing sound effects.
- Additional fixes from playtesting include a floating house number, a flickering AC sill, clipped or overlapping replies and an Eat fish prompt hidden by a cat thought.

## Verification

- npm test passed 193 tests in 19 files. Tests include walking the real construction collision model up and down without jumping, reversing a camera transition, consuming and resetting milk and fish, cast dialogue, layout and content checks.
- npm run build succeeded. Vite reported a 5.12 MB main JS chunk, about 1.89 MB gzipped. The production preview loaded the title and apartment intro without console errors.
- The radius 28 model check passed on filler_i, filler_j, stall_fish, site_frame, villa, villa_pool and plastic_chair. No flagged gaps, floating pieces, door problems or coplanar faces. git diff --check passed.
- Local browser checks used temporary waypoints and a simulated cycle tip. Checked drinking, eating, carrying fish into another room, the seller and watchman responses, a new doorway, the stair landing, the lane dog and the villa deck and pool. Checked the corrected speech edges at 552 px width. The waypoint helpers are absent from the production build.
- The attached WebP images were unavailable for comparison. Checks used the running scene, models and collision tests. This was a targeted review, not an exhaustive traversal of every route.

## Next

Profile the first load and frame rate on a lower-end phone. Test a longer walking route through the densest lanes and the upper construction level. Keep the pre-edit commit available when publishing.

## Gotchas

The three new GLBs and src/game/fish.js must ship with the modified files. Model generation uses Blender 5.2. Blender -Y corresponds to local +Z in the game. The preview can be restarted with npm run preview -- --host 127.0.0.1 --port 5173 after building.

## Follow-up, 12 December 2026

**Done and checked locally.** The following replaces the earlier water, lane and lift behaviour.

- The follow camera used to test nearby rendered meshes five times a frame. It now uses one central mesh check and five physics rays. A post intersecting the view fades independently, without changing the distance to the cat. The walker still collides with it and walls beyond it still limit the camera.
- The construction lift was outside the slab room boxes. Each stop now extends the interior camera through the cage. It looks past the column through the open side, matching the vertical travel of the apartment and construction lifts. The top floor remains reachable. The fresh build showed the same 12.76 m camera distance midway through the first ascent and at arrival.
- Fixed both chair rows at the dining and pergola tables, turned the deck chairs and pointed the two loungers at the pool. Checked the existing tapri pair faces inward. The villa has four broad approach steps and 20 indoor treads with a wider opening and rail. Extended the cutaway over the stairs and front approach.
- The pool has animated transparent water over a submerged floor, with drifting highlights, splash audio when sound is on, spreading ripples and slower movement. The cat wades in about 15 cm of water. A slow walk between loungers initially snagged on the step. Added sloping collision under both long-side entries and verified crossing without a jump.
- Removed the fish seller's count from both the greeting and theft response. His first reaction is now "Arre, meri machhli! Pakdo usko!"
- Seven galis remain, between buildings. Removed alley props and cracked paving on the milk booth, playground, garden and villa approaches. Relocated one alley away from a vacant tree plot and changed the two back roads to paving. The delivery rider still has a clear garden approach.
- npm test passed 200 tests across 20 files. Added coverage for pole versus wall clearance, lift zones, vertical camera tracking, pool entry and exit, water reactions, alley boundaries and wider villa stairs. The old rail test now checks the real guard position and height above the ground. The layout test caught a lounger clipping an agave, corrected before release.
- The four regenerated models passed the radius 28 model checker. Production build passed with the large chunk warning still present. Tested the running game using temporary local waypoints, then opened the normal production build with ?skip. No console errors observed. The three new WebP attachments could not be decoded. No production deployment or remote write.

**Next** Profile slower hardware. The visual checks cover the reported routes, not a frame-rate benchmark on other devices.

## 12 December 2026 · Construction elevator camera

The earlier angled lift view could still zoom in. The camera now looks straight down at the gate and inside the cage. The overhead bar and pulley hide to keep the cat visible. Walking away restores the ordinary construction view and both pieces of the model. The apartment lift is unchanged.

In a local browser run from ground to first to second and back through both stops, the camera stayed 12.800 m from the cat with a 26° field of view. The minimum alignment with the downward axis was 1.000000 across the ride frames. Walking left out of the cage restored the usual view. The temporary measurement display was confined to the test server.

The rotated-site camera regression test covers the gate, floor stops, travel, movement directions and exit. All 200 tests, the model check and the production build passed. The existing bundle size warning remains. Local preview only.

## 12 December 2026 · Apartment entrance

Removed the freestanding chai arrow and its collision outside the apartment. The tea stall and its sign remain. All 200 tests and the production build passed.

## 12 December 2026 · Angled elevator view and Mitti

Replaced the straight-down view with the regular angled construction floor camera. The regression test compares the complete camera offset and direction through both ride directions with the slab view. Checked the ascent in game. Moved Mitti outside the yard onto the edge of the lane and confirmed ground contact, fence clearance and the Sniff response in game.
