# AR-0199 — Derelict UI

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E19 The derelict |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0196](AR-0196-ways-in.md), [AR-0197](AR-0197-boarding-and-salvage.md), [AR-0198](AR-0198-survivors-and-the-choice.md), [AR-0056](done/AR-0056-hud-frame.md) |
| Canon | [0057](../lore/decisions/0057-the-arrival-derelict.md) |
| Branch | `feat-ar-0199-derelict-ui` |
| PR | |

## Context

The derelict storyline needs its own panel.

## Requirements

1. Derelict panel: known layout, approaches with risks, boarding, survivors and the choice.
2. Glossary terms exactly; accessibility baseline ([0092](../lore/decisions/0092-web-client-conventions.md)).

## Acceptance criteria

- [ ] The derelict can be played from the panel.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `derelict`, scan, board, choose.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
