## 1. Finding suggestions

- [x] 1.1 `app/lib/suggestion-marks.ts`: `countBySection`, `stepSuggestion`, `badgePlace`, `suggestionCount` (pure)
- [x] 1.2 `app/components/suggestion-marks.tsx`: read pending suggestions and their targets and sections from the document, kept in sync with edits and resizing
- [x] 1.3 Margin badges in the gap right of the document, on the block's corner where there is no gap; choosing one goes to the suggestion
- [x] 1.4 Previous / next suggestion: buttons on the suggestions bar, Mod+Alt+[ / ], the yellow flash; the bar sticks below the top bar

## 2. Outline

- [x] 2.1 Right rail counts (AnchorNavigation `info`, yellow)
- [x] 2.2 Minimap yellow lines and list counts; inline contents counts
- [x] 2.3 Sticky breadcrumb: counts here and on the page, previous / next
- [x] 2.4 Jump to heading: count tags and "Only sections with suggestions"

## 3. Dev data

- [x] 3.1 "Suggestions" seed page with five pending suggestions under several headings; seed result and message

## 4. Tests

- [x] 4.1 Unit: helpers; seed
- [x] 4.2 e2e: badges and going to a suggestion, corner badges on a narrow column, counts in the rail (yellow), inline contents, minimap and breadcrumb, previous / next and the shortcut, jump dialog counts and filter

## 5. Verify

- [x] 5.1 Typecheck, full vitest, build, full Playwright (Chromium + Firefox)
