## Why

Images are drawn at most the page's width, so the detail in a diagram or a screenshot can't be read without opening its URL in another tab.

Ported from `openspec/cloudscape-import/2026-12-14-image-zoom-modal`. The problem exists here: `.block-image img` is capped at the page's width, and nothing opens the image larger.

## What Changes

- An image block gets a "Zoom" button in its gutter, shown with the "+" and the handle. It sits under the handle, not beside it as in the import: this page's margin has no room for a third button in the row.
- It opens the image over the whole window, scaled down to fit and never scaled up.
- An image larger than the window can be switched to actual size and panned, then back.
- Escape, the close button and a click outside the image close it, and the editor's keys work again at once.

## Capabilities

### Modified Capabilities
- `block-editor`: "Image blocks in the editor" adds the Zoom button and what it opens.

## Non-goals

- Zoom where there is no gutter: the read-only page before the editor loads, comments, drafts, and suggestions' proposed blocks.
- Opening the viewer by clicking the image: a click selects it.
- Zoom levels between fit and actual size, pinch or wheel zoom, rotation, or moving between a page's images.
- Editing the image from the viewer, or changing how it's drawn on the page.
- Zoom in the RSVP reader (`2026-12-14-rsvp-reader-image-zoom`): this app doesn't have the reader.

## External dependencies

Both were requested in the design system as `feature-requests/image-viewer.md` and arrived in 0.6.8:

- `ImageViewer`: a full-window image dialog with fit, actual size and panning. `Dialog` can't stand in: its widest size is `md`, and it always has a padded title and body.
- `zoom_in` and `zoom_out` icons: the catalog had neither.

## Impact

- `package.json`: design system 0.6.8.
- `app/editor/editor-blocks.tsx`: the Zoom button on image blocks, and a `zoom` handle action.
- `app/editor/page-editor.tsx`: opens `ImageViewer` with the image's source and alt text, and takes focus back when it closes.
- `app/app.css`: the button's place, on pointer and touch screens.
- `tests/e2e/images.spec.ts`, and `content-layout.spec.ts`, whose overlap check leaves the button out as it does the other block controls.
- No migration, and no change to what's stored.
