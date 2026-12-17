## MODIFIED Requirements

### Requirement: Markdown guide and warnings
`GET markdown` SHALL describe the Markdown agents may write: every block type with its syntax and an example (paragraphs, headings 1–6, bulleted, numbered and todo lists, toggles, quotes, dividers, tables, code blocks, callouts, images; the code block entry SHALL say that `diff` code shows added and removed lines in colour and `mermaid` code shows as a diagram), the inline marks, links and mentions, and the constructs that aren't supported with what happens to them. Every block type the importer creates SHALL be listed. When a write's Markdown contains an image whose source isn't an `http(s)` URL or an uploaded item, an image inside a line of text, HTML other than `<u>`, a footnote (`[^1]`), rows of `|` cells without a separator row, an unclosed code fence, or a `@[…](task:id)`/`@[…](page:id)` whose label can't be parsed (an unbalanced or nested bracket), the write SHALL still succeed, keep that text as written, and return `warnings`, one per occurrence, naming its line and what was kept (for example `"Line 12: images need an http(s) URL or an uploaded image; kept as text"`). Writes without such constructs SHALL return no `warnings` field.

#### Scenario: Asking what's supported
- **WHEN** an agent calls `GET markdown`
- **THEN** the answer lists `table` with its pipe syntax and an example, `code` with fences, and `image` with `![alt](https://…)` and the rule that it stands on its own line

#### Scenario: Image with a relative path
- **WHEN** an agent creates a page whose Markdown has a paragraph, then `![chart](chart.png)` on line 3
- **THEN** the page is created with both lines as text, and the answer is `{ ok: true, id, warnings: ["Line 3: images need an http(s) URL or an uploaded image; kept as text"] }`

#### Scenario: A mention that can't be parsed
- **WHEN** an agent comments "@[[a [b]] c](task:1a2b3c4d)"
- **THEN** the comment is created with that text kept, and the answer's `warnings` names its line and that the mention couldn't be parsed

#### Scenario: Nothing unsupported
- **WHEN** an agent comments with a table and a code block
- **THEN** the answer is `{ ok: true, id }`, with no `warnings`

#### Scenario: Diff and Mermaid in the guide
- **WHEN** an agent calls `GET markdown`
- **THEN** the `code` entry says that `diff` fences show `+` and `-` lines in colour and `mermaid` fences show as a diagram
