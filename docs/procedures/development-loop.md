# The development loop

One ticket, one branch, one PR, one squash commit on main. Repeat.

| # | Who | Step |
|---|-----|------|
| 1 | Developer | Assigns a ticket: "do AR-0042". |
| 2 | Claude | Reads the ticket and the canon it links. If canon is silent or conflicts, asks before coding. |
| 3 | Claude | Updates main (`git checkout main`, `git pull`) and creates the branch ([naming](version-control.md#branch-names)). |
| 4 | Claude | Sets the ticket's status to **In progress** and moves it on the board. |
| 5 | Claude | Implements the ticket with tests, commits under the [commit rules](version-control.md#commit-messages). Adds a scenario if the feature needs one ([0051](../lore/decisions/0051-dev-workflow-and-testing.md)); updates the Postman collection for API changes. Canon changes the ticket needs go in the same branch. |
| 6 | Claude | Runs lint, typecheck and tests locally (`nx affected`). |
| 7 | Claude | Reports what changed and **how to test it**: Postman requests for API work, browser steps for frontend work. Nothing is pushed yet. |
| 8 | Developer | Tests locally. Requests fixes (back to step 5) or approves. |
| 9 | Claude | Completes the ticket in the branch (`npm run ticket:done -- AR-NNNN --pr <number>`: status Done, moved to `docs/tickets/done/`), pushes, and opens the PR with the template ([pull requests](pull-requests.md)). |
| 10 | GitHub | CI runs the required checks; Copilot reviews if enabled. |
| 11 | Claude | Addresses review comments when asked, as new commits on the branch. |
| 12 | Developer | Reviews the diff until the implementation is understood, approves, and squash merges. |
| 13 | Claude | Checks out main, pulls, confirms the squash commit landed, deletes the local branch. |

## Standing rules for Claude
- Never push, open a PR or merge except at the steps above.
- Never push to main after the initial commit, never force-push main, never use `--no-verify`.
- Force-push only to the ticket's own branch, with `--force-with-lease`, after a rebase.
- Never commit secrets (`.env`, credentials).
- A large ticket may become a [stack of PRs](pull-requests.md#stacked-prs); agree on the split before starting.
