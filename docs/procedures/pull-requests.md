# Pull requests

## One ticket, one PR

- Every PR services exactly one ticket, and its description matches that ticket.
- **The only exception:** `ticketing` PRs that add one-off tickets (bugs, extra functionality found later) carry no ticket number. The first full batch of tickets ships with the initial commit, not one PR at a time.
- A large ticket may be split into a [stack](#stacked-prs); every PR in the stack carries the same ticket number.

## Titles

```
<type>: ar-NNNN-<slug>
<type>: ar-NNNN-part-N-<slug>    (a PR in a stack)
ticketing: <slug>
```

Same rules as commit subjects ([version control](version-control.md#shared-rules)). The title becomes the squash commit on main, so the title rule and the commit rule are the same rule.

Pattern: `^((feat|fix|docs|chore|refactor|test|build|ci|perf): ar-[0-9]{4}(-part-[0-9]+)?(-[a-z0-9]+)+|ticketing: [a-z0-9]+(-[a-z0-9]+)*)$`

## Descriptions

- Kept in `.github/pull_request_template.md`. Sections: **Ticket** (`Ticket: [AR-NNNN](docs/tickets/done/AR-NNNN-slug.md)`, since the ticket is completed before the PR opens; or "None (ticketing)"), **What changed**, **How it was tested** (automated and manual: Postman or browser steps), **Frontend changes** (components changed, screenshots welcome, or "None"), and a checklist.
- The conventions check requires the first four sections and, for ticket PRs, the link to the matching ticket file (`tools/check-pr.mjs`).

## CI checks

All required before merging:

| Check | What it verifies |
|-------|------------------|
| **conventions** | Branch name, PR title, every commit subject in the PR, the template's required sections, and a ticket link that matches an existing ticket file (skipped for `ticketing` PRs) |
| **lint** | `nx affected -t lint`, including the module boundary rules ([0075](../lore/decisions/0075-nx-monorepo.md)) |
| **typecheck** | `nx affected -t typecheck` |
| **test** | `nx affected -t test` |
| **build** | `nx affected -t build` |

GitHub can't stop a PR from being opened, but a failing check blocks the merge.

## Review

1. **Automated review:** Copilot, if the free tier allows. Advisory, never required.
2. **Developer review:** read the diff until the implementation is understood; ask Claude to explain or change anything.
3. Approve, then merge.

## Merging

- **Squash merge only.** One commit per ticket on main.
- The branch is deleted after merge; Claude pulls main to confirm the code landed.

## Stacked PRs

For a ticket better delivered in several reviewable pieces.

```
main ← part-1 ← part-2 ← part-3
```

1. **Agree on the split** before starting. Each part is a coherent, reviewable step.
2. `part-1` targets main; each next part targets the part before it.
3. **Approve every part on its own diff first.** Each lower PR's diff grows as the ones above merge into it, so review happens before collapsing.
4. **Collapse top-down:** squash merge part-3 into part-2, then part-2 into part-1, then part-1 into main.
5. If a lower part changes during review, rebase the parts above it onto it.
6. The ticket is marked Done in the base PR (part-1), which lands last.
