## ADDED Requirements

### Requirement: Space around text
Pages, read-only and in the editor, SHALL set paragraphs at least 12px apart, and SHALL leave more space above a heading than between it and the text under it. A heading first on the page, or right under a larger heading, SHALL have less space above it. The space SHALL belong to the blocks: a click in it places the caret in the block, and a block dragged over it is dropped there. Blocks SHALL NOT move vertically when the editor takes over from the read-only page, unless their text wraps differently.

#### Scenario: A heading between paragraphs
- **WHEN** a page has a paragraph, a heading and another paragraph
- **THEN** the heading is closer to the paragraph after it than to the one before it

#### Scenario: Dropping above a heading
- **WHEN** a block is dragged to the space above a heading and dropped
- **THEN** it goes right before the heading

### Requirement: Inline code stays inside its line
The box around inline code SHALL be shorter than the line it's in, in paragraphs and headings, and SHALL NOT push lines apart or cover the lines above and below.

#### Scenario: Inline code on every line
- **WHEN** a paragraph has inline code on several lines in a row
- **THEN** no box touches the line above or below it
