## MODIFIED Requirements

### Requirement: Choosing sections from the outline
The reader SHALL show an Outline on the right side of its Modal, beside the word display and controls. The outline SHALL have one row per heading of the page, in page order, indented by heading level, and a first row labelled with the page title for the blocks before the first heading. A row's section is its heading (or the title) and the blocks after it up to the next heading of any level. Each row SHALL have an add/remove icon button at its start, hidden until the row is hovered or has focus; showing it SHALL slide the row's label to the right. A row whose section is not selected SHALL show a green check named "Add <row label>", a selected row a red X named "Remove <row label>". Pressing the icon button SHALL toggle the row's section; on a heading row it SHALL also set every heading nested under it (the following headings of a deeper level, up to the next heading of the same or a higher level) to the same state. Clicking a row, or pressing Enter or Space on it, SHALL move the reader, paused, to the first word of the row's section; when that section is not selected, it SHALL first be selected with the headings nested under it. Selected rows SHALL show in the selected colour, without checkboxes. "Select all" and "Clear all" buttons SHALL select and deselect every row. When the reader opens every row SHALL be selected (the whole page). The reader SHALL read only the words of the selected sections, in page order; playing, previous and next sentence SHALL move only through them, and the ProgressBar, the minutes left and To review SHALL count only them. Changing the selection with the icon buttons, Select all or Clear all SHALL pause; when the current word is no longer in a selected section, the reader SHALL move to the first word of the next selected section (or the last one before it). The row holding the current word SHALL be marked. With nothing selected, Play SHALL be disabled and the reader SHALL say "Select a section to read". A page without headings SHALL have only the title row.

#### Scenario: Read one section
- **WHEN** "Clear all" is pressed, the row "Timing" is added with its icon button and Play is pressed
- **THEN** the reader reads from "Timing" to the last word before the next heading and stops there, and the ProgressBar's M is that section's word count

#### Scenario: A heading toggles its subsections
- **WHEN** the remove button of an H2 row with two H3 rows under it is pressed while all are selected
- **THEN** the H2 and both H3 rows are deselected, and pressing one H3 row's add button selects only it

#### Scenario: Skipping a deselected section
- **WHEN** the second of three sections is deselected and the reader plays from the first
- **THEN** after the first section's last word it shows the third section's heading

#### Scenario: Nothing selected
- **WHEN** "Clear all" is pressed
- **THEN** Play is disabled and "Select a section to read" shows, and "Select all" selects every row again

#### Scenario: Hovering a row
- **WHEN** the pointer is over a selected row
- **THEN** its label slides right and a red X "Remove <row label>" shows at its start; over a row that is not selected, a green check "Add <row label>"

#### Scenario: Clicking a row moves the reader
- **WHEN** every row is selected, the reader is at the title, and the row "Second" is clicked
- **THEN** the reader shows "Second", paused, and the selection is unchanged

#### Scenario: Clicking a deselected row
- **WHEN** "Clear all" is pressed and the row "Intro" is clicked
- **THEN** "Intro" and the headings nested under it are selected and the reader shows "Intro", paused
