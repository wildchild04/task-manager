## ADDED Requirements

### Requirement: Opening the reader
Every page editor except comment editors and comment drafts (task descriptions, library and workspace pages, project home pages, template bodies) SHALL show an icon button named "Read one word at a time" next to its save icon. Pressing it SHALL open the reader in a Modal, paused, reading the editor's current content (unsaved edits included), with the reading range starting at the block holding the caret, or at the title when no block holds it. Play SHALL be focused when the reader opens.

#### Scenario: Open at the caret
- **WHEN** the caret is in the third paragraph and the reader button is pressed
- **THEN** the reader opens paused, showing the third paragraph's first word, with From set to that paragraph

#### Scenario: Unsaved edits are read
- **WHEN** a word is typed into a paragraph and the reader is opened before the save completes
- **THEN** the reader's words include the typed word

#### Scenario: No reader on comments
- **WHEN** a task's comment editor or a comment draft is shown
- **THEN** it has no reader button

### Requirement: One word at a time
The reader SHALL show one word at a time in the same place, with its recognition point (a letter a little left of the middle, counted over its letters and digits: the 1st letter for words of 1, the 2nd for 2–5, the 3rd for 6–9, the 4th for 10–13, the 5th for longer) in the error colour and kept at the centre between two ticks. The heading the word is under SHALL show above it. While paused, the whole sentence holding the current word SHALL show below it.

#### Scenario: Recognition point
- **WHEN** the word "reading" is shown
- **THEN** its third letter "a" is highlighted and centred

#### Scenario: Paused sentence
- **WHEN** the reader is paused on "fox" in "The quick brown fox jumps."
- **THEN** "The quick brown fox jumps." shows below the word

### Requirement: Reading order and content
The reader SHALL read, in order, the page title, then every block depth first: paragraphs, headings, list items, todos, quotes, callouts and toggles (closed toggles' children included) word by word; mentions as their label or the page's current title; sub-pages as "Page:" followed by their title. Image, code, table and reference blocks SHALL each be one visual word (see "Visual blocks"); a table's cells SHALL NOT be read word by word. Comments and pending suggestions (and the blocks inside them) SHALL be skipped. A block's Read as text SHALL be used only for image, code, table and reference blocks.

#### Scenario: Mention and sub-page
- **WHEN** a paragraph reads "See @[Welcome](page:…)" and is followed by a sub-page titled "Notes"
- **THEN** the words are "See", "Welcome", "Page:", "Notes"

#### Scenario: Suggestions are skipped
- **WHEN** a page has a pending insert suggestion between two paragraphs
- **THEN** the reader goes from the first paragraph's last word to the second paragraph's first word

### Requirement: Word timing
At `wpm` words per minute a word SHALL stay `60000 / wpm` ms times its weight. The weight SHALL be ×2 when the word ends a sentence (`.`, `!`, `?`, `…`, optionally followed by closing quotes or brackets) or ×1.5 when it ends with `,`, `;`, `:` or a dash; and ×1.2 for words of more than 8 letters or ×1.5 for more than 12. The last word of a block SHALL weigh at least 2, of a heading at least 2.5, of the title at least 3; a divider SHALL raise the word before it to at least 3; a visual word SHALL weigh 3.

#### Scenario: End of sentence
- **WHEN** the reader plays "Done." at 300 wpm
- **THEN** it stays 400 ms

#### Scenario: Long word with a comma
- **WHEN** the reader plays "internationalization," at 300 wpm
- **THEN** it stays 450 ms (200 ms × 1.5 for its length × 1.5 for the comma)

### Requirement: Reader controls
The reader SHALL have Play/Pause, Previous sentence and Next sentence buttons; a Slider from 100 to 900 words per minute in steps of 25 (default 300), remembered in the browser's local storage; and a ProgressBar showing "Word N of M" within the reading range and the minutes left to the range's end at the current speed. Keys SHALL work anywhere in the reader except inside its Selects and the To review list: Space plays or pauses, Left and Right move to the previous or next sentence, Up and Down change the speed by 25, Escape closes. At the range's end Play SHALL read "Read again" and restart at the range's start.

#### Scenario: Speed with the keys
- **WHEN** the reader is open at 300 wpm and Up is pressed twice
- **THEN** the speed is 350 wpm, and reopening the reader shows 350 wpm

#### Scenario: Next sentence
- **WHEN** the reader is paused on the first word of "One two. Three four." and Right is pressed
- **THEN** it shows "Three"

### Requirement: Reading range
The reader SHALL have "From" and "To" Selects listing, in reading order, the title and every block that gives the reader words, each labelled by its first words (at most 8) or, for a visual block, its Read as text or type label, and described by its type. To SHALL list only blocks at or after From. By default From SHALL be the caret's block (or the nearest such block before it, or the title) and To the last block. Changing From SHALL pause and move to its first word, and set To to the last block when To was before it; changing To SHALL pause and, when the current word is past it, move to To's first word. Playing SHALL stop at the range's last word; previous and next sentence SHALL stay inside the range; the ProgressBar and minutes left SHALL count only the range.

#### Scenario: Read one section
- **WHEN** From is set to the heading "Timing" and To to the last paragraph before the next heading, and Play is pressed
- **THEN** the reader reads from "Timing" to that paragraph's last word and stops there, and the ProgressBar's M is that range's word count

#### Scenario: From moves past To
- **WHEN** To is the second block and From is changed to the fifth
- **THEN** To becomes the last block

### Requirement: Visual blocks
An image, code, table or reference block SHALL show as one word in a visual style: its Read as text in italics with a small badge naming its type (Image, Code with its language when it has one such as "Code: ts", Table, Reference), or, when it has no Read as text, the bare label in brackets ("[Image]", "[Code: ts]"). An image's alt text SHALL NOT be used.

#### Scenario: Image with Read as text
- **WHEN** the reader reaches an image whose Read as text is "Request flow diagram" and whose alt is "arch"
- **THEN** it shows "Request flow diagram" in italics with an "Image" badge, and "arch" is not shown

#### Scenario: Code without Read as text
- **WHEN** the reader reaches a `ts` code block with no Read as text
- **THEN** it shows "[Code: ts]"

### Requirement: To review
The reader SHALL remember the visual blocks it has shown since it opened. When reading reaches the range's end, or Done is pressed, and at least one was shown, the reader SHALL list them in reading order with their type and Read as text (or "No description"), with Close and Read again. Selecting an entry SHALL close the reader, scroll to that block and select it. With none shown, Done SHALL close the reader.

#### Scenario: Jump to a block
- **WHEN** the reader has passed an image and a table and Done is pressed
- **THEN** To review lists the image and the table, and selecting the table closes the reader with the table selected and in view

### Requirement: Closing the reader
Closing the reader (Escape, its close button, Done or Close) SHALL put the caret at the start of the block where reading stopped, or select that block when it's a visual block or the editor can't place a caret in it.

#### Scenario: Caret after reading
- **WHEN** the reader is paused in the fourth paragraph and Escape is pressed
- **THEN** the reader closes and the caret is at the start of the fourth paragraph

### Requirement: Reader accessibility
The changing word SHALL be hidden from assistive technology (`aria-hidden`). The paused sentence SHALL be a polite live region. The reader SHALL open paused, and nothing SHALL move until the user presses Play.

#### Scenario: Opens paused
- **WHEN** the reader opens
- **THEN** the shown word doesn't change until Play is pressed
