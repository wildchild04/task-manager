## Why

Long pages and task descriptions have no way to see what they contain or to move between their sections.

Ported, in part, from `openspec/cloudscape-import/2026-12-15-settings-table-of-contents`.

## What Changes

- Pages and task descriptions with two or more headings show a table of contents: "On this page" beside the text on wide windows, with the current section marked, and a folded "Contents" box above the text on others.
- Choosing a heading goes to it, marks it for a moment and puts the caret at its end.
- `Cmd+Shift+O` (`Ctrl+Shift+O` elsewhere) opens "Jump to heading".

Different from the source: one style instead of five, so no setting to choose; on narrow windows the folded box instead of the minimap; no header button for "Jump to heading"; nothing for a single heading.

## Capabilities

### New Capabilities
- `page-outline`: the table of contents, going to a heading, jump to heading.

## Non-goals

- The minimap and sticky breadcrumb styles, and a setting to choose a style or turn it off.
- Tables of contents for comments and projects' home pages.
- A table of contents block stored in the page, or folding sections.

## External dependencies

None required: `TableOfContents`, `Accordion`, `Dialog`, `TextField` and `List` exist. Two things to raise with the design system: `PageShell`'s main area is a scroll container that never scrolls, so nothing in it can be sticky (`app.css` undoes it where the list shows); and `TableOfContents` marks the active entry by colour only, without `aria-current`.

## Impact

- `src/editor/outline.ts`, `app/components/{page-outline,read-only-outline}.tsx`, `app/editor/page-editor.tsx`, heading IDs in `app/blocks/block-view.tsx` and `app/editor/editor-blocks.tsx`, `app/routes/{page,task}.tsx`, `app/app.css`, `README.md`.
