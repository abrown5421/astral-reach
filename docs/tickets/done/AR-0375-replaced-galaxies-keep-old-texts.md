# AR-0375 — Replaced galaxies keep old texts

| Field | Value |
|-------|-------|
| Type | fix |
| Epic | E06 Text and templates |
| Status | Done |
| Size | S |
| Depends on | [AR-0066](AR-0066-text-service.md), [AR-0043](AR-0043-loading-scenarios.md), [AR-0045](AR-0045-dev-state-tools.md) |
| Canon | [0093](../../lore/decisions/0093-template-text-storage.md), [0051](../../lore/decisions/0051-dev-workflow-and-testing.md) |
| Branch | `fix-ar-0375-replaced-galaxies-keep-old-texts` |
| PR | [#83](https://github.com/abrown5421/astral-reach/pull/83) |

## Context

Loading a scenario (AR-0043) and resetting a galaxy (AR-0045) overwrite the galaxy document under the same galaxy ID. The `texts` collection (AR-0066) is keyed by galaxy ID and slot, so the new galaxy inherits the old one's text records: first reads recorded before it existed, and any stored AI text. Seen in the AR-0374 walk: after reloading fresh-start, the dev sample's `firstReadAt` was a day older than the galaxy's start.

Only dev tools replace galaxies (local and test), but every walk and browser test that reloads a scenario reads stale text.

## Requirements

1. Replacing a galaxy (scenario load, dev reset) deletes that galaxy's text records.
2. The text store gets a delete-by-galaxy operation; nothing outside the dev tools calls it.

## Acceptance criteria

- [x] After a scenario reload or a reset, the first fetch of a text records a new first read, and no AI text from before carries over.

## Test plan

**Automated:**
- API tests: read a text, reload the scenario (and separately reset the galaxy), and check the text's first read is new.

**Manual:**
- Run Postman Galaxy → Texts twice: the second run's first fetch records a new `firstReadAt`.

## Out of scope

- Deleting galaxies in production (nothing does yet).

## Notes

Found while walking AR-0374.

Built with: Scenario loads and dev resets (both overwrite a galaxy under the same ID) now delete that galaxy's text records through a new `TextStore.deleteGalaxy` (typed collections gained `deleteMany`), so the replacement starts unread with no AI text carried over. API tests cover a reload, a reset from the scenario and a reset from the seed (other galaxies keep theirs).
