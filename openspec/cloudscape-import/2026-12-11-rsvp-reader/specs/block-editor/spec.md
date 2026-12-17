## ADDED Requirements

### Requirement: Editing Read as text
The block menu SHALL have "Read as…" when exactly one block is selected and it is an image, code, table or reference block. It SHALL open a Modal with the header "Read as", a Textarea described "Shown by the RSVP reader in place of this block, and listed in To review." (at most 500 characters), focused on open and holding the block's current Read as text, and Cancel and Save buttons. Save SHALL set the block's Read as text in one update (an empty value clears it) that one Cmd/Ctrl+Z undoes; Cancel and Escape SHALL change nothing. The dialog SHALL NOT read or change an image's alt text, and the Alt text dialog SHALL NOT read or change Read as text. Duplicating, copying and pasting blocks within the app SHALL keep their Read as text.

#### Scenario: Describe an image
- **WHEN** an image's handle menu is opened, "Read as…" is chosen, "Request flow diagram" is typed and Save is pressed
- **THEN** the image's Read as text is "Request flow diagram" after a reload, and its alt text is unchanged

#### Scenario: Undo
- **WHEN** a code block's Read as text is saved and Cmd/Ctrl+Z is pressed
- **THEN** the code block's Read as text is what it was before

#### Scenario: Not for text blocks or several blocks
- **WHEN** the handle menu is opened on a paragraph, or on two selected images
- **THEN** it has no "Read as…" item

#### Scenario: Duplicate keeps it
- **WHEN** a table with Read as text is duplicated with Cmd/Ctrl+D
- **THEN** the copy has the same Read as text
