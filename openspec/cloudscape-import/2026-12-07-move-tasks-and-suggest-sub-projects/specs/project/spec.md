## ADDED Requirements

### Requirement: Moving a task within its container
A task of any kind SHALL be movable within its container: from the container into one of its sub-projects, from a sub-project back to the container, and from one sub-project to another of the same container. Moving SHALL keep the task's ID and everything it holds (its description, comments, references, steps, diagnostics and history), so mentions and links to it keep working, and SHALL be recorded in its history with who moved it and the project it moved to. A move to a project outside the task's container (another container or one of its sub-projects), to an unknown project, or of an unknown task SHALL be refused, changing nothing; so SHALL any move into, out of or within a closed On-call shift. Moving a task to the project it is in SHALL change nothing and record nothing. Several tasks SHALL be movable to one project in one step, all or none: if any of them is refused, none moves.

#### Scenario: Into a sub-project
- **WHEN** work "Wizard UI flow" of Project work container "LEAP", with two comments, is moved to LEAP's sub-project "Parent ASIN Wizard"
- **THEN** it belongs to "Parent ASIN Wizard" with the same ID and both comments, a mention of it elsewhere still opens it, and its history says it moved to "Parent ASIN Wizard"

#### Scenario: Back to the container and between sub-projects
- **WHEN** a work task in sub-project "Editor" of "Taskhub" is moved to Taskhub's sub-project "Tables", then to "Taskhub"
- **THEN** it is in "Tables", then directly in "Taskhub"

#### Scenario: Another container
- **WHEN** a work task of "Taskhub" is moved to container "Garden" or to Garden's sub-project "Beds"
- **THEN** the move is refused with "A task moves only within its container" and the task stays where it was

#### Scenario: All or none
- **WHEN** two tasks of "Taskhub" and one of "Garden" are moved to Taskhub's sub-project "Editor" in one step
- **THEN** it is refused and all three stay where they were

### Requirement: Agents suggest sub-projects
An agent SHALL be able to suggest a new sub-project of a container that isn't an On-call shift (shifts have root cause suggestions, see on-call): a title (at most 200 characters), an optional summary (at most 2000) and note, and optionally tasks of the container or its sub-projects to move into it. Suggesting SHALL create and move nothing. Its pending suggestions, approving (creating the sub-project with its summary as its description and moving each listed task still in the container into it, in one step), rejecting, Undo (moving the tasks back, deleting the sub-project it created when nothing else is in it, and making the suggestion pending again), the outdated rule (every listed task gone, when it lists some) and its history entries SHALL work as root cause suggestions do, with one pending grouping suggestion per task across both. A shift, a sub-project as the container, a closed shift, an unknown container, no title, and a task outside the container SHALL be refused, creating nothing.

#### Scenario: Approve a suggested sub-project with tasks
- **WHEN** "kiro" suggests sub-project "Parent ASIN wizard" of "LEAP" with the summary "Tasks for the Parent ASIN wizard launch" and three of LEAP's work tasks, and the human approves it
- **THEN** "Parent ASIN wizard" is a sub-project of LEAP with that summary as its description, and the three tasks are in it with their IDs, comments and history

#### Scenario: Without tasks
- **WHEN** "kiro" suggests sub-project "Research" of "Garden" with no tasks, and the human approves it
- **THEN** "Research" is an empty sub-project of "Garden"

#### Scenario: Not on a shift
- **WHEN** an agent suggests a sub-project of this week's On-call shift
- **THEN** it is refused, saying to suggest a root cause instead
