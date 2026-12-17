## 1. Reader

- [x] 1.1 `setSections(sections, selected, row, on)` in `src/editor/rsvp.ts`; toggling uses it
- [x] 1.2 Outline rows: an add (green check) / remove (red X) icon button at the start, shown on hover or focus, sliding the label right
- [x] 1.3 Clicking (or Enter/Space on) a row moves the reader, paused, to the section's first word, selecting it (and its nested headings) first when needed

## 2. Tests

- [x] 2.1 Unit: `setSections` on and off, nested headings, title row
- [x] 2.2 e2e: outline steps use the icon buttons; clicking a row moves the reader there; clicking a deselected row selects it

## 3. Verify

- [x] 3.1 Typecheck, vitest, build, full Playwright (Chromium + Firefox)
