---
name: feedback-no-subagents
description: Owner 2026-11-11: subagents are forbidden on Aeterna - do all work in the main session, never call the Agent tool or resume earlier agents
metadata:
  type: feedback
---

Owner (2026-11-11, during the big upgrade run): "Saya larang anda menggunakan subagen." Do not use subagents on Aeterna: no Agent tool calls, no parallel worker/audit/verifier agents, no resuming agents that were started earlier. This overrides the same-day order that had allowed parallel subagents.

**Why:** seven parallel agents (3 audits + 4 Lane K workers) used up the 5-hour usage limit within minutes and all failed with HTTP 429 before producing anything; the owner stopped it.
**How to apply:** do audits, card work, verification and reviews serially in the main session. Independent checks are done by me with a tool (card_verify.py, tests, a second read of text vs JSON), not by a fresh agent. Long runs still go to GitHub Actions. If a skill or doc says "use a subagent", do the step inline instead.
