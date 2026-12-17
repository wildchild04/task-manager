## Why

Tables in the editor show a vertical scrollbar even when nothing is cut off (Notion task 86222020, seen on the "Parent ASIN Wizard" project page and the "humanlayer skills" exploration). The table's frame (`.block-table-scroll`) scrolls sideways with `overflow-x: auto`, which makes the browser treat vertical overflow as scrollable too. The editor puts the table's "+ Row", "+ Column" and menu controls inside that frame, and the Cloudscape inline-link buttons there overflow it by 2px, so the frame scrolls up and down by 2px and draws a scrollbar. Hiding the controls (measured on production with injected CSS) brings the overflow to 0; the table alone never overflows.

## What Changes

- The editor SHALL draw a table's controls under its scrolling frame instead of inside it. The frame then holds only the table: it scrolls sideways when the table is wider than the page and shows no scrollbar when it fits.
- The controls stay in place under a wide table while it scrolls sideways, instead of scrolling away with it.

## Capabilities

### Modified Capabilities
- `block-editor`: "Editing tables" says where the table's controls sit relative to its sideways scroll.

## Non-goals

- Changing how wide tables scroll, the controls themselves, or the read-only table (it has no controls and doesn't overflow).
- Hiding vertical overflow with `overflow-y: hidden`/`clip`: it would also clip focus rings on the bottom row.

## Cloudscape gaps

None new: the table and its scrolling frame are already the app's own markup (Cloudscape has no editable table); the controls stay Cloudscape `Button`s and `ButtonDropdown`.

## Impact

- `app/blocks/block-view.tsx`: `TableFrame` renders `tableActions` after the `.block-table-scroll` frame.
- Tests: an e2e test in `tests/e2e/project-flow.spec.ts` that a fitting table's frame has no vertical or sideways overflow and a wide table's controls stay put while it scrolls.
