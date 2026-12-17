## ADDED Requirements

### Requirement: Long code lines wrap
A read-only code block of any language (plain text, coloured, diff or a Mermaid block's code) SHALL wrap a line longer than the block onto further rows instead of scrolling sideways, keeping its spaces and line breaks as written; a word or token wider than the block on its own SHALL break where it has to. Wrapping SHALL only change how the code is shown: the copy button and selecting the text SHALL give the lines as written, with no added line breaks.

#### Scenario: A long line wraps
- **WHEN** a read-only page shows a code block whose line is wider than the block
- **THEN** the line continues on further rows within the block's width, and the block has no sideways scroll bar

#### Scenario: A long word breaks
- **WHEN** a code block's line is one word, without spaces, wider than the block
- **THEN** the word breaks onto further rows, and the block doesn't scroll sideways

#### Scenario: Copying wrapped code
- **WHEN** the copy button of a code block with a wrapped line is pressed
- **THEN** the copied text is the code as written, without line breaks at the wrap points

## MODIFIED Requirements

### Requirement: Diff and Mermaid code blocks
A read-only `diff` code block SHALL show each line starting with `+` on a green tint and each line starting with `-` on a red tint, the `+` and `-` kept; `@@` hunk lines and git file headers (`--- a/…`, `+++ b/…`, `/dev/null`) SHALL be in the secondary text colour, untinted; other lines plain. The tints SHALL come from Cloudscape's success and error tokens and follow light and dark mode, and SHALL cover every row of a line that wraps, edge to edge across the block. A read-only `mermaid` code block SHALL offer a Code / Preview choice in its header, Preview by default: Preview SHALL show the diagram drawn from the code, and Code SHALL show the code as written; the copy button SHALL copy the code either way. The diagram SHALL use Mermaid's light theme in light mode and its dark theme in dark mode, and SHALL be drawn again when the mode changes. Mermaid SHALL be loaded only when a Mermaid block is shown. Mermaid SHALL run with `securityLevel: "strict"`, and the diagram SHALL be inserted only after DOMPurify has sanitised it as SVG, so no script, event handler, link target or HTML from the code reaches the page. Until the diagram is drawn, and on the server, the block SHALL show the code. When the code can't be drawn, Preview SHALL show the code and a short error under it, never an empty block.

#### Scenario: Diff lines tinted
- **WHEN** a read-only page shows a diff code block "@@ -1 +1 @@\n-old\n+new\n same"
- **THEN** "+new" is on a green tint, "-old" on a red tint, the other lines are plain, and the text reads as written

#### Scenario: Mermaid shows a diagram
- **WHEN** a read-only page shows a mermaid code block "graph TD\n  A --> B"
- **THEN** a diagram with nodes "A" and "B" is shown, and choosing Code shows the code as written

#### Scenario: Mermaid follows dark mode
- **WHEN** that page is shown in dark mode
- **THEN** the diagram is drawn with Mermaid's dark theme

#### Scenario: Mermaid can't parse
- **WHEN** a read-only page shows a mermaid code block "graph TD\n  A -->"
- **THEN** the block shows the code and a short error, not an empty diagram

#### Scenario: No script from a diagram
- **WHEN** a mermaid code block's labels hold `<img src=x onerror=alert(1)>` or a `click` directive
- **THEN** the diagram is drawn without that element, handler or link, and no script runs
