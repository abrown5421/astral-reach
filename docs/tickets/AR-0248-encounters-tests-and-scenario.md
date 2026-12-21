# AR-0248 — Encounters tests and scenario

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E24 Encounters and diplomacy |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0240](AR-0240-traces-and-detection.md), [AR-0241](AR-0241-first-contact.md), [AR-0242](AR-0242-relationship-states.md), [AR-0243](AR-0243-treaties.md), [AR-0244](AR-0244-war-declaration.md), [AR-0245](AR-0245-pvp-grace-and-protections.md), [AR-0246](AR-0246-npc-diplomacy.md) |
| Canon | [0009](../lore/decisions/0009-galaxy-lifecycle-and-encounters.md), [0005](../lore/decisions/0005-shared-galaxy-pve.md), [0061](../lore/decisions/0061-no-unwinnable-states.md) |
| Branch | `test-ar-0248-encounters-tests-and-scenario` |
| PR | |

## Context

Encounters must follow shared-galaxy rules.

## Requirements

1. Grace period and declaration delay hold.
2. Same rules for NPCs and Commanders.
3. A `first-contact` scenario.

## Acceptance criteria

- [ ] All listed tests pass.
- [ ] The scenario loads.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load `first-contact`.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
