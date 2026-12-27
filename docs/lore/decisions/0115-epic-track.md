# 0115 — Claude finishes whole epics

Status: Accepted
Date: 2026-12-27
Area: Process
Builds on: [0076](0076-version-control-and-ticketing.md) (the development loop), [0106](0106-self-merge-until-walkable.md) (the merge track)
Supersedes: [0106](0106-self-merge-until-walkable.md)

## Context
Under 0106, tickets with Postman or browser steps still went through the full loop: the developer walked each one, approved it and merged it. Batching five tickets at a time helped, but the developer was still the bottleneck between batches. The developer asked to work in epic-sized chunks: Claude finishes the epic, and the developer isn't needed for each ticket.

## Decision
- **One track: the epic track.** The developer assigns an epic (or a run of tickets). Claude builds every ticket in it, in build order, without stopping for the developer's walk or approval.
- **Still one ticket, one branch, one PR, one squash commit.** For each ticket Claude branches from an updated main, sets it In progress, implements it with tests, runs `nx affected`, **walks it itself** (Postman requests through the local API, browser steps through a headless browser or Playwright), records the walk in the PR's "How it was tested", completes the ticket, pushes, opens the PR assigned to the developer, squash merges once every required check is green, and pulls main before the next ticket. No stacks: each ticket merges before the next one starts.
- **Claude still stops** (and batches the questions) for design calls where canon is silent, new runtime dependencies, anything that needs the developer's accounts or dashboards (Render, Atlas, secrets), and PRs that change these process rules, which the developer merges. Work that isn't blocked carries on meanwhile.
- **Problems found along the way** (a bug outside the ticket, a flaky test) get a new ticket through a `ticketing` PR, which Claude merges on green like any other; Claude then fixes it in the epic or leaves it in Backlog and says so.
- **At the end of the epic** Claude reports what landed (PR links), anything skipped or blocked, open questions, and a short optional walk the developer can try.
- **The developer can pull any ticket or epic back** to the full loop ([development-loop](../../procedures/development-loop.md#the-full-loop)) by saying so, and can review merged PRs at any time.

## Alternatives considered
- **Keep the merge track plus batched walks (0106):** the developer's walk gated every five tickets.
- **One PR per epic:** breaks one ticket, one PR, one squash commit, and makes review and reverts harder.

## Consequences
- Epics finish without waiting on the developer; their attention goes to design calls and to whatever they choose to review.
- Branch protection still requires a PR and green checks for every merge.
- Walks are only as good as Claude's own checks, so test plans' manual steps must be done for real, not skipped, and the PR says how.
