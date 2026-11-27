## MODIFIED Requirements

### Requirement: Creating tasks

Each task list SHALL offer a **New** button that opens the task creation dialog for that list's kind. Rejected input SHALL be shown next to the form without losing what was entered. A created task SHALL appear in the list.

#### Scenario: Create work from its list

- **WHEN** a user selects **New work**, enters "Add login", and confirms creation
- **THEN** a work task "Add login" in `todo` appears in the list

### Requirement: Searching task lists and project task tabs

Task-list pages SHALL provide case-insensitive search over each visible task's title and displayed state, plus urgency for chores. Search text SHALL be stored in `q` without discarding the state filter. Project-home task tabs SHALL similarly search their active and completed task rows by title, marker, and detail, with their query stored in `q`.

#### Scenario: Search persists on a task list

- **WHEN** a user searches the work list for "index" and reloads the page
- **THEN** its query remains in the URL and only matching work is shown

#### Scenario: Search a project task tab

- **WHEN** a user searches a project's Work tab for "release"
- **THEN** only active or completed work matching "release" is shown
