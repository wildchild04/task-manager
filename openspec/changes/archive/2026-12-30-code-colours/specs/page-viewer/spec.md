## ADDED Requirements

### Requirement: Code colours
A code block in TypeScript, TSX, JavaScript, JSON, shell, Python, Go, Rust, SQL, HTML, CSS, YAML or Markdown SHALL show its code in syntax colours that follow the light or dark mode. Its language SHALL be recognised by its short name and its common ones (such as `ts` and `typescript`, `sh` and `bash`), ignoring case. Code in any other language or none, code longer than 20,000 characters, and the server-rendered page SHALL show it plain. A language SHALL be loaded only when a page shows code in it, and one that can't be loaded SHALL leave its code plain. Colours SHALL NOT change the code's text, wrapping or copy.

#### Scenario: A language agents write
- **WHEN** a page has a code block an agent wrote with the language `bash`
- **THEN** it shows in the same colours as `sh`

#### Scenario: A language without colours
- **WHEN** a page has a code block in `ruby`
- **THEN** its code shows plain, with "ruby" as its language

#### Scenario: Dark mode
- **WHEN** dark mode is turned on while a page with Go code is open
- **THEN** the code changes to the dark colours without a reload
