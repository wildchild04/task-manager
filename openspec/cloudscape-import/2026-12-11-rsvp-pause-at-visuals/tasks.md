## 1. Drawing a visual block

- [x] 1.1 `viewBlockOf(state, id, { imageSource, references })`: an editor block and its children as a read-only `ViewBlock` (sub-pages, references, image sources; comments and suggestions left out)
- [x] 1.2 Unit tests: an image's source, a table with its rows and cells, a reference's target or missing, a sub-page

## 2. Reader

- [x] 2.1 "Pause on visual content" Toggle, remembered in local storage (`ntm_rsvp_pause_visual`), off by default
- [x] 2.2 With it on: the current visual block is drawn in `.rsvp-block` (not hidden from assistive technology); playing stops on reaching it; Play reads "Continue" and moves past it and plays; at the end it finishes as before
- [x] 2.3 With it off: unchanged

## 3. Verify and ship

- [x] 3.1 e2e: with the toggle on, playing stops at the image, which shows as an image; Continue goes on; the toggle is remembered; To review still lists it; in Chromium and Firefox
- [x] 3.2 Typecheck, full vitest, build, full Playwright
- [x] 3.3 Archive, merge into main, tell the user to try `/pages/seed-rsvp` and push
