## ADDED Requirements

### Requirement: Diagrams
A code block whose language is `mermaid` SHALL show the diagram its code describes under the code, inside the block, at its own size or the block's width when it's wider, in the colours of the light or dark mode. The copy button SHALL give the code. The server-rendered page SHALL show the code alone. Mermaid SHALL be loaded only when a page shows such a block. When the code can't be drawn, the block SHALL say why in one line instead of the diagram; an empty block SHALL show neither.

A diagram SHALL NOT run scripts, link anywhere, or load anything from another address, whatever its code says: it SHALL be drawn with Mermaid's `strict` security level and sanitised as SVG before it is added to the page, without links, pictures or style sheets.

#### Scenario: A diagram
- **WHEN** a page has a `mermaid` code block "graph TD\n  A[Start] --> B[Finish]"
- **THEN** a diagram with "Start" and "Finish" shows under the code

#### Scenario: Code that can't be drawn
- **WHEN** the code is "graph TD\n  A -->"
- **THEN** the block shows the code and a line saying what is wrong on line 2

#### Scenario: Hostile code
- **WHEN** a diagram's code has an `<img onerror>` label, a `click` link and a picture from another site
- **THEN** the diagram shows without the link or the picture, the label as text, and nothing is requested from that site
