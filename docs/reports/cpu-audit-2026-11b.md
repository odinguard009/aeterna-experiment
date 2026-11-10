# CPU plan (task I) - status 2026-11-10: NOT implemented

Honest status: I1-I7 were not started in the one-shot quality run.

Why: the beam search of I2 needs a copy of the match state to play candidate Main Step actions on, using the real engine. The engine has no state-clone primitive (state `G` holds closures, async effect handlers and a recorded input log; `boardSnapshot` is a read view, not a restorable state). A search that re-plays a recorded input list from the seed is possible (the replay path) but costs O(turn length) per candidate and was not measured. The 200-match benches per format (I7) also need hours of CPU.

Open design (for a dedicated session):
1. Add `cloneMatch()` through the replay path (seed + inputs so far) and measure its cost per candidate on the phone profile.
2. a new CPU-plan source file: depth-limited beam over summon/cast/attack orders, time-bounded (300 ms), best-so-far fallback, `G.smart`-gated so replays and Easy stay unchanged.
3. Bench with `tools/cpu_smart_bench.mjs` (200 matches per format, both seats) against legacy and smart v0.225.0.

Existing evidence: `docs/reports/cpu-smart-bench.md` (v0.225.0 smart vs legacy: 54% Standard, 58.5% Eternal).

## Follow-up 2026-11-10 (v0.227.0)
No lookahead built: G holds closures and async handlers, so there is no cheap state clone; each rule of 09b-cpu-smart gives about 2-5 0x0p+0nd a 200-match bench has +-3.5% noise. Win rate stays 54% Standard / 58.5% Eternal; the 60% target is open and needs its own design session (clone-free evaluator on the board snapshot).
