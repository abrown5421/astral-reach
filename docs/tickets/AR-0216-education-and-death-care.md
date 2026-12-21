# AR-0216 — Education and death care

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E21 Colonies and structures |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0215](AR-0215-needs-and-coverage.md) |
| Canon | [0070](../lore/decisions/0070-colony-simulation.md) |
| Branch | `feat-ar-0216-education-and-death-care` |
| PR | |

## Context

Education levels and how the dead are honored.

## Requirements

1. Education levels feeding jobs and the Academy.
2. Death care choices (burial, cremation, bio-reclamation, remembrance) with land use and favor effects; first death care structure creates the Remembrance.
3. Numbers are provisional entries in the tuning module tagged **Q99** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Choices apply their effects.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
