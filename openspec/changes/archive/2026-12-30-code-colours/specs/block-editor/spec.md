## ADDED Requirements

### Requirement: Code colours while editing
A code block being edited SHALL show the colours of page-viewer's "Code colours", following its text and its language as they change. Text SHALL be visible as soon as it is typed, with no moment in which it waits for its colours. The block SHALL stay plain text: colours SHALL NOT change what is saved, copied, pasted or undone, and the caret and the selection SHALL stay visible.

#### Scenario: Typing in coloured code
- **WHEN** ` // "done"` is typed at the end of a line of Go
- **THEN** each character shows as it is typed, coloured, and the block's text is the line as typed
