## ADDED Requirements

### Requirement: Diagrams in the Markdown guide
`GET markdown`'s `code` entry SHALL say that a `mermaid` fence shows its diagram under the code.

#### Scenario: Asking about diagrams
- **WHEN** an agent calls `GET markdown`
- **THEN** the `code` entry mentions `mermaid`
