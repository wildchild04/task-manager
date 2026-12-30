## Why

Change reviews and outlines written by agents use `diff` code blocks, which show in one colour, so added and removed lines are hard to tell apart.

Ported from the diff half of `openspec/cloudscape-import/2026-12-08-code-block-diff-mermaid`. The problem exists here: `diff` isn't among the languages with colours.

## What Changes

- In a `diff` (or `patch`) code block, added lines have a green tint and removed ones a red tint, across the block's width, read-only and while editing. The signs stay.
- `@@` lines and file headers are in the secondary text colour.
- `diff` is in the editor's language menu, and the agents' Markdown guide says what it does.

## Capabilities

### Modified Capabilities
- `page-viewer`: "Diffs".
- `block-editor`: "Diffs while editing".
- `agent-api`: "Diffs in the Markdown guide".

## Non-goals

- Mermaid diagrams, the import's other half: a change of its own, as it needs two new packages.
- Syntax colours for the code inside a diff, line numbers, or side-by-side views.

## External dependencies

None. The tints are the design system's success and error colours.

## Impact

- `app/blocks/code-highlight.tsx`, `app/editor/editor-blocks.tsx`, `app/app.css`, `src/domain/blocks/markdown.ts`.
- Tests: `tests/app/{code-highlight.test.ts,block-view.test.tsx}`, `tests/e2e/content-layout.spec.ts`.
