## ADDED Requirements

### Requirement: Moving a task to another project
A task of any kind, in any state, SHALL be movable to another existing project, keeping its ID, state, holder, description, comments, findings, references, suggestions and history. The tasks that have to share its project SHALL move with it, in one step: its whole lineage, or every occurrence of a chore's series. Those SHALL keep their `updatedAt`. Moving to the project the task is in, or to one that doesn't exist, SHALL be refused.

#### Scenario: Lineage moves together
- **WHEN** exploration E was promoted to work W, and W is moved from project A to project B
- **THEN** E and W are both in B, still connected, and the other tasks of A stay

#### Scenario: Chore series
- **WHEN** the second occurrence of a repeating chore is moved to project B and then completed
- **THEN** every occurrence, and the one that follows, is in B
