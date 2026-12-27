## 1. Design system

- [x] 1.1 Request `ImageViewer` and the zoom icons (`feature-requests/image-viewer.md`)
- [x] 1.2 Upgrade to the release that has them

## 2. Editor

- [x] 2.1 "Zoom" button under an image block's handle, shown with it, on pointer and touch screens
- [x] 2.2 It opens `ImageViewer` with the image's source and alt text; closing gives focus back to the editor with the image still selected

## 3. Verify

- [x] 3.1 e2e: open, fit, actual size, pan and back; close each way; a small image has no size switch; Backspace after closing deletes the image
- [x] 3.2 e2e: the button doesn't overlap the "+", the handle or the image
- [x] 3.3 Typecheck, full vitest, build, full Playwright
