## 1. Wrapping

- [x] 1.1 Code blocks wrap (`pre-wrap`, `overflow-wrap: anywhere`) with no sideways scroll, read-only and in the editor
- [x] 1.2 The editor's coloured copy and editable text wrap the same way in a `minmax(0, 1fr)` grid column
- [x] 1.3 Diff code is block-level at the block's width, so a line's tint covers its wrapped rows

## 2. Tests

- [x] 2.1 E2E: read-only plain, coloured and diff blocks wrap a long line and a long word without sideways scroll; copy gives the code as written
- [x] 2.2 E2E: while editing, a long diff line wraps, its tint covers its rows, and the coloured copy lines up with the text
- [x] 2.3 Update the existing diff tint check that expected a sideways scroll

## 3. Verify

- [x] 3.1 Typecheck, full vitest, build, full Playwright (Chromium + Firefox)
