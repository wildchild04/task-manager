## Why

Long lines in code blocks, diffs especially, run past the block's right edge and have to be read with a sideways scroll bar (Notion task 4af04512, "[bug] text should wrap around"). The user wants every code block to wrap instead.

## What Changes

- Code blocks of every language wrap long lines (`white-space: pre-wrap`) instead of scrolling sideways, read-only and while edited; a word wider than the block breaks where it has to (`overflow-wrap: anywhere`).
- Diff blocks are no longer sized to their longest line: each line's tint covers all its wrapped rows, edge to edge.
- In the editor, the coloured copy under the text wraps at the same points as the text, so colours and caret stay aligned.
- Wrapping is visual only: the copy button and the block's text keep the code as written.

## Capabilities

### New Capabilities

### Modified Capabilities
- `page-viewer`: code blocks wrap long lines; diff tints cover wrapped rows instead of spanning a sideways scroll.
- `block-editor`: code blocks wrap long lines while edited, the coloured copy wrapping with the text.

## Impact

- `app/app.css` (code block and diff rules) only; no markup or data changes.
- E2E: `tests/e2e/code-diagrams.spec.ts`.

## Cloudscape gaps

None new: code blocks already use the app's own `pre` styled with Cloudscape tokens (Cloudscape's code view isn't editable and has no diff highlighter). Cloudscape's own code view has a line-wrap option; ours now always wraps.

## Non-goals

- A per-block or per-user toggle between wrapping and scrolling.
- Line numbers, or marking where a line wrapped.
- Changing how tables or other wide content scroll.
