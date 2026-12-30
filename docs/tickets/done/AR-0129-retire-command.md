# AR-0129 — Retire Command

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Done |
| Size | M |
| Depends on | [AR-0128](AR-0128-breakaways-and-successor-states.md), [AR-0064](AR-0064-template-engine.md) |
| Canon | [0082](../../lore/decisions/0082-collapse-and-retirement.md), [0079](../../lore/decisions/0079-internal-factions.md) |
| Branch | `feat-ar-0129-retire-command` |
| PR | [#185](https://github.com/abrown5421/astral-reach/pull/185) |

## Context

A player can end a civilization voluntarily. It becomes an Heir State shaped by the internal faction that inherits it.

## Requirements

1. A `RetireCommand` command with a clear warning and a typed confirmation.
2. The inheriting faction is picked with a seed weighted by influence and favor.
3. The civilization becomes an **Heir State**, an NPC civilization whose character follows the faction (the Remembrance: peaceful; the Guard: military regime; the Exchange: trading empire; and so on).
4. Text types for the Heir State and its story (templates per AR-0067); Chronicle entry; restart as in AR-0128.

## Acceptance criteria

- [x] Retiring creates an Heir State from the right faction distribution.
- [x] The Chronicle records it.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- AI-written endings (E33, E34).

## Notes

Retirement isn't failure; text should treat it as a legacy.

Built with: Retire Command (`packages/sim/src/civilizations/retire.ts`):

- **`retire-command`** `{ confirmation }`: without the typed word `RETIRE` it is refused with the warning (it ends the civilization for good; it isn't a loss; nothing carries over). Closed during a Collapse Crisis, so the one loss can't be turned into a retirement.
- **The heir:** the seed draws among the internal factions weighted by influence × favor (`heirWeights`, `pickHeir`; Q108). The A.R.I. Loyalists only if the Commander never defected and they aren't underground; conquered peoples never.
- **The Heir State:** a public NPC civilization with its heir (which sets its character, E27). Its name comes from the v6 template, by heir. The history records a retirement, the Commander's end records `retired`, so the Chronicle lists it, and restarting follows AR-0128. Event `command-retired`; the HUD text treats it as a legacy.
- Postman: retire without confirming, retire confirmed, in the Scenarios folder. Q108 text updated.

Walk: on the local API (fresh-start), retiring without the confirmation returned the warning. Confirmed, the Crew inherited "The Shipborne Council", and the history text read "Year 1: Dev a retired from command, and the Crew took up the civilization. It lives on as an Heir State." The next command was refused ("You retired from command…"). With the people driven into a Collapse Crisis, Retire was refused. The Postman Scenarios, Departments and Favor folders passed.
