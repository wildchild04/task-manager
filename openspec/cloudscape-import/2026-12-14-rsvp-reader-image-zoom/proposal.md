## Why

With "Pause on visual content" on, the RSVP reader stops at an image and draws it as the page does, at most the reader's width and inside a frame of limited height. A detailed image (a diagram, a screenshot) can't be read there, and the image zoom viewer the editor already has (change `image-zoom-modal`) is only reachable from the editor's gutter. The user wants to click the image while the reader is paused on it and see it in the zoom viewer (Notion task b0d74788).

## What Changes

- While the reader is stopped at visual content, clicking an image drawn there SHALL open the existing image zoom viewer (`ImageZoomModal`) over the reader, with the image's source and alt text. The image SHALL show a zoom-in cursor.
- While the viewer is open, keys SHALL NOT reach the reader (Space, the arrows don't play, pause or move it), and Escape SHALL close only the viewer, leaving the reader open where it was.
- Closing the viewer SHALL put focus back on the reader's Play/Continue button, so the reader keys work at once.
- An image that failed to load (its fallback) SHALL NOT open the viewer.

## Capabilities

### Modified Capabilities
- `rsvp-reader`: a new requirement "Zooming an image while paused".

## Non-goals

- Zoom while "Pause on visual content" is off: the reader then shows the image's Read as text, not the image.
- Zoom from other read-only block views (SSR page body, task diagnostics, templates, comments).
- A keyboard entry point to the viewer from the reader (a separate Zoom button); the request is to click the image.
- Changes to the viewer itself (fit/actual size, panning).

## Cloudscape gaps

- None new: the viewer is the app's own full-viewport overlay from `image-zoom-modal` (Cloudscape has no full-screen image viewer); it opens over the reader's Cloudscape `Modal`.

## Impact

- `app/components/rsvp-reader.tsx`: a click handler on the drawn visual block opens `ImageZoomModal`, rendered outside the reader's key-handling element; focus goes back to Play on close.
- `app/app.css`: zoom-in cursor on images drawn in the reader.
- Tests: an e2e test in `tests/e2e/rsvp-reader.spec.ts`.
