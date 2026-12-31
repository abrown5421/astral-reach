# AR-0159 — Processes and production

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E15 Mining, refining and materials |
| Status | Done |
| Size | M |
| Depends on | [AR-0158](AR-0158-test-batches.md), [AR-0137](AR-0137-artifact-framework.md) |
| Canon | [0060](../../lore/decisions/0060-refining.md), [0067](../../lore/decisions/0067-hands-on-play.md) |
| Branch | `feat-ar-0159-processes-and-production` |
| PR | [#217](https://github.com/abrown5421/astral-reach/pull/217) |

## Context

A good set of settings becomes a Process: a tradeable artifact the player just runs.

## Requirements

1. Save settings as a **Process** artifact, named with its variant (AR-0137).
2. The vessel starts with the **A.R.I. Standard Protocols**: decent for NT-7 and NT-8, about 3× wasteful for NT-9.
3. A production task runs a Process on ore; standing orders can queue production.
4. Enclaves that know NT-9 can teach or trade Processes (hook for E27, E28).
5. Numbers are provisional entries in the tuning module tagged **Q91** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Processes run reliably.
- [x] Standard Protocols match the canon ratios.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: `packages/sim/src/refining/processes.ts`; the `process` artifact payload in `artifacts/payloads.ts`, registered in `ARTIFACT_REGISTRY`.

- **`save-process`** {settings, behavior}: settings the Commander has test-batched become a Process artifact (0078), named with the variant of the peak they sit on for that behavior, e.g. "Clean NT-9 (…) Process", or "Rough" on none of its peaks. Refused untested or duplicate.
- **A.R.I. Standard Protocols** (R3, Q91): built in, not stored (`standard-nt-7`, `-nt-8`, `-nt-9`); listed first for every Commander. 6, 12 and 120 kg of standard ore per kg (a good Process is about 5, 10 and 40), NT-9 1.5× slower; they make only their behavior and never flare. NT-9's ratio equals the stranding protocol's on residual ore.
- **`run-process`** (Mining and Refining; 40e, Q91): a Process on up to 40 kg of ore a run (+25% a level above 1), about 1, 1.5 and 3 real hours for NT-7, NT-8 and NT-9 before department factors and the variant's time factor. Saved Processes refine through the landscape (byproducts by the vent order); incidents keep half a test batch's chance. `repeat: true` is a standing order: each run queues the next at the front of the department's queue until the ore runs short.
- **Knowledge** (R2, R7): Processes copy to other Commanders with `copyArtifact` and run the same for them; `teachProcess` is the hook for Enclaves that know NT-9 (E27, E28).
- **Refinery view:** `batchLimit` and `processes` (name, behavior, variant, settings, ore per kg).

Walk (Postman, **Materials** folder, local API, `fresh-start`): saving untested settings was refused; after the 4/4/4 test batch, saving it made a fourth Process after the three Standard Protocols (NT-9's at 120 kg per kg); running the Standard NT-9 Protocol on 12 kg made 0.1 kg of NT-9 a day later.
