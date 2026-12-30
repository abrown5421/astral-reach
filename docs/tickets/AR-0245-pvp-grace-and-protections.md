# AR-0245 — PVP grace period and protections

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E24 Encounters and diplomacy |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0244](AR-0244-war-declaration.md), [AR-0114](done/AR-0114-milestone-visibility.md) |
| Canon | [0005](../lore/decisions/0005-shared-galaxy-pve.md), [0009](../lore/decisions/0009-galaxy-lifecycle-and-encounters.md), [0011](../lore/decisions/0011-home-world-and-hold-strength.md), [0072](../lore/decisions/0072-plunder-and-raids.md) |
| Branch | `feat-ar-0245-pvp-grace-and-protections` |
| PR | |

## Context

Protections against established players preying on new ones are part of the rules.

## Requirements

1. No PVP until founding plus a grace period (about 7 real days).
2. Attacking a much weaker civilization costs favor; the home system and core colonies are protected.
3. Numbers are provisional entries in the tuning module tagged **Q90** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Attacks during grace are refused.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
