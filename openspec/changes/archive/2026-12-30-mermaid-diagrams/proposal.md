## Why

A `mermaid` code block shows only its source, so a page that needs a diagram has to carry an uploaded picture that nobody can edit.

Ported from the Mermaid half of `openspec/cloudscape-import/2026-12-08-code-block-diff-mermaid`.

## What Changes

- A `mermaid` code block shows its diagram under the code, read-only and while editing, in light and dark mode.
- While the code can't be drawn, it says why and keeps the last drawing, faded.
- `mermaid` is in the editor's language menu, and the agents' Markdown guide says what it does.
- Unlike the import, read-only blocks have no Code / Preview choice: the diagram is under the code everywhere, so a page looks the same before and after the editor takes over.

## Capabilities

### Modified Capabilities
- `page-viewer`: "Diagrams".
- `block-editor`: "Diagrams while editing".
- `agent-api`: "Diagrams in the Markdown guide".

## Non-goals

- Hiding a diagram's code, zooming a diagram, or saving it as a picture.
- Links, callbacks and pictures inside diagrams.
- Diagrams in the server-rendered page, which shows the code.

## External dependencies

No design-system components are missing. Two new packages, approved by the user: `mermaid` 13, which draws SVG without touching the page, and `dompurify`. Both load with the first diagram shown.

## Impact

- New `app/blocks/mermaid-diagram.tsx`; `app/blocks/block-view.tsx`, `app/editor/editor-blocks.tsx`, `app/app.css`, `src/domain/blocks/markdown.ts`, `package.json`.
- Tests: `tests/app/mermaid-diagram.test.ts`, `tests/e2e/content-layout.spec.ts`.
