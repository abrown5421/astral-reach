# The development loop

One ticket, one branch, one PR, one squash commit on main. Repeat.

**The epic track** ([0115](../lore/decisions/0115-epic-track.md)) is the default: the developer assigns an epic and Claude finishes it, one ticket at a time, without waiting for the developer. The developer can move any ticket or epic to [the full loop](#the-full-loop) by saying so.

## The epic track

| # | Who | Step |
|---|-----|------|
| 1 | Developer | Assigns an epic (or a run of tickets): "do E05". |
| 2 | Claude | Takes the epic's tickets in build order. For each one, steps 3–10. |
| 3 | Claude | Reads the ticket and the canon it links. A design call where canon is silent, a new runtime dependency, or something that needs the developer's accounts (Render, Atlas, secrets) is noted for the developer, batched; work that isn't blocked carries on. |
| 4 | Claude | Updates main (`git checkout main`, `git pull`), creates the branch ([naming](version-control.md#branch-names)), sets the ticket **In progress** and moves it on the board. |
| 5 | Claude | Implements the ticket with tests, commits under the [commit rules](version-control.md#commit-messages). Adds a scenario if the feature needs one ([0051](../lore/decisions/0051-dev-workflow-and-testing.md)); updates the Postman collection for API changes. Canon changes the ticket needs go in the same branch. |
| 6 | Claude | Runs lint, typecheck, tests and build locally (`nx affected`). |
| 7 | Claude | **Walks the ticket itself**: the test plan's Postman requests against the local API, its browser steps in a headless browser or Playwright. The walk goes in the PR's "How it was tested". |
| 8 | Claude | Completes the ticket (`npm run ticket:done -- AR-NNNN --pr <number>`), pushes, opens the PR with the template ([pull requests](pull-requests.md)) and assigns the developer. |
| 9 | GitHub | CI runs the required checks. |
| 10 | Claude | Squash merges **only when every required check is green** (a red check is fixed on the branch first), pulls main, confirms the squash commit landed and deletes the branch. The next ticket starts from the new main: no stacks. |
| 11 | Claude | At the end of the epic, reports what landed (PR links), what was skipped or blocked and why, open questions, and a short walk the developer can try. |

Problems found along the way (a bug outside the ticket, a flaky test) get a new ticket through a `ticketing` PR, merged on green the same way.

## The full loop

For a ticket or epic the developer has pulled back:

| # | Who | Step |
|---|-----|------|
| 1 | Developer | Assigns a ticket: "do AR-0042 on the full loop". |
| 2–6 | Claude | As in the epic track, steps 3–6. If canon is silent or conflicts, asks before coding. |
| 7 | Claude | Reports what changed and **how to test it**: Postman requests for API work, browser steps for frontend work. Nothing is pushed yet. |
| 8 | Developer | Tests locally. Requests fixes (back to step 5) or approves. |
| 9 | Claude | Completes the ticket, pushes, and opens the PR with the template. |
| 10 | GitHub | CI runs the required checks; Copilot reviews if enabled. |
| 11 | Claude | Addresses review comments when asked, as new commits on the branch. |
| 12 | Developer | Reviews the diff, approves, and squash merges. |
| 13 | Claude | Checks out main, pulls, confirms the squash commit landed, deletes the local branch. |

## Standing rules for Claude
- Never push, open a PR or merge except at the steps above. Claude never merges a PR that changes these process rules, or one on the full loop.
- Never push to main after the initial commit, never force-push main, never use `--no-verify`.
- Force-push only to the ticket's own branch, with `--force-with-lease`, after a rebase.
- Never commit secrets (`.env`, credentials).
- A large ticket may become a [stack of PRs](pull-requests.md#stacked-prs); agree on the split before starting.
