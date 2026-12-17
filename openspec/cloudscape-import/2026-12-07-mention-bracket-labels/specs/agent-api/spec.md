## MODIFIED Requirements

### Requirement: Markdown conversion
Blocks SHALL be read as Markdown: paragraphs, headings (`#`–`######`), bulleted and numbered lists (nested by indentation), todos (`- [ ]`, `- [x]`), quotes (`>`), dividers (`---`), toggles (`▸ ` followed by their title, children indented), sub-pages and page references (`[Title](page:id)`), block references (their text, quoted), tables (GFM pipe tables: a header row, or an empty header row when the table has none, a `---` delimiter row, then the rows; cells as inline Markdown with `\|` for a pipe and `<br>` for a line break), code blocks (a ```` ``` ```` fence with the language, the text verbatim, and a closing fence longer than any run of backticks inside), callouts (GitHub alert syntax: `> [!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` or `[!CAUTION]` for the tones default, success, info, warning and error, then the emoji and the text, children indented), marks (`**bold**`, `*italic*`, `~~strikethrough~~`, `` `code` ``, `<u>underline</u>`, `[text](url)`), and mentions (`@[Title](page:id)` or `@[Title](task:id)`, where the bracket text is the mention's label when it differs from the target's current title, otherwise the target's current title; a label MAY carry one level of `[...]` brackets, such as a `[Project]` prefix, and a stray or nested bracket escaped as `\[` or `\]`). A pending suggestion SHALL be read as a line `<suggestion id="…" by="…" action="…" status="…">` (with `target="…"` for replace and delete, and `note="…"` when it has one), its proposed blocks, and a line `</suggestion>`. Markdown written by agents SHALL be stored as the same blocks and marks (toggles and references excepted); in tables, rows SHALL be padded or cut to the header row's width and alignment markers ignored; a callout without an emoji SHALL get its tone's default emoji; text inside code fences SHALL be stored verbatim; `@[Title](task:id)` and `@[Title](page:id)` SHALL become mentions when the target exists and plain text otherwise, keeping the bracket text (with its `\[`/`\]` escapes resolved) as the mention's label when it differs from the target's current title; a `@[…]` that reads like a mention but whose label can't be parsed, an unbalanced or nested bracket, SHALL be kept as text. A trailing block anchor (` ^` and 8 hexadecimal characters) at the end of a line SHALL be dropped, and Markdown containing a `<suggestion` line SHALL be refused with status 422 (code `validation`).

#### Scenario: Round trip
- **WHEN** an agent comments "Fixed in **two** places:\n\n- [x] parser\n- [ ] see @[Add login](task:1a2b3c4d)"
- **THEN** the comment has a paragraph with a bold span, a checked todo and an unchecked todo containing a mention of that task, and reading it back gives the same Markdown

#### Scenario: A mention keeps a differing label
- **WHEN** an agent writes "see @[login](task:1a2b3c4d)" where that task's title is "Add login"
- **THEN** the mention carries the label "login", is shown as "login", and reading it back gives "@[login](task:1a2b3c4d)"; a mention whose bracket text already equals the current title reads back with that title and no stored label

#### Scenario: A label with a bracketed prefix
- **WHEN** an agent writes "@[[Project] Add login](task:1a2b3c4d)" where that task's title is "Add login"
- **THEN** the mention carries the label "[Project] Add login", and reading it back gives the same Markdown

#### Scenario: Another agent's suggestion is visible
- **WHEN** "reviewer" reads a page on which "builder" has a pending insert suggestion with the note "Add tables"
- **THEN** the Markdown contains `<suggestion id="…" by="builder" action="insert" status="pending" note="Add tables">`, the proposed blocks, and `</suggestion>`, where the suggestion is

#### Scenario: A table round trip
- **WHEN** an agent creates a page with "| Subtopic | Rating |\n|---|---|\n| DNS | 🟡 **Shaky** |"
- **THEN** the page has a table with a header row and one row of two cells, the second cell's "Shaky" bold, and reading the page gives the same Markdown

#### Scenario: Code and callout round trip
- **WHEN** an agent writes "```sh\nstrace -f ./server\n```\n\n> [!WARNING] ⚠️ Don't load a movement that scored 0"
- **THEN** the page has a code block with language "sh" holding that line and a warning callout with the emoji ⚠️, and reading it gives the same Markdown

### Requirement: Markdown guide and warnings
`GET markdown` SHALL describe the Markdown agents may write: every block type with its syntax and an example (paragraphs, headings 1–6, bulleted, numbered and todo lists, toggles, quotes, dividers, tables, code blocks, callouts, images), the inline marks, links and mentions, and the constructs that aren't supported with what happens to them. Every block type the importer creates SHALL be listed. When a write's Markdown contains an image whose source isn't an `http(s)` URL or an uploaded item, an image inside a line of text, HTML other than `<u>`, a footnote (`[^1]`), rows of `|` cells without a separator row, an unclosed code fence, or a `@[…](task:id)`/`@[…](page:id)` whose label can't be parsed (an unbalanced or nested bracket), the write SHALL still succeed, keep that text as written, and return `warnings`, one per occurrence, naming its line and what was kept (for example `"Line 12: images need an http(s) URL or an uploaded image; kept as text"`). Writes without such constructs SHALL return no `warnings` field.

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
