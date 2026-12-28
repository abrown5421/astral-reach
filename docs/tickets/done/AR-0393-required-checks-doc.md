# AR-0393 — Required checks in the procedures

| Field | Value |
|-------|-------|
| Type | docs |
| Epic | E04 Dev tools |
| Status | Done |
| Size | S |
| Depends on | [AR-0062](AR-0062-playwright-harness.md) |
| Canon | [0076](../../lore/decisions/0076-version-control-and-ticketing.md) |
| Branch | `docs-ar-0393-required-checks-doc` |
| PR | [#105](https://github.com/abrown5421/astral-reach/pull/105) |

## Context

On 2026-12-28 the developer approved adding `e2e` to the `protect-main` ruleset's required checks, and it was added. The version-control procedure still lists the old five.

## Requirements

1. `docs/procedures/version-control.md` lists the required checks as conventions, lint, typecheck, test, build and e2e.

## Acceptance criteria

- [x] The procedure matches the ruleset.

## Test plan

**Manual:**
- Compare the list with the ruleset on GitHub.

## Out of scope

- Other process changes.

## Notes

This changes a process document, so the developer merges it.

Built with: The version-control procedure lists e2e among main's required checks, matching the protect-main ruleset (added 2026-12-28 with the developer's approval).
