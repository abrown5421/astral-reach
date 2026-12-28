# AR-0374 — Postman texts walk

| Field | Value |
|-------|-------|
| Type | fix |
| Epic | E06 Text and templates |
| Status | Done |
| Size | S |
| Depends on | [AR-0066](AR-0066-text-service.md), [AR-0047](AR-0047-postman-collection.md) |
| Canon | [0093](../../lore/decisions/0093-template-text-storage.md) |
| Branch | `fix-ar-0374-postman-texts-walk` |
| PR | [#81](https://github.com/abrown5421/astral-reach/pull/81) |

## Context

AR-0066 added Galaxy → Texts to the Postman collection. Its requests use `{{galaxyId}}` and `{{commanderId}}` from the environment and the dev Commander header, so the walk only works if those values are already filled in. The developer walks from folders that cascade: earlier requests set the variables later ones use, like Start here → Common flow.

## Requirements

1. Galaxy → Texts runs in order on its own:
   1. load the `fresh-start` scenario, which saves the galaxy, account and Commander IDs;
   2. sign in as that Commander's dev account, which saves the access token;
   3. add a dev note;
   4. read the view, which shows `view.texts`;
   5. fetch the dev sample, which saves its `firstReadAt`;
   6. skip 6 game hours;
   7. fetch the dev sample again, with the same `firstReadAt`;
   8. fetch an unknown text type (404).
2. Requests authenticate with the saved access token, not the dev header.
3. Any new variables are in both environments, empty, and in the Postman README.

## Acceptance criteria

- [x] Running Galaxy → Texts in order passes on a local API with no variables filled in by hand.

## Test plan

**Automated:**
- `npm run check:postman`.

**Manual:**
- Run the folder's requests in order against a local API, or send the same requests with curl.

## Out of scope

- Other folders.

## Notes

Reported by the developer after E06.

Built with: Galaxy → Texts now runs in order like Common flow: load fresh-start (saves `scenarioGalaxyId`, `scenarioAccountId`, `scenarioCommanderId`) → sign in → write a dev note → view → dev sample (saves `sampleFirstReadAt`) → skip 6 game hours → dev sample again → unknown type 404. The requests use the saved access token. The two new variables are in both environments and the Postman README.
