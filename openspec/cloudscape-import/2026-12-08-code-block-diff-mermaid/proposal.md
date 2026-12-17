## Why

The `show-me` skill writes CR review narratives and change outlines with ```` ```diff ```` blocks and ```` ```mermaid ```` diagrams. Today both render as plain monospace: Cloudscape's code view has no highlighter for either, so a diff has no added/removed colours and a diagram shows as its source. Pages that need a diagram fall back to PNG uploads. The decision (exploration "humanlayer skills") is to render both inside the existing code block, the way Notion does, so content stays plain Markdown fences and pages already written render once this ships.

## What Changes

- `diff` code blocks tint lines starting with `+` green and `-` red (the sign kept), in the page viewer and in the editor's coloured copy under the text, from Cloudscape tokens, light and dark.
- `mermaid` code blocks show the diagram: in the viewer with a Code / Preview toggle (Preview by default); in the editor below the still-editable code, redrawn shortly after typing stops. A parse error shows the code and a short error. The diagram follows light/dark mode. Mermaid is loaded with dynamic `import()` only when a Mermaid block is shown.
- Security: Mermaid runs with `securityLevel: "strict"`, and its SVG is sanitised with DOMPurify (SVG profile) before it's inserted.
- The editor's language menu offers `diff`, `mermaid` and `text`.
- `get_markdown_guide`'s code entry says that `diff` and `mermaid` render, so agents use them.
- New dependencies: `mermaid` and `dompurify` (approved by the user).

## Capabilities

### Modified Capabilities
- `page-viewer`: the `code` renderer row, and a new requirement for diff and Mermaid code blocks.
- `block-editor`: the code block's language list and colours, and a new requirement for diff and Mermaid while editing.
- `agent-api`: the Markdown guide's code block entry.

## Non-goals

- New block types (`diagram`, `diff`) or new Markdown syntax; the agent API, MCP, `suggest` and stored content are unchanged.
- HTML artifacts (keep using PNG uploads for anything else).
- Side-by-side diff panes, file headers, diagram captions or sizing, zoom or pan.
- Syntax colours inside diff lines, and better `tsx` highlighting.

## Cloudscape gaps

- Cloudscape's code view has no `diff` highlighter: the app draws its own line tints, with Cloudscape's `--app-success-bg`/`--app-error-bg` style tokens (`app/theme-tokens.ts`).
- Cloudscape has no diagram component: Mermaid draws the SVG; the Code / Preview choice is a Cloudscape `SegmentedControl`, and the error is Cloudscape `Box` text in the error colour.

## Impact

- `app/blocks/code-highlight.tsx`: a `diff` highlighter in `LOADERS` (app code, no Ace).
- New `app/blocks/mermaid-diagram.tsx`: lazy Mermaid + DOMPurify loader, a serialised render queue per theme, and the diagram/error component.
- `app/blocks/block-view.tsx` (`CodeView`): the Mermaid toggle; `app/editor/editor-blocks.tsx`: `CODE_LANGUAGES` and the preview below the code.
- `app/app.css`: diff line tints and diagram layout.
- `src/domain/blocks/markdown.ts`: the guide's code entry.
- `package.json`: `mermaid`, `dompurify`.
- Tests: unit tests for the diff highlighter and the guide; Playwright for diff tints, Mermaid preview/toggle/error/dark mode, and the editor preview.
