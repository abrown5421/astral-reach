# Releases

- Main is always deployable; Render deploys it on push once CI passes ([0031](../lore/decisions/0031-hosting.md), [0051](../lore/decisions/0051-dev-workflow-and-testing.md), [0108](../lore/decisions/0108-first-api-deploy.md)). Setup: [apps/api/README.md](../../apps/api/README.md#deploying-render-and-atlas).
- At release points (an epic finished, a playable milestone), main is tagged with a **semantic version**: `v0.MINOR.PATCH` until launch, `v1.0.0` at launch.
- Each release adds an entry to `CHANGELOG.md` listing the tickets it includes, through a `chore` PR tied to a release ticket.
- Once real players exist, changes go through staging first ([0051](../lore/decisions/0051-dev-workflow-and-testing.md)).
