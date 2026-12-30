## Why

Code in one colour is hard to read. The Shiki prototype (`9ecbb3f`) coloured most of it, but it was never specified, and:

- Go and Rust, both in the language menu, stay plain: Shiki's web bundle doesn't have them, and each block throws an unhandled error.
- Common names for a language, such as `typescript`, `bash` or `py`, which agents write, get no colours.
- While typing, the coloured copy is drawn a moment after the text. The text itself is transparent, so new characters don't show until then.

Replaces the proposal imported from the other version of this app (`openspec/cloudscape-import/2026-10-29-code-colours`), which used Cloudscape's code view.

## What Changes

- Every language in the menu has colours, SQL included, read-only and while editing, in light and dark mode, also under its common names.
- Colours are drawn together with the text they're for.
- Code longer than 20,000 characters stays plain: it's coloured again on every key, which takes 30 ms at that length.
- Only the languages a page uses are loaded, by name, with Shiki's JavaScript engine instead of its WebAssembly one.

## Capabilities

### Modified Capabilities
- `page-viewer`: "Code colours".
- `block-editor`: "Code colours while editing".

## Non-goals

- `diff` tints and Mermaid diagrams: the next change, from `2026-12-08-code-block-diff-mermaid`.
- More languages in the menu, or line numbers.
- Colours in the server-rendered page: they appear once the page has loaded.

## External dependencies

None. `shiki` is already installed, and `CodeEditorSurface` frames the code.

## Impact

- `app/blocks/code-highlight.tsx`.
- Tests: `tests/app/code-highlight.test.ts`, `tests/e2e/content-layout.spec.ts`.
