## Why

On a long page or task description with agent suggestions, the suggestions are hard to find: each one is a yellow box in place, and the page says only how many there are ("5 suggestions to review"). The outline says nothing about where they are. The user asked for blocks under review to stand out, also in every table of contents style (Notion work task c3089278). Six marking styles were prototyped (branch `suggestion-marks-prototype`): yellow shade, change bar, overview ruler, margin badge, highlighter and review mode. The user chose the **margin badge** as the only style.

## What Changes

- **Margin badges**: beside each pending suggestion (at its target, the block it would replace or delete, when there is one), a small badge with the author's initial and a yellow pencil (✎) sits in the gap right of the document, like a comment bubble. Choosing it goes to the suggestion. Where the document column leaves no gap, the badge sits on the block's top-right corner instead.
- **Previous and next suggestion**: the "N suggestions to review" bar gets ↑ and ↓ buttons, and Mod+Alt+[ / ] do the same. They scroll the previous or next suggestion below the top bar, wrapping around at the ends, and flash it and its target yellow. The bar sticks below the top bar while the page scrolls, so the buttons stay at hand.
- **Counts in the outline**, per section (the heading before the suggestion), in every style:
  - Right rail: "✎ 2" after the heading, in yellow.
  - Minimap: the section's line turns yellow; its list shows a "✎ 2" count.
  - Inline contents: a "✎ 2" count after the link.
  - Sticky breadcrumb: "✎ 1 here · 5 on the page" with the previous and next buttons.
  - Jump to heading: each heading's count as an option tag ("✎ 2 suggestions"), and an "Only sections with suggestions" toggle.
- The pencil is yellow wherever it shows.
- Dev seed: a "Suggestions" sample page with pending suggestions (insert, replace and delete) under several headings.

## Capabilities

### Modified Capabilities
- `agent-suggestions`: new requirement "Finding suggestions on a page".
- `document-outline`: new requirement "Suggestions in the outline".
- `dev-data`: new requirement "Suggestions sample page".

## Non-goals

- The other prototyped styles (yellow shade, change bar, overview ruler, highlighter, review mode) and a setting to choose between styles.
- Marking edits agents made directly (only pending suggestions are marked).
- Badges or counts for comments, transition suggestions or grouping suggestions.
- Grouping several suggestions on the same block into one badge.

## Cloudscape gaps

- The margin badges are custom buttons positioned absolutely in the document column and styled with the `--app-*` tokens: Cloudscape has no annotation or comment-bubble component.
- `AnchorNavigation` (the right rail) takes only text as `info` and can't style it, so its counts are coloured by a generated stylesheet that matches the links by href. Its pencil and count are both yellow (one string).
- Autosuggest option `tags` are plain strings and take no class, so in the jump dialog the counts are coloured from a wrapper with a class-substring selector on Cloudscape's tag class (`[class*="awsui_tags_"]`, with `!important`). A Cloudscape update could drop it; the count still shows, just not yellow.
- The suggestion flash is a custom CSS animation.

## Impact

- New: `app/lib/suggestion-marks.ts` (pure: per-section counts, stepping, badge placement), `app/components/suggestion-marks.tsx` (reading suggestions from the DOM, badges, previous/next, outline counts).
- Changed: `app/components/document-outline.tsx` (marks in every style, jump dialog filter), `app/editor/page-editor.tsx` (bar buttons), `app/app.css`, `scripts/seed-data.ts`, `scripts/seed.ts`.
- Tests: unit tests for the pure helpers, seed tests; e2e `tests/e2e/suggestion-marks.spec.ts`.
