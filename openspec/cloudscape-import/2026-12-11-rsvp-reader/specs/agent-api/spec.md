## ADDED Requirements

### Requirement: Read as text in Markdown
A block's Read as text SHALL be read as a line `<!-- read-as: TEXT -->` right after the block's own lines (after a code block's closing fence or a table's last row, before its children), at the block's indentation, with line breaks as spaces and `--` written as `-\-`. Markdown written by agents (page creation, descriptions, comments, `suggest`, appends) SHALL set a block's Read as text from such a line following it at the same indentation, unescaped, trimmed and cut to 500 characters (with a warning when cut). Such a line with no block before it at its indentation SHALL be dropped with a warning naming its line. These lines SHALL NOT raise the warning for HTML other than `<u>`. `GET markdown` SHALL list the syntax, say that the reader uses it only for image, code, table and reference blocks, and that it is separate from an image's alt text.

#### Scenario: Round trip
- **WHEN** an agent creates a page with "![arch](https://example.com/a.png)\n<!-- read-as: Request flow diagram -->"
- **THEN** the page has an image with alt "arch" and Read as text "Request flow diagram", and reading the page gives the same Markdown

#### Scenario: After a code fence
- **WHEN** an agent writes a `ts` code fence followed by "<!-- read-as: Exports a constant -->"
- **THEN** the code block's Read as text is "Exports a constant" and its code is unchanged

#### Scenario: Nothing to attach to
- **WHEN** an agent's Markdown starts with "<!-- read-as: x -->"
- **THEN** the write succeeds without that line and `warnings` names line 1

#### Scenario: In the guide
- **WHEN** an agent calls `GET markdown`
- **THEN** the answer lists the `<!-- read-as: … -->` line with an example
