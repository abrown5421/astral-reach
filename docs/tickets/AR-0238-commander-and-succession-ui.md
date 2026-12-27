# AR-0238 — Commander and succession UI

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E23 Commander and succession |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0232](AR-0232-death-and-plots.md), [AR-0233](AR-0233-successor-bank-and-heir-designate.md), [AR-0234](AR-0234-succession-flow.md), [AR-0236](AR-0236-conduct-and-reputation.md), [AR-0056](done/AR-0056-hud-frame.md) |
| Canon | [0084](../lore/decisions/0084-succession-details.md), [0081](../lore/decisions/0081-commander-style.md) |
| Branch | `feat-ar-0238-commander-and-succession-ui` |
| PR | |

## Context

Players see their Commander, their heirs and their reputation.

## Requirements

1. Commander panel: age, health band, regimen, conduct and pursuit.
2. Heir pool and Heir Designate.
3. Succession choice screen.
4. Glossary terms exactly; accessibility baseline ([0092](../lore/decisions/0092-web-client-conventions.md)).

## Acceptance criteria

- [ ] Succession works from the UI.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `aging-commander`, name an heir, skip time.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
