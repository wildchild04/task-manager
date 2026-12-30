## Why

Pages look compressed: every block, headings included, is 2px from the next. Inline code is drawn at the full text size inside a padded box, so it's taller than its line and runs into the words above.

## What Changes

- Paragraphs, headings, quotes, dividers, list items and the page title get space around them, headings more above than below; running text has 26px lines.
- Inline code is a little smaller than the text around it, in a box that fits its line.
- `just seed` adds a "Long read" page to judge this with.

## Capabilities

### Modified Capabilities
- `page-viewer`: adds "Space around text" and "Inline code stays inside its line", for pages and the editor alike.

## Non-goals

- Heading sizes, which are the design system's.
- The 32px the editor keeps on its left for block handles, which the read-only page doesn't have.

## External dependencies

None. The design system's `InlineCode` has the same tall box; `app.css` overrides it here.

## Impact

- `app/app.css`, `scripts/seed-data.ts`, `scripts/seed.ts`, `tests/app/seed.test.ts`, `tests/e2e/text-spacing.spec.ts`.
