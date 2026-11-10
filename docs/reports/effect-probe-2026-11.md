# Effect probe and CPU strength, 2026-11-10 (v0.227.1)

Tool: `node tools/effect_probe.mjs --sweeps 3 --format eternal [--cpu]`. Decks hold only cards with the engine flag `implemented` (complete).

## Findings
- 0 complete cards threw an exception.
- Fixed 4 crashes: "Undepleted spirit" invariant (seeds 70048, 70182, 70398, 70474, 70524; three effects emitted a board view before `checkDepletion`), `fxMatch` with string `family` (70078), `cpuLevelUp` out of range (70526). Replay tests: `tests/unit/effect_probe_fixes.test.mjs`.
- 23 cards (fuzz run) and 3 (CPU run) always "did nothing". Most are plausibly conditional, or the fingerprint does not see the change (curses, BP flags). None is proven wrong, so no card was downgraded.
- Coverage is limited: 1459 (fuzz) and 2039 (CPU) cards never ran because they were never drawn. Absence of findings is not proof of correctness.

## CPU (smart seat vs legacy, 500 matches each)
| Format | Win rate |
|---|---|
| Standard | 51.0% |
| Eternal | 59.4% |
Ablations (attack, guard, block off): 50.6%, 51.4%, 49.8%, i.e. within noise (about ±2.2%). The level-up flip bonus has no measurable effect.

## Not done
Board evaluator, replay lookahead and self-play tuning (1000+ matches per candidate): not built. Replay without a state clone is estimated at 2-3 s per match (estimate, not measured). The 60% target stays open in Standard.
