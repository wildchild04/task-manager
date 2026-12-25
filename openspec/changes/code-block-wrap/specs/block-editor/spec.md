## ADDED Requirements

### Requirement: Long code lines wrap while editing
While a code block of any language is edited, a line longer than the block SHALL wrap onto further rows instead of scrolling sideways, and a word wider than the block SHALL break where it has to. The coloured copy drawn under the text SHALL wrap at the same points as the text, so the colours stay under the typed characters and the caret. The block's text SHALL stay as typed, with no line breaks added at the wrap points.

#### Scenario: Colours stay under wrapped text
- **WHEN** a code block being edited has a line wider than the block
- **THEN** the line wraps within the block's width, the coloured copy lines up with the text, and the block's text keeps the line as typed
