## MODIFIED Requirements

### Requirement: Page header actions
A page header that shows an editor's save icon SHALL put it first among its actions, as a status signal set apart from the actions. When the editor also shows its "Read one word at a time" button, a thin vertical separator (hidden from assistive technology) SHALL sit between the save icon and that button, and the reader button SHALL be followed by the header's own actions (such as New task, Close shift, "Jump to heading" and Delete) as one group. On a page or a task, the "Jump to heading" icon button SHALL sit directly before Delete. Every header action SHALL share one vertical centre, with even gaps between them. A comment editor's save icon has no reader button and SHALL show no separator.

#### Scenario: Task header
- **WHEN** a task's page is open in the browser
- **THEN** its header shows the save icon, a separator, the reader button, the jump to heading button and the delete button in that order, on one vertical centre with even gaps

#### Scenario: Project home header
- **WHEN** a project home page is open in the browser
- **THEN** its header shows the save icon and a separator before the reader button and its other actions

#### Scenario: Comment editor
- **WHEN** a task's comment editor is shown
- **THEN** its save icon has no separator next to it

#### Scenario: Page header
- **WHEN** a workspace page is open in the browser
- **THEN** its header shows the save icon, a separator, the reader button, the jump to heading button and the delete button in that order, on one vertical centre with even gaps
