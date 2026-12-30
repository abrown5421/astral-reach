# AR-0120 — Ripples and opinions

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Done |
| Size | M |
| Depends on | [AR-0118](AR-0118-favor-core.md) |
| Canon | [0029](../../lore/decisions/0029-favor-system.md), [0034](../../lore/decisions/0034-opinions-of-commanders.md), [0099](../../lore/decisions/0099-favor-numbers.md) (F3, F5), [0033](../../lore/decisions/0033-favor-holders-and-internal-factions.md) |
| Branch | `feat-ar-0120-ripples-and-opinions` |
| PR | [#176](https://github.com/abrown5421/astral-reach/pull/176) |

## Context

Gaining favor with one holder shifts favor with its friends and enemies. Helping or harming another Commander ripples through Enclaves' opinions of them at half strength.

## Requirements

1. Opinions between holders, from −1 (enemy) to +1 (friend): seeded at generation for Enclaves and factions (E08), fixed for internal factions (the Guard and the Exchange, the Academy and the Remembrance, the A.R.I. Loyalists and the Crew, the Guilds and the Colonists pull against each other), and a hook for NPC opinion shifts (E27).
2. **One-hop ripples:** a change of Δ with holder A changes favor with each holder B that has met the Commander by Δ × 25% × opinion(B→A). Ripples don't chain.
3. **Through a Commander:** a chosen action that helps or harms Commander B changes favor with Enclaves by 12.5% × their favor-derived opinion of B. Only the acting Commander's chosen actions count (0034 64b).
4. A **preview** function: before an action toward a Commander, list how known Enclaves regard them (tier only, 64c).
5. Ripples inherit the source tag of the change that caused them.
6. Values go in the tuning module tagged **Q57 (settled, 0099)**: changing them needs a new decision.
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Ripples reach friends up and enemies down, one hop only.
- [x] Ripples through a Commander are half strength.
- [x] Actions by others never shift the acting Commander's favor.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Atrocity spread (AR-0124).

## Notes

Ripples are one of the most visible rules; log them with reasons so players can see why favor moved.

Built with: Ripples (`packages/sim/src/favor/ripples.ts`):

- **Opinions** from −1 to +1 come from opinion sources:
  - internal factions: the four rival pairs (Guard and Exchange, Academy and Remembrance, A.R.I. Loyalists and Crew, Guilds and Colonists) hold −0.5 toward each other (`favor.rivalOpinion`, provisional, Q120);
  - Enclaves: `enclaveOpinionSource` turns seeded 0–100 opinions into −1..+1, ready for E13;
  - `withOpinionSources` is the hook for NPC opinion shifts (E27).
- **One-hop ripples** (`changeFavorWithRipples`): Δ × 25% × opinion, to every other holder the Commander has, in one change with the direct one, so the caps and tier events cover both. Ripples scale from the requested Δ, keep its source and reason, and log a line with `via` naming their cause. They never chain.
- **Through a Commander** (`rippleThroughCommander`): Δ × 12.5% × each Enclave's opinion of the other Commander, read from that Commander's favor with it. Only Enclaves both know are moved, and only the actor's favor changes.
- **Preview** (`commanderStandingPreview`): known Enclaves' tiers for the other Commander.
- `applyFavorChanges` now logs one line per cause, sharing the applied amount in proportion.
- The dev action `change-dev-favor` applies ripples; its Postman request checks the Loyalists' ripple.
- Q120 in `docs/lore/open-questions.md` holds the provisional rival opinion and the NPC faction rest point (Neutral).

Walk: on the local API, `fresh-start`, Crew +10 gave Crew 70, Loyalists 58.75 (logged via the Crew), A.R.I. unchanged. The Postman Dev actions folder passed; the dev clock was reset.
