# AR-0208 — Home world UI

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E20 Founding and the home world |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0202](AR-0202-founding.md), [AR-0203](AR-0203-waves-and-population.md), [AR-0204](AR-0204-farming.md), [AR-0205](AR-0205-colonial-charter-and-tithe.md), [AR-0207](AR-0207-terraforming-plans.md), [AR-0056](done/AR-0056-hud-frame.md) |
| Canon | [0065](../lore/decisions/0065-the-home-world.md), [0045](../lore/decisions/0045-ship-to-civilization.md) |
| Branch | `feat-ar-0208-home-world-ui` |
| PR | |

## Context

Founding and the home world need their screens.

## Requirements

1. Founding flow with world comparison.
2. Colony overview: population, waves, farms, charter.
3. Terraforming projection view.
4. Glossary terms exactly; accessibility baseline ([0092](../lore/decisions/0092-web-client-conventions.md)).

## Acceptance criteria

- [ ] Founding and terraforming work from the UI.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `ready-to-found`, found, wake a wave.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
