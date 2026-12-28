# Branches

**Owner rule (2026-12-25): at most 10 branches on GitHub and at most 10 in the local repository.** It replaces the decision of 2026-10-21 to keep every `backup/v*` branch. Every release has a tag, so an old version is always one `git checkout vX.Y.Z` away.

| Kept branch | Why |
|---|---|
| `main` | the project |
| the working branch of the open pull request | deleted after the merge |
| `backup/v0.225.0` | the newest version backup; replace it, do not add one |
| `experiment-omniroute` | PC labels without abbreviations, for the deferred layout work |
| `parked/bsc25-033-selfcoresge` | one card and its condition, waits for the scope of the card input |
| `wip/lane-k` | 24 commits of November that never reached `main` |
| `wip/card-images`, `wip/online-series` | shelved by the owner (card pictures, best of three online) |

Before a new branch goes over the limit, delete one whose commits are in `main` (`git merge-base --is-ancestor <branch> origin/main`). On 2026-12-25 about 165 branches were deleted on GitHub: all were in `main`, in a merged pull request or replaced by later work. Restore one with `git push origin <sha>:refs/heads/<name>`; commits that are not in `main` are in the owner's local archive `build/archive/`.

Deleted after their merge (all commits in `main`): 2026-12-26 `wip/cards-280`, `wip/ui-280-1`, `wip/auto-deck`, `wip/cards-281`.
2026-12-27 `wip/cards-283`.
2026-12-28 `feat/review-290` (34a221e1), `feat/cards-4541` (260c6450).
