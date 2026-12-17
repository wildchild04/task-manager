## 1. Reader

- [x] 1.1 Clicking an image drawn while stopped at visual content opens `ImageZoomModal` with its source and alt text; a fallback (unloaded image) does not
- [x] 1.2 The viewer renders outside the reader's key handler, so Space and the arrows don't reach the reader; Escape closes only the viewer
- [x] 1.3 Closing the viewer focuses the reader's Play/Continue button
- [x] 1.4 Zoom-in cursor on images drawn in the reader

## 2. Tests

- [x] 2.1 e2e: paused at an image, click it, the viewer shows it; Right arrow doesn't move the reader; Escape closes the viewer and the reader stays open with Continue focused

## 3. Verify

- [x] 3.1 Typecheck, vitest, build, full Playwright (Chromium + Firefox)
