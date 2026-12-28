# 0116 — New text types render with the version that introduced them

Status: Accepted
Date: 2026-12-28
Area: Technical
Amends: [0093](0093-template-text-storage.md) (how pinned template versions meet text types added later)

## Context
Each galaxy pins its template version (0093), and a version is frozen once any galaxy uses it. A feature that adds a text type therefore puts its template in a new version. A galaxy pinned to an older version had no template for the new type, so any view or text that included it would fail. Found while writing the template guide (AR-0067); tracked as [AR-0373](../../tickets/done/AR-0373-new-text-types-in-pinned-galaxies.md).

## Decision
- **A galaxy renders each text type with the newest template version, no newer than its pinned one, that has a template for that type.** If none does (the type is newer than the galaxy's version), it uses the **oldest** version that has one: the version that introduced the type.
- **Templates are frozen per type.** Each version's template for each type never changes once a galaxy uses that version, and a frozen version never gains or loses a type. New and changed templates go in a new version, which holds only those.
- So a galaxy's text for a type is fixed from the first time it renders, whichever version it came from, and adding a type never changes text anyone has read.

## Alternatives considered
- **Additive templates in frozen versions** (a new type's template may be added to every existing version): also safe for read text. But "frozen" would then mean "frozen except additions", and each new type would have to be copied into every old version.
- **Migrate old galaxies to the new version:** changes text players have already read, against 0093.

## Consequences
- `TemplateVersions.templateFor(version, type)` resolves which version's template a galaxy uses. `renderTemplate` never fails for a registered type in any galaxy.
- Each version's fixture fingerprints each type on its own, and lists exactly the types the version has.
- The template guide (`docs/procedures/writing-templates.md`, AR-0067) describes shipping a type this way.
