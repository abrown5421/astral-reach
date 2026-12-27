# AR-0192 — Battle Log viewer (2D)

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E18 Combat |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0190](AR-0190-battle-log.md), [AR-0059](done/AR-0059-map-foundation.md) |
| Canon | [0089](../lore/decisions/0089-forces-and-battle-log.md), [0001](../lore/decisions/0001-browser-2d-client.md) |
| Branch | `feat-ar-0192-battle-log-viewer` |
| PR | |

## Context

Players watch a battle from its log in a 2D Canvas viewer.

## Requirements

1. Canvas 2D playback: units, movement, fire, events, phase markers; play, pause, scrub.
2. Event list beside the view.
3. Uses only the filtered log.
4. Glossary terms exactly; accessibility baseline ([0092](../lore/decisions/0092-web-client-conventions.md)).

## Acceptance criteria

- [ ] The viewer replays logs smoothly.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `skirmish`, open the battle, scrub through it.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
