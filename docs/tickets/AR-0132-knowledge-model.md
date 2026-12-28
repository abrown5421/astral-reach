# AR-0132 — Knowledge model

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0019](done/AR-0019-commander-views.md), [AR-0071](done/AR-0071-planetary-systems.md) |
| Canon | [0100](../lore/decisions/0100-surveying-details.md) (S1), [0054](../lore/decisions/0054-exploring-a-system.md) (8a, 8e), [CLAUDE.md](../../CLAUDE.md) architecture rule 6 |
| Branch | `feat-ar-0132-knowledge-model` |
| PR | |

## Context

Survey data is private to the Commander who made it. The sim needs a record of what each Commander knows, and views must hide everything else.

## Requirements

1. A per-Commander knowledge record: systems visited or charted, bodies found, highest survey level per body, and the survey capability at that time.
2. Store only these facts; estimates and revealed details are recomputed from the seed (architecture rule 6).
3. On arrival in a system, the star and large planets become known (8a).
4. A knowledge view part: for each known body, only the facts its survey level reveals (AR-0134 defines them). Unknown bodies and facts never leave the API.
5. A function `mergeKnowledge(a, b)` that keeps the better of two records (used by Survey Charts, AR-0140).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Arrival reveals the star and large planets only.
- [ ] Views contain no unknown generated facts.
- [ ] Merging keeps the better level per body.

## Test plan

**Automated:**
- Sim tests; a view test that scans the projection for unknown body IDs.

**Manual:**
- None; covered by tests.

## Out of scope

- What each level reveals (AR-0134).

## Notes

This is a fairness rule as much as a privacy one: leaked facts would spoil the puzzles.
