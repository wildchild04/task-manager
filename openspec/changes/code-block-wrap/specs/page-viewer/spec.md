## ADDED Requirements

### Requirement: Long code lines wrap
A read-only code block of any language SHALL wrap a line longer than the block onto further rows instead of scrolling sideways, keeping its spaces and line breaks as written; a word wider than the block on its own SHALL break where it has to. The copy button SHALL give the code as written, with no added line breaks.

#### Scenario: A long line wraps
- **WHEN** a read-only code block has a line, or a single word, wider than the block
- **THEN** it continues on further rows within the block's width, and the block has no sideways scroll bar
