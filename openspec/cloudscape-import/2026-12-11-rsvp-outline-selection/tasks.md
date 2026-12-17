## 1. Sections

- [x] 1.1 `rsvpWords` returns `sections` ({ blockId, level, label, first, last }, the title as level 0) instead of `stops`; `sectionOf(word)`; `nestedSections(i)` for a heading's subsections; `stopAt` maps blocks to their section
- [x] 1.2 Navigation over a set of selected sections: the selected word indexes, next and previous sentence, minutes left, start word for the caret
- [x] 1.3 Unit tests: what a section covers, nested toggles, reading only selected sections, a page without headings

## 2. Reader

- [x] 2.1 Two-column layout: word display and controls on the left, Outline on the right (Select all, Clear all, toggle rows with `aria-pressed`, current row marked)
- [x] 2.2 Read only selected sections; pause on change and move to the next selected section; Play disabled and "Select a section to read" with nothing selected
- [x] 2.3 Remove the From/To selects

## 3. Verify and ship

- [x] 3.1 e2e: Clear all, pick a section and read only it; a heading toggles its subsections; Select all; in Chromium and Firefox
- [x] 3.2 Typecheck, full vitest, build, full Playwright
- [x] 3.3 Archive, merge into main, tell the user to try `/pages/seed-rsvp` and push
