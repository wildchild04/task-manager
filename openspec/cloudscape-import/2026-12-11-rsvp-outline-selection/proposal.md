## Why

Trying the RSVP reader on the seeded page, the user found the From and To selects unusable for choosing what to read: every block shows as its first words, so sections are hard to find, and a range can't skip a section. They asked for an outline, like a document's table of contents, where sections are clicked to select them.

## What Changes

- The reader's From and To selects are replaced by an **Outline** on the right side of the reader Modal: one row per heading, indented by level, plus a first row with the page title for the blocks before the first heading.
- Clicking a row toggles its section (the heading and the blocks up to the next heading). Clicking a heading row also toggles the headings nested under it. Selected rows show in the selected colour, without checkboxes. "Select all" and "Clear all" buttons sit above the list.
- The whole page is selected when the reader opens; reading starts at the caret's block, as before.
- The reader reads only the selected sections, in page order: playing, sentence jumps, the ProgressBar, the minutes left and To review count only them. The row being read is marked.
- With nothing selected, Play is disabled and the reader says "Select a section to read".

## Capabilities

### Modified Capabilities
- `rsvp-reader`: "Reading range" is removed; "Choosing sections from the outline" is added; "Opening the reader", "Reader controls" and "To review" refer to the selected sections instead of the range.

## Non-goals

- Selecting single blocks (paragraphs, list items) in the outline: rows are headings only.
- Reordering sections, or reading them in an order other than the page's.
- Remembering the selection between openings of the reader.
- Choosing sections from the editor's own block selection.
- Showing the outline outside the reader (e.g. as a page sidebar).

## Cloudscape gaps

- A selectable list without checkboxes: Cloudscape's List has no selection and Table's selection uses checkboxes or radios. The rows are the app's own `<button aria-pressed>` elements, styled with Cloudscape tokens (`--app-*`): the selected background and text from the item-selected tokens, so it works in light and dark mode.
- A two-column Modal body (word display on the left, outline on the right): a CSS grid, since Cloudscape's ColumnLayout makes equal columns.

## Impact

- `src/editor/rsvp.ts` (sections instead of stops, navigation over selected words), `tests/editor/rsvp.test.ts`.
- `app/components/rsvp-reader.tsx`, `app/app.css` (`.rsvp-layout`, `.rsvp-outline*`), `app/editor/page-editor.tsx` (start at the caret's word).
- `tests/e2e/rsvp-reader.spec.ts`.
