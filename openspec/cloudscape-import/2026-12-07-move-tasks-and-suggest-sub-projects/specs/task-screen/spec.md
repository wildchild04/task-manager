## ADDED Requirements

### Requirement: Moving a task to a sub-project from the task page
The task page of a task whose container isn't an On-call shift (tickets have their root cause control, see on-call) SHALL show its sub-project, named as its mode names sub-projects ("Sub-project", or "Group" in Code reviews), linking to it, or "None" when it is directly in the container, with a control that opens a dialog to choose another of the container's sub-projects, "None (directly in <container>)", or "New sub-project…", which asks for a title and creates the sub-project under the container before moving the task into it. Confirming SHALL move the task as "Moving a task within its container" does and show its new place; a new sub-project without a title SHALL be refused on its field, and confirming the place the task is in SHALL not be possible. A task in a pending sub-project suggestion SHALL say on its page which agent suggests grouping it under which sub-project, linking to the container's home.

#### Scenario: Move work into a sub-project
- **WHEN** the human opens work "Wizard UI flow" of "LEAP", chooses sub-project "Parent ASIN Wizard" and confirms
- **THEN** the page shows sub-project "Parent ASIN Wizard", linking to it, and the task's history says it moved there

#### Scenario: New sub-project from the task page
- **WHEN** the human chooses "New sub-project…" titled "Research" for an exploration of "Garden" and confirms
- **THEN** "Research" is a sub-project of "Garden" and the exploration is in it

#### Scenario: Suggested grouping notice
- **WHEN** "kiro" has a pending suggestion of sub-project "Parent ASIN wizard" that lists this task
- **THEN** the task page says "kiro suggests grouping it under "Parent ASIN wizard"", with "Review on LEAP" linking to LEAP's home
