## Why

In the RSVP reader's Outline, clicking a row toggles its section in or out of the reading. There is no way to move the reader to a section: you have to step sentence by sentence or clear everything else. The user wants a click on a row to move the reading pointer, and adding or removing a section to move to its own control: on hover a row slides right and shows a green check (add) or a red X (remove) (Notion task c47af157).

## What Changes

- Each outline row SHALL have an add/remove icon button at its start, hidden until the row is hovered or focused; showing it slides the row's label to the right. A row that is not selected shows a green check ("Add <section>"), a selected row a red X ("Remove <section>"). Pressing it toggles the section, and for a heading the headings nested under it, as clicking the row did before.
- Clicking a row (or Enter/Space on it) SHALL move the reader to the first word of that section, paused. If the section is not selected it SHALL be selected first, with the headings nested under it.
- Selected rows keep the selected colour; the row is no longer a toggle button (`aria-pressed` moves off it), its selection is told by the icon button's name.

## Capabilities

### Modified Capabilities
- `rsvp-reader`: requirement "Choosing sections from the outline" (add/remove icon buttons, clicking a row moves the reader).

## Non-goals

- Changing Select all / Clear all, the nested-heading rule, or how a selection change keeps the place.
- Dragging to reorder sections, or reading sections out of page order.
- Showing both icons on a row at once.

## Cloudscape gaps

- Cloudscape has no list with per-row hover actions and no green/red icon variants: the icons are custom SVGs (check, X) in plain buttons styled with the `--app-success` / `--app-error` tokens, revealed with CSS on hover/focus-within.

## Impact

- `app/components/rsvp-reader.tsx`: outline row markup, a `jumpTo(row)` action, toggling moved to the icon button.
- `src/editor/rsvp.ts`: a `setSections` helper (a selection with a row and its nested headings on or off), shared by toggle and jump.
- `app/app.css`: icon button, slide transition, colours.
- Tests: unit test for `setSections`, e2e in `tests/e2e/rsvp-reader.spec.ts` updated for the icon buttons and row clicks.
