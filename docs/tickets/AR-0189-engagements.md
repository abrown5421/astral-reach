# AR-0189 — Engagements

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E18 Combat |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0187](AR-0187-battle-engine.md), [AR-0118](done/AR-0118-favor-core.md) |
| Canon | [0059](../lore/decisions/0059-combat.md), [0005](../lore/decisions/0005-shared-galaxy-pve.md), [0011](../lore/decisions/0011-home-world-and-hold-strength.md), [0050](../lore/decisions/0050-losing-the-vessel.md) |
| Branch | `feat-ar-0189-engagements` |
| PR | |

## Context

How battles start and end in a shared, asynchronous galaxy.

## Requirements

1. Battles start from an attack command, an encounter with hostile NPCs or Ferals, or standing orders; PVP needs war (E24) and the grace period.
2. Standing orders (defend, retreat) act while the Commander is offline.
3. Disabled ships can be captured or salvaged; the vessel is never destroyed; losses cost favor within the one-tier rule.
4. Attacking a much weaker civilization (3+ milestones below) costs favor (AR-0114).
5. Numbers are provisional entries in the tuning module tagged **Q90** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Battles start only by the rules.
- [ ] Standing orders act offline.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
