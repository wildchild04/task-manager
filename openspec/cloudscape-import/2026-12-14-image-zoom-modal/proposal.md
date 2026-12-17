## Why

Images on a page are drawn at most the page's width, so a detailed image (a diagram, a screenshot) can't be seen at full size without opening its URL in another tab (Notion task 6e58987c). The user wants to open an image in a zoom modal and, when the image is bigger than the screen, see it at its actual size and pan around it.

## What Changes

- An image block SHALL show a magnifying-glass "Zoom" button in its left gutter, beside the block's handle (with the "+" and the drag handle), shown when the block is active or selected.
- Clicking it SHALL open a full-viewport zoom modal over the page that shows the image fit to the screen (the whole image scaled down to fit, never scaled up past its own size), with the image's alt text as the dialog's accessible name.
- When the image's natural size is larger than the viewport, the modal SHALL let the viewer switch between fit-to-screen and actual size (1:1): the image shows a zoom-in cursor in fit mode, and in actual-size mode a grab cursor that pans the image by dragging. An image that already fits SHALL offer no zoom toggle.
- Escape, a close button and clicking the backdrop SHALL close the modal and return focus to the editor.

## Capabilities

### Modified Capabilities
- `block-editor`: "Image blocks in the editor" adds the gutter Zoom button and the zoom modal's behaviour.

## Non-goals

- Zoom on the read-only, non-editor renderer (SSR page body, task diagnostics, templates, comments): those have no block gutter, so there is no entry point there. This change is editor-only.
- Changing how images are drawn inline on the page, how they are added, or their storage.
- Pinch/wheel zoom levels between fit and 1:1, rotation, or a gallery/next-previous across multiple images.
- Editing the image (crop, replace) from the modal.

## Cloudscape gaps

- No Cloudscape component is a full-viewport image viewer: Cloudscape `Modal` is width-capped and padded, which can't show an image fit to the whole screen or host actual-size panning. The modal is the app's own overlay (`role="dialog"`, `aria-modal`, Escape/backdrop/close, focus restored on close), styled with the `--app-*` tokens; its controls (close, the fit/actual toggle) and the gutter "Zoom" button stay Cloudscape `Button`s (the `zoom-in` icon).

## Impact

- `app/editor/image-zoom.tsx` (new): the `ImageZoomModal` overlay and the pure `isZoomable(natural, viewport)` helper.
- `app/editor/editor-blocks.tsx`: `HandleActions` gains a `zoom` action; `BlockFrame` renders the gutter "Zoom" magnifier on image blocks.
- `app/editor/page-editor.tsx`: the `zoom` handle action opens the modal with the image's resolved source and alt text, and renders the modal.
- `app/app.css`: the gutter magnifier placement plus the overlay, image and cursor styles.
- Tests: a unit test for `isZoomable`, and an e2e test in `tests/e2e/images.spec.ts` (click the gutter Zoom button, the modal shows the image, toggle to actual size and pan, close with Escape).
