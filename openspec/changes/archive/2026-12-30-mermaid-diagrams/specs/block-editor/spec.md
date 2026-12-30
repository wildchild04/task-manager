## ADDED Requirements

### Requirement: Diagrams while editing
A `mermaid` code block being edited SHALL show page-viewer's "Diagrams" under its code, which stays editable as in any code block. The diagram SHALL be drawn again shortly after typing stops, without taking the caret. While the code can't be drawn, the block SHALL say why and keep the last drawing, faded. The language menu SHALL offer `mermaid`.

#### Scenario: Adding to a diagram
- **WHEN** "B -->" is typed on a new line of a diagram, then " C[Party]"
- **THEN** the block first says the diagram can't be drawn, with the last drawing still there, and then shows "Party" in the diagram
