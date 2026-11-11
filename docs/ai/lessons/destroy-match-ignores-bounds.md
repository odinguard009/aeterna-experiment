One line: in `DESTROY`, a `match` (or `ultimate: true`) makes the engine ignore the sibling bounds `bpLe` / `costLe`, so write the bound inside `match`; the worded check does not show this, only a behaviour test does.

Found 2026-11-11 in the Lane K sweep (batch 2). `{"do":"DESTROY","ultimate":true,"bpLe":20000}` destroyed a 25000 BP Ultimate and `{"do":"DESTROY","costLe":8,"match":{"hasBrave":true}}` would have taken a Cost 9 Brave Spirit: `DESTROY.cands` returns at the first branch that fits (`match`, then `bpRank`, `ultimate`, `nexus`, ...). Correct forms: `{"do":"DESTROY","match":{"type":"Ultimate","bpLe":20000}}` and `{"do":"DESTROY","match":{"hasBrave":true,"costLe":8}}` (tests KU-011, KU-012).

Rule for the sweep: `node tools/k_sweep_check.mjs` shows what the engine parsed and its wording, but the wording drops fields; every action shape that no complete card used before gets a behaviour test with a target inside and one outside the bound.
