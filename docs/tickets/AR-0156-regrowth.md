# AR-0156 — Regrowth

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E15 Mining, refining and materials |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0155](done/AR-0155-extraction.md) |
| Canon | [0073](../lore/decisions/0073-regrowth.md), [0062](../lore/decisions/0062-no-win-audit-floors.md) |
| Branch | `feat-ar-0156-regrowth` |
| PR | |

## Context

Deposits regrow over time; rarer materials regrow more slowly; nothing regrows below its floor.

## Requirements

1. Closed-form regrowth per deposit by category and rarity (minerals expose new face, volatiles replenish, biological grows slower when depleted, invented materials follow their own physics, Nutrillium ore regrows unexplained).
2. Stripping speeds extraction but slows regrowth; regrowth floors always hold (rule 11).
3. Stored state is only the last extraction and its time.
4. Numbers are provisional entries in the tuning module tagged **Q103** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Regrowth is exact across catch-up.
- [ ] Floors hold.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
