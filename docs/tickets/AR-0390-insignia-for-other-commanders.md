# AR-0390 — Insignias where other Commanders see you

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E38 Insignia |
| Status | Backlog |
| Size | S |
| Depends on | AR-0386, [AR-0250](AR-0250-chat-messaging.md) |
| Canon | [0120](../lore/decisions/0120-account-menu-and-insignia.md), [0005](../lore/decisions/0005-shared-galaxy-pve.md) |
| Branch | `feat-ar-0390-insignia-for-other-commanders` |
| PR | — |

## Context

Other Commanders see a player's Insignia wherever they see the player (0120).

## Requirements

1. Views that list or mention other Commanders include their Insignia (the stored document, normalized), so clients don't fetch accounts separately.
2. Chat messages (AR-0250) show the sender's Insignia beside their display name.
3. Later epics showing Commanders (encounters, rosters) use the `Insignia` component; the web README says so.

## Acceptance criteria

- [ ] Two Commanders in a scenario see each other's Insignias in chat.

## Test plan

**Automated:**
- API tests that the view carries other Commanders' Insignias; component test for the chat line.

**Manual:**
- Scenario walk with two dev accounts.

## Out of scope

- Encounter screens (their own epics).

## Notes


