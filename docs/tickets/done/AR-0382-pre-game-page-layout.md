# AR-0382 — Pre-game page layout

| Field | Value |
|-------|-------|
| Type | fix |
| Epic | E05 Web client shell |
| Status | Done |
| Size | S |
| Depends on | [AR-0379](AR-0379-emblem-and-pre-game-bar.md) |
| Canon | [0092](../../lore/decisions/0092-web-client-conventions.md), [0118](../../lore/decisions/0118-cold-steel-visual-identity.md) |
| Branch | `fix-ar-0382-pre-game-page-layout` |
| PR | [#94](https://github.com/abrown5421/astral-reach/pull/94) |

## Context

On My galaxies and Account, the email warning spans the 72rem page column, but the Account sections stop at 44rem and sit to the left, so the page looks off-center. The warning also sits right on top of the page heading, and the heading has a large gap below it, so the spacing looks odd.

## Requirements

1. Pre-game pages in `AppFrame` (My galaxies, Account) use one centered content column. The page heading, the email warning and the sections all share its width; the Account sections are as wide as the warning.
2. One vertical rhythm on every pre-game page: the warning (when shown), a gap, the page heading, a smaller gap, then the content. The same spacing tokens are used everywhere.
3. Inside the wider sections, forms keep a readable width: text fields and their help text are capped (about 36rem); facts lists and buttons line up with the fields.
4. The My galaxies empty state is centered in the column.

## Acceptance criteria

- [x] On Account and My galaxies, the sections line up with the warning's left and right edges at 1440 and 2560 px wide.
- [x] The gap between the warning and the heading matches the gap between the heading and the content, on both pages, with and without the warning.

## Test plan

**Automated:**
- A styles test (or component test) that the frame's content column and the account sections use the same width token.

**Manual:**
- Screenshot My galaxies and Account at 1440 and 2560 px wide, with an unverified and a verified account, and compare the edges and gaps.

## Out of scope

- The account menu (AR-0383).

## Notes

Part of the account menu and Insignia design round of 2026-12-28.

Built with: Signed-in pages now share one centered column (`--width-page`, 72rem). The email warning, the heading and the Account sections line up edge to edge, with one gap between each; text fields stay at `--width-field` (36rem). Notices and panels no longer add extra space under their last paragraph. `scrollbar-gutter: stable` keeps the column from shifting between pages with and without a scrollbar.
