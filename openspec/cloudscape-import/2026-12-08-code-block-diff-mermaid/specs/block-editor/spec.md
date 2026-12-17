## ADDED Requirements

### Requirement: Diff and Mermaid code blocks while editing
While a `diff` code block is edited, its lines starting with `+` and `-` SHALL be tinted as in the page viewer's "Diff and Mermaid code blocks", in the coloured copy drawn under the text, so the text, caret, selection and typing stay as in any code block. While a `mermaid` code block is edited, its code SHALL stay editable as in any code block and the diagram SHALL be drawn below it, as the page viewer draws it (theme, sanitising, loading, error), drawn again shortly after typing stops. The diagram SHALL not take the caret or the editor's typing. Choosing diff, mermaid or text as a block's language SHALL be offered in its language menu.

#### Scenario: Diff tinted while typing
- **WHEN** a code block's language is "diff" and "+added" is typed on a new line
- **THEN** that line is shown on a green tint aligned with the typed text, and the block's text keeps "+added"

#### Scenario: Mermaid preview below the code
- **WHEN** a code block's language is "mermaid" and "graph TD\n  A --> B" is typed into it
- **THEN** the code stays editable and a diagram with nodes "A" and "B" is shown below it

#### Scenario: Mermaid error while typing
- **WHEN** the mermaid code is changed to "graph TD\n  A -->"
- **THEN** a short error is shown below the code instead of the diagram, and the code is unchanged

## MODIFIED Requirements

### Requirement: Editing code blocks
In a code block, Enter SHALL insert a new line, Tab SHALL insert two spaces, and Shift+Tab SHALL remove up to two spaces at the start of the caret's line. Cmd/Ctrl+Enter SHALL add a paragraph after the code block and move the caret there; in a table cell it SHALL do the same after the table. Mark shortcuts, links, the `/` menu and the `@` menu SHALL NOT apply in code; pasted text SHALL be kept as plain text, line breaks included. A code block SHALL offer choosing its language from common languages (including diff, mermaid and text) and "Plain text", showing any other language it has as written. Code in ts, tsx (as TypeScript), js, json, sh, python, go, rust, html, css, yaml or md SHALL be shown in syntax colours while it is edited, with the colours of Cloudscape's code view for the current light or dark mode: a coloured copy is drawn under the text, which stays plain (its caret, selection, typing, undo, copy and paste unchanged) and stays the same element as colours come and go. Code in diff SHALL be shown with its added and removed lines tinted as described in "Diff and Mermaid code blocks while editing", drawn the same way. Plain text, text, sql, mermaid and other languages SHALL stay uncoloured.

#### Scenario: Indent a line
- **WHEN** the caret is in a code block and Tab is pressed
- **THEN** two spaces are inserted at the caret and the block stays a code block

#### Scenario: Leave a code block
- **WHEN** Cmd/Ctrl+Enter is pressed in a code block
- **THEN** an empty paragraph follows the code block and holds the caret

#### Scenario: Colours while typing
- **WHEN** a code block's language is "ts" and `const greeting = "hi";` is typed into it
- **THEN** `"hi"` is shown in the code view's string colour, aligned with the typed text, and the block's text is `const greeting = "hi";`

#### Scenario: Plain text stays plain
- **WHEN** that block's language is changed to "Plain text"
- **THEN** it shows no colours and its text is unchanged

#### Scenario: Dark mode
- **WHEN** the page is opened in dark mode
- **THEN** the code is coloured with the code view's dark theme
