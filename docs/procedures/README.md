# Procedures

The rules for developing Astral Reach: how work is ticketed, branched, committed, reviewed and merged. Decided in [0076](../lore/decisions/0076-version-control-and-ticketing.md); the workspace is set by [0075](../lore/decisions/0075-nx-monorepo.md).

| Doc | Covers |
|-----|--------|
| [development-loop.md](development-loop.md) | The step-by-step loop from ticket to merged code |
| [version-control.md](version-control.md) | Types, branch names, commit messages, hooks, rebasing |
| [pull-requests.md](pull-requests.md) | PR titles, descriptions, CI checks, review, merging, stacked PRs |
| [tickets.md](tickets.md) | Ticket numbering, format, epics, the board, Definition of Done |
| [releases.md](releases.md) | Version tags and the changelog |
| [writing-templates.md](writing-templates.md) | How to write text templates: tone, glossary terms, facts only, length, variants, dark events, player names |
| [visual-standard.md](visual-standard.md) | The Cold Steel visual standard: color tokens, typography roles, shape, motion, voice and accessibility |

## Docs layout

| Folder | Contents |
|--------|----------|
| [docs/lore/](../lore/README.md) | The game's canon: what the game is and how it works. Single source of truth. |
| [docs/tickets/](../tickets/README.md) | Ticket files and the board. |
| docs/procedures/ | These rules. |

## Phases

1. **Now:** finish the lore docs. No git yet.
2. **Then:** write all tickets, and scaffold the Nx workspace with the git hooks and CI.
3. **Initial commit:** `chore: initial-commit` straight to main (see [version-control](version-control.md#the-initial-commit)).
4. **From then on:** every change follows the [development loop](development-loop.md).

## Pending

- **PR description template:** to be designed; CI checks its sections once it exists.
- **Copilot review:** depends on what the free tier allows. Advisory either way, never a required check.
- **Repo visibility:** public is recommended (free branch protection and required checks, unlimited Actions minutes). Decided before GitHub is connected.
