## Why

On a long page, agents' suggestions are hard to find: the page says how many there are, not where.

Ported from `openspec/cloudscape-import/2026-12-16-find-suggestions`.

## What Changes

- The bar saying how many suggestions there are stays in view while the page scrolls, with Previous and Next, also on the keyboard. Going to one opens the toggles around it and marks it for a moment.
- Each block with a suggestion about it has a badge with the agent's initial.
- The table of contents and "Jump to heading" say how many suggestions each section has; the latter can list only those sections.
- A "Suggestions" sample page.

Different from the source: only this app's two table of contents layouts; badges are placed by CSS inside their block rather than measured; suggestions inside closed toggles are reached too, by opening them; from the end of the page, where several can't scroll up to the bar, stepping goes on from the last one gone to.

## Capabilities

### Modified Capabilities
- `agent-suggestions`: adds Finding suggestions on a page.
- `page-outline`: adds Suggestions in the table of contents. (Builds on the `page-outline` change, which must be archived first.)
- `dev-data`: adds Suggestions sample page.

## Non-goals

- Badges or counts for comments, or for suggested actions (renames, deletions, transitions), which show in their own bars.
- Marking what agents changed directly.
- Finding suggestions across pages.

## External dependencies

None required. `TableOfContents` takes only text, so its counts are part of the label ("Goals ✎ 1") and can't be coloured or named for screen readers: requested in the design system as `feature-requests/table-of-contents-item-meta.md`. The badges and other counts are `Chip`s.

## Impact

- `src/editor/suggestion-marks.ts`, `app/components/suggestion-badge.tsx`; `app/components/{page-outline,read-only-outline}.tsx`, `app/editor/{page-editor,editor-blocks}.tsx`, `app/app.css`, `scripts/seed-data.ts`.
