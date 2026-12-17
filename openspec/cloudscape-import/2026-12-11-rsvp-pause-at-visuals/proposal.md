## Why

The RSVP reader shows an image, code, table or reference block as one step of its Read as text, and moves on after three word lengths. The user wants to see the visual content itself while reading: reading should stop at it, show the block as the page renders it, and go on when they're ready.

## What Changes

- A "Pause on visual content" toggle in the reader, remembered in the browser's local storage like the speed. Off by default, so the reader behaves as before until it is turned on.
- With it on, a visual block (image, code, table, reference) is shown as the page renders it, in place of its Read as text, and playing stops when it reaches one. Play reads "Continue": it (or Space) moves past the block and plays on.
- With it off, visual blocks show their Read as text (or bare type label) as one timed step, as today.
- Visual blocks shown either way are listed in To review, as today.

## Capabilities

### Modified Capabilities
- `rsvp-reader`: "Visual blocks" shows the rendered block when pausing is on; "Pausing on visual content" is added.

## Non-goals

- Zooming into an image or opening it at full size (task "Add zoom modal to images", to be done separately).
- Editing a visual block from the reader.
- Pausing on some visual types and not others.
- Changing the timing of a visual step when pausing is off.

## Cloudscape gaps

- None new. The toggle is Cloudscape's Toggle. The block is drawn with the app's read-only block views (`Blocks` in `app/blocks/block-view.tsx`), so it looks as it does on the page; its frame (`.rsvp-block`, a height limit with scrolling) uses `--app-*` tokens.

## Impact

- `app/editor/view-block.ts` (new: an editor block as a read-only view block), `tests/editor/view-block.test.ts`.
- `app/components/rsvp-reader.tsx`, `app/app.css` (`.rsvp-block`), `app/editor/page-editor.tsx` (passes how to draw a visual block).
- `tests/e2e/rsvp-reader.spec.ts`.
