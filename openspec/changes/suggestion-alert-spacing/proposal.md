## Why

The "Suggestion approved" (or rejected) confirmation touches what's above it.

Ported from `openspec/cloudscape-import/2026-10-30-suggestion-alert-spacing`.

## What Changes

- The confirmation gets 12px above and 8px below, on tasks and pages alike.

## Capabilities

### Modified Capabilities
- `agent-suggestions`: "Undoing an approval or rejection" asks for the space.

## Non-goals

- Other alerts in the editor.
- Changes for the imported `suggestion-table-scroll` and `table-no-scrollbar`: neither bug exists here, since the design system's `DocumentTable` scrolls inside its frame and keeps its controls outside it. `tests/e2e/content-layout.spec.ts` covers both.

## External dependencies

None.

## Impact

- `app/editor/page-editor.tsx`, `app/app.css`, `tests/e2e/content-layout.spec.ts`.
