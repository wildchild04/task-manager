## ADDED Requirements

### Requirement: Moving a task
While there is another project, the task page SHALL offer "Move…" by the delete button. It SHALL open a dialog to choose the project, saying how many other tasks move along (its lineage, or the rest of a chore's series) when any do. After moving, the browser SHALL stay on the task, shown under its new project.

#### Scenario: Moving promoted work
- **WHEN** an exploration promoted to work is moved to project "Right project"
- **THEN** the dialog said that 1 other task moves with it, the page shows "Right project" in its breadcrumbs, its history has "Moved to Right project", and the work is in that project's work list
