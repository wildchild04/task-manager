## ADDED Requirements

### Requirement: Choosing sections from the outline
The reader SHALL show an Outline on the right side of its Modal, beside the word display and controls. The outline SHALL have one row per heading of the page, in page order, indented by heading level, and a first row labelled with the page title for the blocks before the first heading. A row's section is its heading (or the title) and the blocks after it up to the next heading of any level. Clicking a row SHALL toggle its section; clicking a heading row SHALL also set every heading nested under it (the following headings of a deeper level, up to the next heading of the same or a higher level) to the same state. Selected rows SHALL show in the selected colour, without checkboxes, and SHALL be toggle buttons with `aria-pressed` for assistive technology. "Select all" and "Clear all" buttons SHALL select and deselect every row. When the reader opens every row SHALL be selected (the whole page). The reader SHALL read only the words of the selected sections, in page order; playing, previous and next sentence SHALL move only through them, and the ProgressBar, the minutes left and To review SHALL count only them. Changing the selection SHALL pause; when the current word is no longer in a selected section, the reader SHALL move to the first word of the next selected section (or the last one before it). The row holding the current word SHALL be marked. With nothing selected, Play SHALL be disabled and the reader SHALL say "Select a section to read". A page without headings SHALL have only the title row.

#### Scenario: Read one section
- **WHEN** "Clear all" is pressed, the row "Timing" is clicked and Play is pressed
- **THEN** the reader reads from "Timing" to the last word before the next heading and stops there, and the ProgressBar's M is that section's word count

#### Scenario: A heading toggles its subsections
- **WHEN** an H2 row with two H3 rows under it is clicked while all are selected
- **THEN** the H2 and both H3 rows are deselected, and clicking one H3 row selects only it

#### Scenario: Skipping a deselected section
- **WHEN** the second of three sections is deselected and the reader plays from the first
- **THEN** after the first section's last word it shows the third section's heading

#### Scenario: Nothing selected
- **WHEN** "Clear all" is pressed
- **THEN** Play is disabled and "Select a section to read" shows, and "Select all" selects every row again

## MODIFIED Requirements

### Requirement: Opening the reader
Every page editor except comment editors and comment drafts (task descriptions, library and workspace pages, project home pages, template bodies) SHALL show an icon button named "Read one word at a time" next to its save icon. Pressing it SHALL open the reader in a Modal, paused, reading the editor's current content (unsaved edits included), with every section of the outline selected (the whole page) and reading starting at the block holding the caret, or at the title when no block holds it. Play SHALL be focused when the reader opens.

#### Scenario: Open at the caret
- **WHEN** the caret is in the third paragraph and the reader button is pressed
- **THEN** the reader opens paused, showing the third paragraph's first word, with every outline row selected

#### Scenario: Unsaved edits are read
- **WHEN** a word is typed into a paragraph and the reader is opened before the save completes
- **THEN** the reader's words include the typed word

#### Scenario: No reader on comments
- **WHEN** a task's comment editor or a comment draft is shown
- **THEN** it has no reader button

### Requirement: Reader controls
The reader SHALL have Play/Pause, Previous sentence and Next sentence buttons; a Slider from 100 to 900 words per minute in steps of 25 (default 300), remembered in the browser's local storage; and a ProgressBar showing "Word N of M" within the selected sections and the minutes left to their end at the current speed. Keys SHALL work anywhere in the reader except inside the outline and the To review list: Space plays or pauses, Left and Right move to the previous or next sentence, Up and Down change the speed by 25, Escape closes. At the end of the selected sections Play SHALL read "Read again" and restart at the first selected section.

#### Scenario: Speed with the keys
- **WHEN** the reader is open at 300 wpm and Up is pressed twice
- **THEN** the speed is 350 wpm, and reopening the reader shows 350 wpm

#### Scenario: Next sentence
- **WHEN** the reader is paused on the first word of "One two. Three four." and Right is pressed
- **THEN** it shows "Three"

### Requirement: To review
The reader SHALL remember the visual blocks it has shown since it opened. When reading reaches the end of the selected sections, or Done is pressed, and at least one was shown, the reader SHALL list them in reading order with their type and Read as text (or "No description"), with Close and Read again. Selecting an entry SHALL close the reader, scroll to that block and select it. With none shown, Done SHALL close the reader.

#### Scenario: Jump to a block
- **WHEN** the reader has passed an image and a table and Done is pressed
- **THEN** To review lists the image and the table, and selecting the table closes the reader with the table selected and in view

## REMOVED Requirements

### Requirement: Reading range
**Reason**: The From and To selects listed every block by its first words, which made sections hard to find (user feedback after trying it). Replaced by "Choosing sections from the outline".
**Migration**: None: the reader is unreleased.
