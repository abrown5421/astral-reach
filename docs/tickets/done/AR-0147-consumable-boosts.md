# AR-0147 — Consumable boosts from the lower behaviors

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E14 Travel and Nutrillium |
| Status | Done |
| Size | M |
| Depends on | [AR-0146](AR-0146-nutrillium-stock-and-containment.md) |
| Canon | [0102](../../lore/decisions/0102-the-nutrillium-ladder.md) |
| Branch | `feat-ar-0147-consumable-boosts` |
| PR | [#203](https://github.com/abrown5421/astral-reach/pull/203) |

## Context

NT-1 to NT-4 and NT-6 give small bonuses woven into other systems, always over a baseline that works without them.

## Requirements

1. A registry of **boosts**: each names a behavior, the task kinds or systems it applies to, the amount used, its effect and its risk. Entries: Flash blasting charge (mining), Flash flare (beacon range), Flash celebration (Prosperity), Static Surge Cell (emergency repair, power shortfall), Static EMP Charge (combat, registered for E18), Bloom fertilizer (farm yield, crop flaw risk), Bloom field medicine (injury healing), Bloom culture accelerant (test cultures), Echo scan tuning (Nutrillium and exotic bands), Echo probe tuning (fold currents), Anchor lining (containment), Anchor stabilizer (Route risk), Anchor upkeep (Translocator Anchors).
2. Starting a task can attach an available boost; the task framework (AR-0102) applies the effect and consumes the NT.
3. No boost is ever required: every task runs without one (design rule 11).
4. Faction hooks as data for AR-0121: Bloom on people displeases the Remembrance; Flash for mining pleases the Guilds; Rift stockpiles please the Guard; Echo research pleases the Academy.
5. Numbers are provisional entries in the tuning module tagged **Q119** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Boosts apply their effect and consume NT.
- [x] Tasks run without boosts.
- [x] Each registry entry names its system.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: Consumable boosts (`packages/sim/src/nutrillium/boosts.ts`; 0102):

- **Registry** of the thirteen boosts from the ticket, each naming its behavior, the systems it applies to, the epic that wires it, its task kinds, the kilograms used, its effect and its risk (numbers in tuning, Q119). Two are live now; the rest are data waiting for their systems (mining E15, beacons E31, Prosperity E20, repair E17/E21, combat E18, farms E21, healing E16, test cultures E32, probes and Routes E22).
- **Scan Tuning** (Echo, 0.1 kg NT-4): `place-scan` takes an optional `boost: 'echo-scan-tuning'`. The scan's noise is cut to 0.6× and the readout names the boost. It only helps an exotic-band scan (refused on other bands, as canon names Nutrillium and exotic bands, and NT shows on the exotic band).
- **Containment Lining** (Anchor, 0.5 kg NT-6): a new Engineering task `line-containment` (10 game days, about 40 real minutes). Once done, containment gains 2 kg for 3 game years (about 3 real days); a `containment-lining-worn` timer reports the wear-out and restarts the incident watch if stock is now outside.
- Boosts use the task framework's inputs: the NT is taken at the start and refunded if the task is cancelled. No boost is ever required; every task runs without one.
- **Faction hooks** as data for AR-0121: Bloom on people (Remembrance displeased), Flash for mining (Guilds pleased), Rift stockpiles (Guard pleased), Echo research (Academy pleased).
- The `nutrillium` view part lists the boosts with their cost and whether the Commander can afford them now.
- A task input shortage now names the input as players read it: "Not enough NT-4 (Echo) for Scan Point." (task input kinds get an optional `label`).
- Dev: `grant-dev-nutrillium` (local and test only) adds Nutrillium to a Commander's stock until refining exists (E15).
- Test fix: the 30-player expedition race test read its response bodies only after all 30 responses arrived. When that took over 5 s, the server's keep-alive timeout closed sockets with unread bodies ("other side closed"); it failed locally on main too. Each body is now read as its response arrives.
- Design calls (provisional): the boost amounts and effects; Scan Tuning only on the exotic band; Containment Lining is an Engineering task lasting about 3 real days; faction hooks are data only.

Walk (API, local): on `fresh-start` the view listed the 13 boosts, none affordable; a lining with no NT-6 was refused (403); after granting 1 kg NT-6 the lining took 0.5 kg; an hour later containment read 7 kg, and 3 days later back to 5 kg. On `survey-ready`, after a Detailed Survey of b1: a tuned scan without NT-4 was refused (403); with 0.5 kg NT-4 granted, a tuned volatiles scan was refused ("only helps an exotic-band scan"); a tuned exotic scan took 0.1 kg NT-4 and its readout carried the boost. The Postman folder Galaxy/Travel and Nutrillium (now 12 requests) passed.
