# Desktop bug review, 2026-12-12

Done: verified GitHub main at 08f0fc8 before editing. Fixed keyboard activation, stale input after focus loss, paired Shift keys, narrow hint layout and boot failure recovery. Tested Begin, room interaction, Escape, Start over and simulated a rejected boot followed by a successful retry. 188 tests and production build passed.
Next: profile first load on a slower connection and play through the outdoor areas.
Gotchas: local edits only. The retry handles boot rejection after the entry module loads. Missing optional models still follow the existing skip policy.
