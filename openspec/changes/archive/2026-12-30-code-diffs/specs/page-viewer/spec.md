## ADDED Requirements

### Requirement: Diffs
A code block whose language is `diff` or `patch` SHALL show each line starting with `+` on a green tint and each line starting with `-` on a red one, across the block's width, with the signs kept. Hunk lines (`@@`) and file headers (`diff --git`, `index`, and a `---` line followed by a `+++` line) SHALL be in the secondary text colour without a tint, and other lines plain. The tints SHALL follow the light or dark mode, and SHALL be there in the server-rendered page. A diff longer than 20,000 characters SHALL show plain.

#### Scenario: Added and removed lines
- **WHEN** a page has a `diff` code block "@@ -1 +1 @@\n-old\n+new\n same"
- **THEN** "-old" is on a red tint, "+new" on a green one, and the others on none

#### Scenario: A removed line of dashes
- **WHEN** a diff has the line "--- a comment in SQL" with no `+++` line after it
- **THEN** it's shown as a removed line, not a file header
