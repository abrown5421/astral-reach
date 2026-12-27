# AR-0247 — Diplomacy UI

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E24 Encounters and diplomacy |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0241](AR-0241-first-contact.md), [AR-0242](AR-0242-relationship-states.md), [AR-0243](AR-0243-treaties.md), [AR-0244](AR-0244-war-declaration.md), [AR-0056](done/AR-0056-hud-frame.md) |
| Canon | [0009](../lore/decisions/0009-galaxy-lifecycle-and-encounters.md) |
| Branch | `feat-ar-0247-diplomacy-ui` |
| PR | |

## Context

Players see contacts and manage relationships.

## Requirements

1. Contacts list with relationship, favor tier and reputation.
2. Treaty offers, war declaration with the delay countdown.
3. Glossary terms exactly; accessibility baseline ([0092](../lore/decisions/0092-web-client-conventions.md)).

## Acceptance criteria

- [ ] Diplomacy works from the UI.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `first-contact`, contact an Enclave, offer a treaty.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
