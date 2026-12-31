# AR-0134 — Survey levels

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0132](done/AR-0132-knowledge-model.md), [AR-0102](done/AR-0102-task-framework.md) |
| Canon | [0054](../lore/decisions/0054-exploring-a-system.md) (8b–8d), [0100](../lore/decisions/0100-surveying-details.md) (S1) |
| Branch | `feat-ar-0134-survey-levels` |
| PR | |

## Context

Three survey levels reveal more about a body for more time, fuel and risk.

## Requirements

1. Three task kinds: **Orbital scan** (Telemetry lead, Science support; from anywhere in the system; ~1–2 h), **Detailed survey** (vessel at the body; ~4–6 h), **Ground survey** (landing; ~8–12 h; injury and disease exposure hooks).
2. Durations scale with body size.
3. Location reads from a vessel-location provider (E14 supplies the real one; fixtures until then). Landing is refused on bodies where it's impossible (gas giants).
4. What each level reveals: 1, type, gravity, temperature, atmosphere; 2, deposits (as estimates), signs of life, hazards; 3, exact deposit estimates, species, landing sites.
5. Completion updates knowledge and emits readouts.
6. Numbers are provisional entries in the tuning module tagged **Q105** (AR-0004).
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Each level reveals exactly its facts.
- [ ] Location and landing rules are enforced.
- [ ] Bigger bodies take longer.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Travel (E14).
- Injury and disease (E16).

## Notes

Readouts should hint at what a deeper survey might find.
