# AR-0198 — Survivors and the choice

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E19 The derelict |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0197](AR-0197-boarding-and-salvage.md), [AR-0118](done/AR-0118-favor-core.md) |
| Canon | [0057](../lore/decisions/0057-the-arrival-derelict.md), [0058](../lore/decisions/0058-derelict-choice-consequences.md) |
| Branch | `feat-ar-0198-survivors-and-the-choice` |
| PR | |

## Context

Every derelict has survivors in failing pods; the player decides their fate and the ship's.

## Requirements

1. Save (costs rescue time plus food or NT-7; earns favor and people) or abandon.
2. Leave the hulk (others can rediscover it; A.R.I. may learn later and lower favor, a seeded hidden timer) or self-destruct it (debris only).
3. No clock on the pods.
4. The beacon reveal story beat.
5. Numbers are provisional entries in the tuning module tagged **Q89** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Choices apply their costs and effects.
- [ ] A.R.I. may learn of a left hulk.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
