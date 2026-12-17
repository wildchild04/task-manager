## MODIFIED Requirements

### Requirement: Visual blocks
An image, code, table or reference block SHALL show as one word in a visual style: its Read as text in italics with a small badge naming its type (Image, Code with its language when it has one such as "Code: ts", Table, Reference), or, when it has no Read as text, the bare label in brackets ("[Image]", "[Code: ts]"). An image's alt text SHALL NOT be used. When "Pause on visual content" is on, the block SHALL show as the page renders it instead (see "Pausing on visual content").

#### Scenario: Image with Read as text
- **WHEN** the reader reaches an image whose Read as text is "Request flow diagram" and whose alt is "arch"
- **THEN** it shows "Request flow diagram" in italics with an "Image" badge, and "arch" is not shown

#### Scenario: Code without Read as text
- **WHEN** the reader reaches a `ts` code block with no Read as text
- **THEN** it shows "[Code: ts]"

## ADDED Requirements

### Requirement: Pausing on visual content
The reader SHALL have a Toggle "Pause on visual content", off by default and remembered in the browser's local storage. While it is on and the current word is an image, code, table or reference block, the reader SHALL show that block as the page renders it (its image, its highlighted code, its table with its cells, its referenced block or page), in a frame of limited height that scrolls, in place of the word display; the block SHALL NOT be hidden from assistive technology, and the line below SHALL read "Paused at visual content". Playing SHALL stop when reading reaches such a block. While the current word is such a block, Play SHALL read "Continue"; pressing it or Space SHALL move to the next word and play, or, at the last selected word, end reading as reaching the end of the selected sections does (To review, when a visual block was shown). Turning the toggle on or off SHALL NOT move the reader. To review SHALL list the visual blocks shown either way.

#### Scenario: Playing stops at an image
- **WHEN** "Pause on visual content" is on and the reader plays into an image
- **THEN** playing stops, the image shows as it does on the page, and Play reads "Continue"

#### Scenario: Continue
- **WHEN** the reader is stopped at an image with "Pause on visual content" on and Space is pressed
- **THEN** the reader shows the word after the image and is playing

#### Scenario: Off reads as before
- **WHEN** "Pause on visual content" is off and the reader plays into an image whose Read as text is "Request flow diagram"
- **THEN** it shows "Request flow diagram" with an "Image" badge and moves on by itself

#### Scenario: Remembered
- **WHEN** "Pause on visual content" is turned on and the reader is closed and opened again
- **THEN** the toggle is on
