# @astral-reach/sim

Game rules, procedural generation, timer resolution, command handling and Zod schemas.

- **Pure:** imports only Zod and its own code. No React, Express, MongoDB, browser or Node APIs, and no reading the clock; the current time is always an argument ([CLAUDE.md](../../CLAUDE.md) architecture rule 1).
- **Deterministic:** randomness comes only from the in-house seeded RNG.
- Module boundaries ([0075](../../docs/lore/decisions/0075-nx-monorepo.md)): nothing here imports from `apps/*`.
- Lint enforces purity: `Math.random`, `Date` and `performance` are errors in this package.

## Modules

- `rng/`: the seeded RNG (sfc32, 128-bit seeds) behind `createRng(seed)`. Its test fixtures come from an independent implementation; changing the algorithm is a generator version change (AR-0006).
