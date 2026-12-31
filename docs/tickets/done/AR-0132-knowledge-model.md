# AR-0132 — Knowledge model

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Done |
| Size | L |
| Depends on | [AR-0019](AR-0019-commander-views.md), [AR-0071](AR-0071-planetary-systems.md) |
| Canon | [0100](../../lore/decisions/0100-surveying-details.md) (S1), [0054](../../lore/decisions/0054-exploring-a-system.md) (8a, 8e), [CLAUDE.md](../../../CLAUDE.md) architecture rule 6 |
| Branch | `feat-ar-0132-knowledge-model` |
| PR | [#188](https://github.com/abrown5421/astral-reach/pull/188) |

## Context

Survey data is private to the Commander who made it. The sim needs a record of what each Commander knows, and views must hide everything else.

## Requirements

1. A per-Commander knowledge record: systems visited or charted, bodies found, highest survey level per body, and the survey capability at that time.
2. Store only these facts; estimates and revealed details are recomputed from the seed (architecture rule 6).
3. On arrival in a system, the star and large planets become known (8a).
4. A knowledge view part: for each known body, only the facts its survey level reveals (AR-0134 defines them). Unknown bodies and facts never leave the API.
5. A function `mergeKnowledge(a, b)` that keeps the better of two records (used by Survey Charts, AR-0140).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Arrival reveals the star and large planets only.
- [x] Views contain no unknown generated facts.
- [x] Merging keeps the better level per body.

## Test plan

**Automated:**
- Sim tests; a view test that scans the projection for unknown body IDs.

**Manual:**
- None; covered by tests.

## Out of scope

- What each level reveals (AR-0134).

## Notes

This is a fairness rule as much as a privacy one: leaked facts would spoil the puzzles.

Built with: Each Commander's knowledge (`packages/sim/src/survey/`), galaxy state v21:

- **Stored:** per system, whether it was visited or charted, how many System Sweeps finished, and per body the highest survey level (0 = found only) with the survey capability at the time. Nothing else; estimates and revealed facts are recomputed from the seed.
- **Worked out when read:** the system the vessel is in counts as visited, and a visited or charted system's star and large planets (the generator's `knownOnArrival` bodies) are known. A new Commander has no stored record at all.
- **Vessel location:** a provider. The stand-in until E14 keeps the vessel in its arrival system. Commanders placed by dev tools and scenarios (no region) arrive in a stand-in system near starting region 1's center (the first nearby star with a large planet, a moon or belt and a small body): working out the real arrival systems takes over a second, too slow for every view.
- **`knowledge` view part:** the vessel's system first, then every stored one, with stars and only the found bodies: designation, kind (planet, moon, belt or comet), orbit, period, size to a tenth of an Earth radius, level and capability. Unknown bodies are left out entirely.
- **`mergeKnowledge`:** the better record per body (higher level, then higher capability), for Survey Charts.
- Design call: a found body shows its coarse kind and size at level 0 (plain to see); its type waits for an orbital scan.

Walk (local API, `two-commanders`): the view listed the arrival system VTN-4351 with its red dwarf and five large planets at level 0; the stored state was v21 with no knowledge entries.
