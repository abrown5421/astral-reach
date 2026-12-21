# AR-0188 — Battle events and fog of war

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E18 Combat |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0187](AR-0187-battle-engine.md) |
| Canon | [0059](../lore/decisions/0059-combat.md), [0089](../lore/decisions/0089-forces-and-battle-log.md) |
| Branch | `feat-ar-0188-battle-events-and-fog` |
| PR | |

## Context

Every battle should produce a story; each side sees only what it can detect.

## Requirements

1. The emergent event list (0089) with odds driven by state (subsystem failures, routs, heroics, surrenders).
2. Fog of war per side from sensors and Recon.
3. Numbers are provisional entries in the tuning module tagged **Q90** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Events fire from state, deterministically.
- [ ] Each side's view respects its fog.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
