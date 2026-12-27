## MODIFIED Requirements

### Requirement: Image blocks in the editor
An image block SHALL show its image at most the page's width. It SHALL never hold the caret, but it SHALL be an arrow-key stop: an arrow key leaving a text block toward it SHALL select the image (as a block selection), and while it alone is selected the arrow keys SHALL go on to the next stop. A click on the image SHALL select it (Shift+click extends the block selection). Backspace at the start of the block after it, and Delete at the end of the block before it, SHALL select the image without deleting it (an empty paragraph after it SHALL go on Backspace); Backspace or Delete on the selected image SHALL delete it. It SHALL be selected, moved, duplicated, copied and deleted like any block (see "Block selection" and "Acting on selected blocks"); a duplicate SHALL show the same stored image. Its handle menu SHALL offer "Alt text…", which edits the image's alt text as one undo step.

An image block SHALL also have a "Zoom" button, shown with its handle. It SHALL open a dialog over the whole window, named by the image's alt text ("Image" when it has none), showing the whole image scaled down to fit and never scaled up. When the image's natural size is larger than the space the dialog has for it, the dialog SHALL offer switching to actual size, where dragging pans the image, and back; otherwise it SHALL offer no switch. Escape, the close button and a click outside the image SHALL close it, leaving the image selected and the editor's keys working. Zooming SHALL NOT change the page or add an undo step.

#### Scenario: Backspace after an image
- **WHEN** Backspace is pressed at the start of a paragraph that follows an image
- **THEN** the image stays, selected; a second Backspace deletes it and the caret is at the end of the text block before it

#### Scenario: Arrowing through an image
- **WHEN** ↓ is pressed on the last line of a paragraph followed by an image, then ↓ again
- **THEN** the first press selects the image and the second puts the caret in the text block after it

#### Scenario: Clicking an image
- **WHEN** an image is clicked
- **THEN** it is selected, and Backspace deletes it

#### Scenario: Alt text
- **WHEN** "Alt text…" is chosen from an image's handle menu and "Server rack, front view" is entered
- **THEN** the image's alt text is "Server rack, front view", and Cmd/Ctrl+Z restores the previous one

#### Scenario: Zooming an image
- **WHEN** an image is selected and its "Zoom" button is clicked
- **THEN** a dialog shows the whole image over the window; Escape closes it, and Backspace then deletes the image, still selected

#### Scenario: Actual size and back
- **WHEN** the zoomed image is larger than the window and is switched to actual size
- **THEN** it shows at its natural size and dragging pans it; switching again fits it to the window

#### Scenario: Zooming a small image
- **WHEN** an image smaller than the window is zoomed
- **THEN** it shows at its natural size, with no switch
