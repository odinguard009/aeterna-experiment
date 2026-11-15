# Security

## Reporting a problem
Please do not open a public issue for a security problem (a leaked key, a way to run code through a deck file or a
shared link, a workflow that can be abused). Use **Security -> Report a vulnerability** on this repository (a private
advisory only the owner can read). Ordinary bugs go through the in-game **Report A Bug** form or the issue tracker.

## Who can change the code
Only the repository owner (and Claude Code working under the owner's account) pushes to `main`. Everyone else can read
and fork; their changes arrive only as pull requests the owner reviews. The game holds no server, accounts or keys:
decks, settings and imported images stay in the player's browser.

## Repository settings (admin-only, set by the owner on GitHub)
These cannot be set from a file in the repo. Status is not checked automatically.

| Where | Setting | Why |
|---|---|---|
| Settings -> Rules -> Rulesets -> New branch ruleset | Target `main`; restrict deletions; block force pushes; restrict updates with the owner in the bypass list | only the owner changes `main` |
| Settings -> Collaborators | no other writers | write access stays with the owner |
| Settings -> Actions -> General | "Require approval for all outside collaborators" for fork pull request workflows; workflow permissions "Read repository contents" | a fork PR cannot run workflows unasked or use a write token |
| Settings -> Code security | Secret scanning + push protection on; Dependabot alerts on | a pasted key is blocked or reported |
| Settings -> Code security | Private vulnerability reporting on | enables the report button above |

Workflows that do not push declare `permissions: contents: read`; the few that write (release, data refresh,
issue comments) name only the scope they need.
