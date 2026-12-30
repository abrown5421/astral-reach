# AR-0128 — Breakaways and Successor States

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Done |
| Size | L |
| Depends on | [AR-0126](AR-0126-collapse-stages.md) |
| Canon | [0082](../../lore/decisions/0082-collapse-and-retirement.md), [0030](../../lore/decisions/0030-living-npc-factions.md), [0036](../../lore/decisions/0036-quick-resolutions-batch-1.md) |
| Branch | `feat-ar-0128-breakaways-and-successor-states` |
| PR | [#184](https://github.com/abrown5421/astral-reach/pull/184) |

## Context

Rebel holdings become a living NPC civilization; a civilization that collapses becomes a Successor State that lives on as a neighbor.

## Requirements

1. **Breakaway:** rebelling holdings leave the Commander and form an NPC civilization, Hostile at first, with a seeded identity and a favor record; a **Reintegration** treaty hook (E24) and conquest can bring them back.
2. **Game over:** the civilization becomes a **Successor State** (rebels rebrand it) and lives on as an NPC civilization; its fall enters the galaxy's history.
3. The Commander's account gets a **Chronicle** entry, and can start again in an enrolling galaxy (AR-0091, AR-0092); nothing that gives an advantage carries over.
4. Text types for the Breakaway and Successor State names and history entries (templates per AR-0067).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Breakaways and Successor States appear as NPC civilizations.
- [x] The Chronicle records the fall.
- [x] A restart carries nothing that gives an advantage.

## Test plan

**Automated:**
- Sim and API tests.

**Manual:**
- None; covered by tests.

## Out of scope

- NPC behavior (E27).

## Notes

Successor States are public: other Commanders meet them as neighbors.

Built with: NPC civilizations and the galaxy's history (`packages/sim/src/civilizations/`):

- **Breakaways** (`formBreakaway`, `endBreakaway`): holdings that leave a Commander's civilization become an NPC civilization and a favor holder starting at 21.43 (mid-Hostile, Q108). It ends by reintegration or conquest. Only its origin Commander sees it until contact (E24). Rebellion forms them once holdings exist (E21); until then the dev action `form-dev-breakaway` does.
- **Successor States** (`formSuccessorState`): when a Collapse Crisis ends in a fall, the civilization becomes a Successor State, public to the galaxy. The Commander's `ended` records the fate, and the galaxy's history records the fall. Idempotent. `fall-dev-civilization` does it on demand.
- **Game over:** every command from a Commander whose game is over is refused ("Your rule is over…").
- **Chronicle:** `GET /api/me/chronicle` lists the account's Commanders whose game is over, worked out on read from their galaxies (not stored on the account).
- **Rejoining (0082 56f):** a player whose game is over may begin again in the same galaxy while it still enrolls, in a fresh region. The galaxy allows one *playing* Commander per account (0052). The account links each Commander once, and the newest link to a galaxy is the one that acts.
- Texts: template v6 adds `npc-civilization-name` (inline) and `galaxy-history-entry` (long text). HUD texts for the new events.
- Galaxy state v20 (adds `civilizations` and `history`; migration fills them empty).

Walk: on the local API (fresh-start), `form-dev-breakaway` made "The Free Expanse" with a favor holder. `fall-dev-civilization` made the Successor State "The Risen Union", with a history entry whose long text read "In year 1, Dev a's people rose against their rule…". The next command was refused with "Your rule is over", and a second fall returned 422. The new Postman requests (the Chronicle, and the breakaway, fall and refusal in the Scenarios folder) and the Departments, Favor and Dev actions folders passed.
