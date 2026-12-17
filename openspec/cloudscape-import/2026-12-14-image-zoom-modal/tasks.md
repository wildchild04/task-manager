## 1. Modal

- [x] 1.1 `ImageZoomModal` overlay: full-viewport dialog, fit-to-screen image, close button, Escape and backdrop close, focus restored on close
- [x] 1.2 Actual-size toggle when the image is bigger than the viewport: zoom-in cursor in fit mode, grab cursor and drag-to-pan at actual size
- [x] 1.3 Pure `isZoomable(natural, viewport)` helper

## 2. Menu wiring

- [x] 2.1 `HandleMenuItem` gains optional `iconName`, passed through `handleItem`
- [x] 2.2 "Zoom" item on a single image block's handle menu (zoom-in icon) opens the modal with the image's resolved source and alt text

## 3. Tests

- [x] 3.1 Unit: `isZoomable` for images smaller, equal and larger than the viewport
- [x] 3.2 e2e: open Zoom from an image's menu, the modal shows the image, toggle to actual size and back, close with Escape

## 4. Verify

- [x] 4.1 Typecheck, vitest, build, full Playwright (Chromium + Firefox)
