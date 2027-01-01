## ADDED Requirements

### Requirement: Empty mention labels
A mention written in Markdown with an empty or blank label SHALL be read as a mention without a label, showing its target's title.

#### Scenario: No label
- **WHEN** an agent writes `@[](task:…)` for the task "Add login"
- **THEN** the write is accepted and the mention shows "Add login"
