# AR-0233 — Successor bank and Heir Designate

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E23 Commander and succession |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0231](AR-0231-commander-record.md), [AR-0064](done/AR-0064-template-engine.md) |
| Canon | [0084](../lore/decisions/0084-succession-details.md), [0081](../lore/decisions/0081-commander-style.md) |
| Branch | `feat-ar-0233-successor-bank-and-heir-designate` |
| PR | |

## Context

Candidates come from within the civilization; from 80 an Heir Designate can be named.

## Requirements

1. Authored archetypes filled with seeded candidates (25–55) from internal factions; bios.
2. A standing pool of 3 that refreshes; Heir Designate from age 80.
3. At least one candidate differs in Conduct by a band.
4. Numbers are provisional entries in the tuning module tagged **Q110** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Pools always offer a different band.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
