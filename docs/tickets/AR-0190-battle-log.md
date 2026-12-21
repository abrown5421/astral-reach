# AR-0190 — Battle Log

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E18 Combat |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0187](AR-0187-battle-engine.md), [AR-0188](AR-0188-battle-events-and-fog.md) |
| Canon | [0089](../lore/decisions/0089-forces-and-battle-log.md) |
| Branch | `feat-ar-0190-battle-log` |
| PR | |

## Context

The battle record is renderer-neutral so a 3D viewer could be added later.

## Requirements

1. A versioned Battle Log: units, positions over time, events, outcomes.
2. Per-side filtering by fog of war.
3. Stored once per battle; listed in each participant's history.
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Logs replay the battle exactly.
- [ ] Each side sees only its filtered log.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
