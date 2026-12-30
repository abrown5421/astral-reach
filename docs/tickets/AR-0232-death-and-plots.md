# AR-0232 — Death and assassination plots

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E23 Commander and succession |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0231](AR-0231-commander-record.md), [AR-0118](done/AR-0118-favor-core.md) |
| Canon | [0084](../lore/decisions/0084-succession-details.md) |
| Branch | `feat-ar-0232-death-and-plots` |
| PR | |

## Context

Commanders die of age, rare plots, or leading in person; never by random accident.

## Requirements

1. Death odds by age; assassination plots (more likely with low favor or harsh Conduct) arrive as warnings with counterplay; leading in person (opt-in bonus and risk).
2. Numbers are provisional entries in the tuning module tagged **Q110** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Plots always warn first.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
