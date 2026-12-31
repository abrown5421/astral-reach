# AR-0308 — Genetics unlock and samples

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E32 Genetics |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0113](done/AR-0113-unlock-registry.md), [AR-0166](done/AR-0166-hunting.md) |
| Canon | [0063](../lore/decisions/0063-genetics.md) |
| Branch | `feat-ar-0308-genetics-unlock-and-samples` |
| PR | |

## Context

Genetics unlocks at a milestone once a sample is collected.

## Requirements

1. Unlock rule; sample collection from hunting, surveys and trade.
2. Numbers are provisional entries in the tuning module tagged **Q94** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Unlock follows the rule.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
