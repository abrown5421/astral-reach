# AR-0140 — Survey Charts and Signature Profiles

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0137](done/AR-0137-artifact-framework.md), [AR-0139](done/AR-0139-core-samples-and-payoff.md) |
| Canon | [0078](../lore/decisions/0078-puzzle-layers.md) (98a), [0100](../lore/decisions/0100-surveying-details.md) (S5, S6), [0054](../lore/decisions/0054-exploring-a-system.md) (8e) |
| Branch | `feat-ar-0140-survey-charts-and-signature-profiles` |
| PR | |

## Context

Survey work turns into two artifacts: a chart of a body and a profile of how a material reads on a world type.

## Requirements

1. A **Survey Chart** artifact for a body: the owner's survey level, capability and puzzle results (exact amounts, best plots). Applying a received chart merges it into knowledge (AR-0132).
2. Charts update when the owner surveys again (a new version; older copies stay as they were).
3. A **Signature Profile** for (material, world type), earned on the first Core Sample hit for that pair; it lowers scan noise for that pair, improving with later hits up to a cap.
4. Numbers are provisional entries in the tuning module tagged **Q105** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Applying a chart gives the better knowledge.
- [ ] Profiles are earned on first hits and lower noise.
- [ ] Profiles cap.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Trading charts and profiles (E28).

## Notes

Signatures are seeded per galaxy, so profiles only help in their own galaxy (98e).
