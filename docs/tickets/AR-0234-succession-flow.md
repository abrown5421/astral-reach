# AR-0234 — Succession

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E23 Commander and succession |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0233](AR-0233-successor-bank-and-heir-designate.md), [AR-0232](AR-0232-death-and-plots.md), [AR-0121](done/AR-0121-internal-factions.md) |
| Canon | [0084](../lore/decisions/0084-succession-details.md), [0015](../lore/decisions/0015-succession-of-command.md), [0019](../lore/decisions/0019-commander-death-and-successors.md) |
| Branch | `feat-ar-0234-succession-flow` |
| PR | |

## Context

When a Commander dies, a successor takes over; offline deaths wait for the player.

## Requirements

1. Death while offline: an Interregnum until the player chooses (Heir Designate takes over automatically).
2. Succession dip (≤ one tier, can't open a Crisis); Unproven candidates under 30; faction favor shifts; milestones and artifacts carry over.
3. Numbers are provisional entries in the tuning module tagged **Q110** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Succession never opens a Collapse Crisis.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
