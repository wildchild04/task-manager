## ADDED Requirements

### Requirement: Diffs in the Markdown guide
`GET markdown`'s `code` entry SHALL say that a `diff` fence shows its `+` and `-` lines in colour.

#### Scenario: Asking about code
- **WHEN** an agent calls `GET markdown`
- **THEN** the `code` entry mentions `diff`
