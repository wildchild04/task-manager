## ADDED Requirements

### Requirement: Diffs while editing
A `diff` code block being edited SHALL show page-viewer's "Diffs" tints under its text, following it as it's typed, also where lines wrap or are empty. The language menu SHALL offer `diff`.

#### Scenario: Typing an added line
- **WHEN** "+typed" is typed on a new line of a `diff` code block
- **THEN** that line has the green tint, and the block's text holds "+typed"
