## Why

Long lines in code blocks run past the block's right edge and need a sideways scroll. Separately, the Shiki prototype (`9ecbb3f`) replaced the read-only code block's frame, dropping its language and copy button, which `page-viewer` requires.

Ported from `openspec/cloudscape-import/2026-12-16-code-block-wrap`.

## What Changes

- Code blocks of every language wrap long lines and break long words, read-only and while edited. In the editor, the coloured copy wraps at the same points as the text.
- Read-only code blocks show their language and copy button again, in the design system's `CodeEditorSurface`, as the editor does.
- Wrapping is visual only: copying gives the code as written.

## Capabilities

### Modified Capabilities
- `page-viewer`, `block-editor`: long code lines wrap.

## Non-goals

- A toggle between wrapping and scrolling, or line numbers.
- Diff tints and Mermaid diagrams, which the imported spec also mentions: this app doesn't have them yet.

## External dependencies

None: `CodeEditorSurface` has a `wrap` prop.

## Impact

- `app/app.css`, `app/blocks/block-view.tsx`, `app/editor/editor-blocks.tsx`, `tests/e2e/content-layout.spec.ts`.
