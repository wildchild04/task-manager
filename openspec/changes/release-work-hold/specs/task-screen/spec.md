## ADDED Requirements

### Requirement: Releasing an agent work hold
The task page SHALL show `Held by <agent>` and a Release control while an agent holds in-progress work. The human's Release action SHALL leave the work in progress, remove its holder, and record that the agent's hold was released. The home attention item for released work SHALL say `In progress` without an agent name.

#### Scenario: Human releases a hold
- **WHEN** the human releases builder's hold on an in-progress work task
- **THEN** the task page no longer shows builder as its holder, the task stays in progress, and another agent can take it over
