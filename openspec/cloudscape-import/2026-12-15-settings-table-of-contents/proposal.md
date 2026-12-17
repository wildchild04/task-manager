## Why

Long pages and task descriptions have no way to see what they contain or to move between their sections. Exploration d2fc2f11 compared SuperLoop's outline rail with other content-overview patterns and prototyped five table of contents styles; the user wants to keep all five and choose between them in a new settings page, the app's first customization setting (Notion work task 295d3024).

## What Changes

- A **Settings** page at `/settings`, opened from a Settings item in the top bar. Its first section, "Reading", has one setting: **Table of contents**, a choice of Right rail (default), Minimap, Inline contents, Sticky breadcrumb or Off. Settings SHALL be stored in the browser's localStorage behind one settings module, so they can move to a database table later without changing the code that reads them.
- A **document outline** on library pages, workspace pages and task descriptions, read from the document's headings and following edits:
  - Right rail: an "On this page" list beside the document, sticky, highlighting the current section; on windows narrower than 1200px the minimap shows instead.
  - Minimap: a short line per heading on the right edge, longer for higher levels, the current one highlighted; hovering or focusing it shows the list.
  - Inline contents: a collapsible "Contents" box above the body.
  - Sticky breadcrumb: a bar at the top of the document showing the current heading and the headings it sits under.
  - Off: none of these.
  - Choosing an entry scrolls its heading under the top bar, flashes it and, in the editor, puts the caret at its end.
- **Jump to heading**: whatever the style, Mod+Shift+O or a search icon in the header opens a picker that filters the headings as you type; choosing one goes to it. The search icon sits in the header actions directly left of Delete.
- Heading elements get the id `toc-<blockId>`, read-only and in the editor.
- Dev seed: a "Table of contents" sample page with nested headings and enough text to scroll.

## Capabilities

### New Capabilities
- `settings`: the settings page, the Table of contents setting, browser-local storage.
- `document-outline`: the five outline styles, current-section tracking, going to a heading, jump to heading.

### Modified Capabilities
- `app-shell`: requirement "App shell and navigation" (top bar Settings item).
- `block-editor`: requirement "Page header actions" (jump-to-heading icon before Delete).
- `dev-data`: new requirement "Table of contents sample page".

## Non-goals

- A database table for settings, or settings shared across browsers and devices.
- A real `/toc` block in the document model: the inline style is a view, not stored content, and agents' Markdown is unchanged.
- Moving the dark mode switch into Settings.
- Collapsing (folding) sections from the outline.
- Outlines for comments, templates, project homes or code review tabs.

## Cloudscape gaps

- The minimap's heading lines and its hover list are custom elements (plain buttons) styled with the `--app-*` tokens: Cloudscape has no minimap.
- The sticky breadcrumb bar and the right rail's sticky column are custom layout (CSS `position: sticky`) around Cloudscape `BreadcrumbGroup` and `AnchorNavigation`; Cloudscape's AppLayout tools drawer is per shell, not per page, and would hide the rail behind a toggle.
- The heading flash is a custom CSS animation.
- `AnchorNavigation` is used in controlled mode (`activeHref`) with our own scroll tracking, because its scroll-spy needs anchors present at mount and the editor changes headings while you type.

## Impact

- New: `app/lib/settings.ts` (settings module and `useSetting` hook), `app/lib/outline.ts` (pure outline helpers), `app/components/document-outline.tsx` (styles, hooks, jump picker), `app/routes/settings.tsx`.
- Changed: `app/routes.ts`, `app/routes/shell.tsx` (Settings item), `app/routes/page.tsx` and `app/routes/task.tsx` (outline and jump icon), `app/blocks/typography.tsx`, `app/blocks/block-view.tsx`, `app/editor/editor-blocks.tsx` (heading ids), `app/app.css`, `scripts/seed-data.ts`, `scripts/seed.ts`.
- Tests: unit tests for the settings module and outline helpers, seed tests; e2e for the settings page, each style, jump to heading and the header order.
