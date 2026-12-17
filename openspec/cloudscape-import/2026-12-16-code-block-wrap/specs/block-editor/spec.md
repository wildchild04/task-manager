## ADDED Requirements

### Requirement: Long code lines wrap while editing
While a code block of any language is edited, a line longer than the block SHALL wrap onto further rows instead of scrolling sideways, as in the page viewer's "Long code lines wrap", and a word wider than the block SHALL break where it has to. When the code has a coloured copy drawn under the text (syntax colours or diff tints), the copy SHALL wrap at the same points as the text, so the colours stay under the typed characters and the caret, and a diff line's tint SHALL cover all its rows. The block's text SHALL stay as typed, with no line breaks added at the wrap points.

#### Scenario: A long line wraps while typing
- **WHEN** a line wider than the block is typed into a code block
- **THEN** it continues on further rows within the block's width, the block has no sideways scroll bar, and the block's text keeps the line as typed

#### Scenario: Colours stay under wrapped text
- **WHEN** a long added line is typed into a diff code block
- **THEN** the green tint covers every row of the line, and the coloured copy has the same size and position as the typed text
