# Upgrade plan (owner order 2026-11-11)

One line: the working file of the big upgrade run; plan, status, decisions, rule changes and lessons live here so the work survives a context reset. Continue from this file, not from memory.

## Authority (owner, 2026-11-11)
The owner lifted every working limit in `CLAUDE.md`, the memory and `docs/ai/*` except the ones about actions that cannot be undone (deleting data, force-push to `main`, spending money). Subagents, parallel work and rule changes are allowed; every rule change is listed under "Rule changes" below with its reason.

## Step zero: backup (done, verified)
- Source: `odinguard009/aeterna-experiment` `main` at `a6baa6094b38f908e0337687cffe67cca835d3bd`, version 0.229.0. CI run 42947250952 on that commit: success. `tools/session_start.sh` baseline loop: build ok, lint clean, 76 + 17 tests passed.
- The local clone was shallow (433 commits) and not sparse (`data/sources` present, 11 files); full history fetched (1,841 commits) before the push.
- Backup: branch `backup/pre-fable-v0.229.0-20261111` in `odinguard009/aeterna`, pushed in 24 fast-forward steps of 60 first-parent commits (one push of the whole history would have been a 736 MB pack; 1.2 GB of that is 1,211 versions of `index.html`). No existing branch was touched.
- Verified with a fresh `git clone --bare --depth 1 --branch backup/pre-fable-v0.229.0-20261111`: remote SHA `a6baa609...` equals local HEAD; `git ls-tree -r` lists 1,137 files on both sides and the two listings are identical (`diff` empty); `data/sources/` has its 11 files there.
- **Not done:** the tag `backup-pre-fable-v0.229.0`. Pushing a tag from this session type is refused (HTTP 403, the same refusal as creating a release by API). The branch is the backup; the owner can add the tag by hand if wanted.

## Rule changes
(none yet)

## Audit findings
(filled by phase 0)

## Plan and status
(filled after the audit)

## Lessons (one file each in `docs/ai/lessons/`, one line here)
