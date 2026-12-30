# AR-0106 — Department heads

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E10 Departments |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0101](done/AR-0101-departments-and-starting-part.md), [AR-0064](done/AR-0064-template-engine.md) |
| Canon | [0055](../lore/decisions/0055-department-mechanics.md) (46c), [0097](../lore/decisions/0097-department-details.md) (D3), [0035](../lore/decisions/0035-ai-characterization.md) |
| Branch | `feat-ar-0106-department-heads` |
| PR | |

## Context

Each department has a head with a benefit and a drawback. Heads age, retire or die; the Commander chooses a replacement from 3 crew candidates.

## Requirements

1. A trait list for heads: each trait has a benefit and a drawback affecting speed, quality or risk (data, so it can grow).
2. Seeded heads at the start; each has an age that advances with game time.
3. Retirement and death as timers with odds rising with age (tuning).
4. On a vacancy: three seeded crew candidates and a **Deputy** runs the department (D3) until the Commander chooses with a `ChooseHead` command. The game never chooses.
5. A **head-bio** text type (description tier) with templates written to the guide (AR-0067).
6. Events for retirement, death and appointment.
7. Numbers are provisional entries in the tuning module tagged **Q118** (AR-0004).
8. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Heads age and eventually retire or die.
- [ ] A vacancy offers three candidates and installs a Deputy.
- [ ] The Deputy has no traits.
- [ ] Bios render from templates.

## Test plan

**Automated:**
- Sim tests across long time gaps.
- Template fixture tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Commander succession (E23).

## Notes

Head traits should be readable at a glance: one clear benefit, one clear drawback.
