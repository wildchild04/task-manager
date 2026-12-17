## 1. Diff

- [x] 1.1 `diff` highlighter in `LOADERS`: one span per line, classed added / removed / plain, `+`/`-` kept
- [x] 1.2 CSS tints from Cloudscape tokens, full width when scrolled, aligned in the editor's layered copy, light and dark

## 2. Mermaid

- [x] 2.1 Add `mermaid` and `dompurify`; lazy loader with `securityLevel: "strict"`, SVG text labels, a serialised render queue that sets the theme per render
- [x] 2.2 Sanitise the SVG with DOMPurify (SVG profile) before inserting it
- [x] 2.3 Viewer: Code / Preview toggle in the header, Preview by default, code shown until drawn and on the server, code + short error on a parse error, redraw on mode change
- [x] 2.4 Editor: diagram below the editable code, debounced redraw, not editable, error below the code

## 3. Languages and guide

- [x] 3.1 `CODE_LANGUAGES` gets `diff`, `mermaid`, `text`
- [x] 3.2 `get_markdown_guide` code entry mentions `diff` and `mermaid`

## 4. Verify

- [x] 4.1 Unit tests: diff highlighter, guide entry
- [x] 4.2 Playwright: diff tints (viewer, editor), Mermaid preview/toggle/error/dark mode/sanitising, editor preview
- [x] 4.3 show-me test content screenshots in light and dark
- [x] 4.4 Typecheck, full vitest, build, full Playwright (Chromium + Firefox)
