## MODIFIED Requirements

### Requirement: Undoing an approval or rejection
After approving or rejecting a suggestion, the page SHALL offer **Undo** until the next edit to that page. Undo SHALL restore the page as it was before, with the suggestion pending again. The confirmation offering Undo SHALL be spaced from what is above and below it, such as a task's tabs.

#### Scenario: Undo an approval
- **WHEN** the human approves a replace and then chooses Undo
- **THEN** the original block is back, the suggestion is pending again in its place, and its record is `pending`

#### Scenario: Confirmation under a task's tabs
- **WHEN** the human approves a suggestion on a task's Description tab
- **THEN** "Suggestion approved" shows with at least 8px between it and the tabs' line
