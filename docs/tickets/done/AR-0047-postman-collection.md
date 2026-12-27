# AR-0047 — Postman collection

| Field | Value |
|-------|-------|
| Type | chore |
| Epic | E04 Dev tools |
| Status | Done |
| Size | S |
| Depends on | [AR-0044](AR-0044-sign-in-as-dev-accounts.md) |
| Canon | [0051](../../lore/decisions/0051-dev-workflow-and-testing.md), [development loop](../../procedures/development-loop.md), [tickets: Definition of Done](../../procedures/tickets.md) |
| Branch | `chore-ar-0047-postman-collection` |
| PR | [#47](https://github.com/abrown5421/astral-reach/pull/47) |

## Context

Every API ticket is tested by hand with Postman before approval, and the Definition of Done requires the collection to stay current.

## Requirements

1. A Postman collection in the repo (`tools/postman/`) as exported JSON, organized by area: health, auth, galaxy view and commands, dev tools. [AR-0014](AR-0014-server-clock.md) started it (Health folder and local environment), and each API ticket since has added its requests; this ticket completes it.
2. Environments for `local` and the Render address, with no secrets committed (tokens are set by scripts at run time).
3. A pre-request or sign-in script that signs in (or uses "sign in as" locally) and stores the access token for the session; a refresh request for when it expires.
4. Requests for every route from E02–E04, each with an example body.
5. A short README on importing it and running the common flows (load a scenario → sign in as → read view → skip time → read again).

## Acceptance criteria

- [x] The collection imports cleanly and every request works against a local API.
- [x] No secrets are in the files.

## Test plan

**Automated:**
- A simple CI check that the JSON parses (no Postman runner dependency).

**Manual:**
- Import the collection and run the common flow locally.

## Out of scope

- Running the collection in CI (API tests cover behavior).

## Notes

Every later API ticket adds its routes here as part of its Definition of Done.

Built with: the collection is grouped into Start here (sign in, the common flow), Health, Auth, Galaxy and Dev tools, with each ticket's folder kept inside its area. Sign-in is explicit requests rather than a collection-wide pre-request script, so the session walks that replay old refresh tokens keep working. `npm run check:postman` (in CI's lint job) also checks that every route the API registers has a request, so the Definition of Done is enforced.
