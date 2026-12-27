# AR-0266 — A.R.I. UI

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E26 A.R.I. |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0259](AR-0259-ari-stance-and-pledge.md), [AR-0260](AR-0260-ari-orders-and-contracts.md), [AR-0262](AR-0262-censure-and-warnings.md), [AR-0263](AR-0263-defection.md), [AR-0264](AR-0264-enforcement.md), [AR-0056](done/AR-0056-hud-frame.md) |
| Canon | [0080](../lore/decisions/0080-the-line-of-defection.md) |
| Branch | `feat-ar-0266-ari-ui` |
| PR | |

## Context

Players see their standing with A.R.I. and what it demands.

## Requirements

1. A.R.I. panel: favor, stance, Pledge, orders, warnings, Final Notice, defection with confirmation, Enforcement Pressure.
2. Glossary terms exactly; accessibility baseline ([0092](../lore/decisions/0092-web-client-conventions.md)).

## Acceptance criteria

- [ ] A.R.I. actions work from the UI.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `censure`, read the Final Notice, make amends.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
