## ADDED Requirements

### Requirement: Agents take over released work
An agent SHALL hold work it starts while it is in progress. When a human releases that hold, the work SHALL remain in progress without a holder. `GET task/:id` for an unheld in-progress work task SHALL include `start` among the calling agent's transitions, and that agent's `start` transition SHALL take the hold without changing the work state. A hold taken this way SHALL be visible as `heldBy` to other agents.

#### Scenario: Taking released work
- **WHEN** a human releases builder's hold on in-progress work and reviewer calls `start`
- **THEN** the task remains in progress, is held by reviewer, and builder is refused further task changes with code `claimed`
