## MODIFIED Requirements

### Requirement: Image blocks in the editor
An image block SHALL show its image at most the page's width. It SHALL never hold the caret: arrow keys SHALL step over it, and Backspace at the start of the block after it SHALL move the caret to the end of the text block before it without deleting it. It SHALL be selected, moved, duplicated, copied and deleted like any block (see "Block selection" and "Acting on selected blocks"); a duplicate SHALL show the same stored image. Its handle menu SHALL offer "Alt text…", which edits the image's alt text as one undo step. Beside the block's handle (with the "+" and handle, shown when the block is active or selected) an image block SHALL show a magnifying-glass button labelled "Zoom".

The "Zoom" button SHALL open a full-viewport modal over the page showing the image fit to the screen: the whole image scaled down to fit, never scaled up past its own size. The modal SHALL be a dialog named by the image's alt text (or "Image" when it has none), with a close button; Escape, the close button and clicking outside the image SHALL close it and return focus to the editor. When the image's natural size is larger than the viewport, the modal SHALL offer switching between fit-to-screen and actual size (1:1): in fit mode the image SHALL show a zoom-in cursor and selecting it SHALL switch to actual size; at actual size the image SHALL show a grab cursor and dragging SHALL pan it, and selecting the toggle again SHALL return to fit. An image whose natural size already fits the viewport SHALL offer no toggle. The modal SHALL NOT change the image, its alt text or the page.

#### Scenario: Backspace after an image
- **WHEN** Backspace is pressed at the start of a paragraph that follows an image
- **THEN** the image stays and the caret is at the end of the text block before it

#### Scenario: Alt text
- **WHEN** "Alt text…" is chosen from an image's handle menu and "Server rack, front view" is entered
- **THEN** the image's alt text is "Server rack, front view", and Cmd/Ctrl+Z restores the previous one

#### Scenario: Zoom an image
- **WHEN** the "Zoom" magnifier beside a selected image's handle is clicked
- **THEN** a modal opens showing the image fit to the screen, and Escape closes it

#### Scenario: Actual size and back
- **WHEN** the zoomed image is larger than the viewport and its actual-size toggle is used, then used again
- **THEN** the image first shows at actual size with a grab cursor that pans it by dragging, then returns to fit-to-screen
