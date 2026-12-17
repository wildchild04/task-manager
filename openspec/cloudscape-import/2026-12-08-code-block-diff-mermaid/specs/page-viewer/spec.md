## ADDED Requirements

### Requirement: Diff and Mermaid code blocks
A read-only `diff` code block SHALL show each line starting with `+` on a green tint and each line starting with `-` on a red tint, the `+` and `-` kept; `@@` hunk lines and git file headers (`--- a/…`, `+++ b/…`, `/dev/null`) SHALL be in the secondary text colour, untinted; other lines plain. The tints SHALL come from Cloudscape's success and error tokens and follow light and dark mode, and SHALL span the block's width as it scrolls sideways. A read-only `mermaid` code block SHALL offer a Code / Preview choice in its header, Preview by default: Preview SHALL show the diagram drawn from the code, and Code SHALL show the code as written; the copy button SHALL copy the code either way. The diagram SHALL use Mermaid's light theme in light mode and its dark theme in dark mode, and SHALL be drawn again when the mode changes. Mermaid SHALL be loaded only when a Mermaid block is shown. Mermaid SHALL run with `securityLevel: "strict"`, and the diagram SHALL be inserted only after DOMPurify has sanitised it as SVG, so no script, event handler, link target or HTML from the code reaches the page. Until the diagram is drawn, and on the server, the block SHALL show the code. When the code can't be drawn, Preview SHALL show the code and a short error under it, never an empty block.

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

## MODIFIED Requirements

### Requirement: Read-only page rendering
`/pages/:pageId` SHALL render the page's title and its block tree, in order, using design-system components. Each block type SHALL have a renderer:

| Block type | Rendered as |
|---|---|
| `paragraph` | body text |
| `heading` | heading of level 1–6 below the page title (levels 5 and 6 share the smallest heading size) |
| `todo` | read-only checkbox with its text, checked state shown |
| `bulleted_list_item`, `numbered_list_item` | list items; consecutive numbered items are numbered from 1 |
| `toggle` | its text with its children shown expanded |
| `quote` | quote |
| `divider` | divider |
| `page` (nested) | link to the sub-page |
| `reference` | the resolved target (see below) |
| `suggestion` | the highlighted review region of the agent-suggestions capability, with its proposed blocks rendered inside it |
| `table` | a table: its rows and cells' rich text in a grid, the first row as column headers when `headerRow`, the first cell of each row as a row header when `headerColumn`; wide tables scroll horizontally inside the page |
| `code` | monospace code with its language, preserving lines and spaces, with a copy button; in syntax colours for the languages the editor colours; `diff` with its added and removed lines tinted and `mermaid` as a diagram (see "Diff and Mermaid code blocks") |
| `callout` | a tinted box of its tone with its emoji, its text, and its children nested inside |

Children of any block SHALL be rendered nested under it.

#### Scenario: Every block type renders
- **WHEN** a page containing one block of every type is opened
- **THEN** each block is rendered with its renderer, in order, with nothing missing

#### Scenario: Numbered lists restart
- **WHEN** two numbered items are followed by a paragraph and then another numbered item
- **THEN** the items are numbered 1, 2 and then 1

#### Scenario: Table with a header row
- **WHEN** a page with a 3-row table whose `headerRow` is true is opened
- **THEN** the first row is shown as column headers and the other two as rows, at phone width too without the page scrolling sideways

#### Scenario: Coloured code when viewing
- **WHEN** a read-only page shows a ts code block `const greeting = "hi";`
- **THEN** `const` and `"hi"` are coloured as in Cloudscape's code view, and the text reads as written
