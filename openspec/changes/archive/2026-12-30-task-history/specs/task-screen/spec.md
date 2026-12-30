## MODIFIED Requirements

### Requirement: Task history
The task page SHALL list the task's history newest first: its applied transitions, each with the transition and the states it went from and to, and its recorded events (see task-history), each in words. Every entry SHALL have the actor ("You" for the human, the agent's name for an agent), the time in the workspace time zone, and a note where it has one: a transition's note, the first line of a comment or finding that still exists, the new title, the referenced item's title. When one step records several entries, a suggestion's approval SHALL come after what approving it did. A task created before events were recorded SHALL show "Created" at its creation time, without an actor.

#### Scenario: Agent return in history
- **WHEN** the agent "builder" returned a work task with the reason "Tests fail on CI"
- **THEN** the history shows a return by "builder" from in progress to to do, with the note "Tests fail on CI"

#### Scenario: Everything in the history
- **WHEN** "builder" creates a chore, the human references a work task from it and sets its schedule, and "builder" comments "Done on staging"
- **THEN** the history shows, newest first, "Commented" by "builder" with the note "Done on staging", "Set the schedule" by "You", "Added a reference" with the work's title by "You", and "Created" by "builder"
