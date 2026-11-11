---
name: feedback-model-policy-claude
description: Owner 2026-11-11 (evening): Claude sessions use Opus 5.5 at high effort for ordinary work and Fable 5.2 as the advisor and for heavy work
metadata:
  type: feedback
---

Owner (2026-11-11, during the upgrade run): "mulai sekarang gunakan opus 5.5 high untuk pekerjaan biasa dan fable 5.2 untuk advisor dan pekerjaan berat." The owner changed the setting himself; Claude cannot switch its own model.

**Why:** Fable for everything used the usage limit too fast (the same day seven Fable subagents exhausted the 5-hour limit in minutes).
**How to apply:** ordinary work (card sweep batches, docs, tests, small fixes, releases) runs on Opus 5.5 high. Heavy work = engine design or a new subsystem, CPU search, a hard bug, a review before a risky release: ask the Fable advisor when the `advisor` tool is offered (one well-scoped call per decision, self-contained brief), or do that step in a Fable session. If the advisor tool is not in the tool list, say so once and continue with the session's model. Replaces "Sonnet 5.5 + Opus advisor" (2026-10-27) for Claude sessions; the DeepSeek note in feedback-model-policy.md is for DSH sessions only. Subagents stay forbidden (feedback-no-subagents.md); the advisor is not a subagent.
