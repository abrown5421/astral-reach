# AR-0147 — Consumable boosts from the lower behaviors

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E14 Travel and Nutrillium |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0146](done/AR-0146-nutrillium-stock-and-containment.md) |
| Canon | [0102](../lore/decisions/0102-the-nutrillium-ladder.md) |
| Branch | `feat-ar-0147-consumable-boosts` |
| PR | |

## Context

NT-1 to NT-4 and NT-6 give small bonuses woven into other systems, always over a baseline that works without them.

## Requirements

1. A registry of **boosts**: each names a behavior, the task kinds or systems it applies to, the amount used, its effect and its risk. Entries: Flash blasting charge (mining), Flash flare (beacon range), Flash celebration (Prosperity), Static Surge Cell (emergency repair, power shortfall), Static EMP Charge (combat, registered for E18), Bloom fertilizer (farm yield, crop flaw risk), Bloom field medicine (injury healing), Bloom culture accelerant (test cultures), Echo scan tuning (Nutrillium and exotic bands), Echo probe tuning (fold currents), Anchor lining (containment), Anchor stabilizer (Route risk), Anchor upkeep (Translocator Anchors).
2. Starting a task can attach an available boost; the task framework (AR-0102) applies the effect and consumes the NT.
3. No boost is ever required: every task runs without one (design rule 11).
4. Faction hooks as data for AR-0121: Bloom on people displeases the Remembrance; Flash for mining pleases the Guilds; Rift stockpiles please the Guard; Echo research pleases the Academy.
5. Numbers are provisional entries in the tuning module tagged **Q119** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Boosts apply their effect and consume NT.
- [ ] Tasks run without boosts.
- [ ] Each registry entry names its system.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
