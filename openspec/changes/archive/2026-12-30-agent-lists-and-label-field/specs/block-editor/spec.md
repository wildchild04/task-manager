## MODIFIED Requirements

### Requirement: Mention labels
A mention MAY store a label distinct from its target. A labelled mention SHALL render its label and expose the target's current title on hover; an unlabelled mention SHALL continue to render the target's current title. Markdown `@[Label](page:id)` and `@[Label](task:id)` SHALL preserve a label that differs from the target title. The editor's mention card SHALL let a user edit the label or reset it to the target title. Editing SHALL open a dialog of the app with the shown label in a focused field, saved with Enter or "Save"; an empty label SHALL show the target's title again, and cancelling SHALL change nothing.

#### Scenario: Relabel a mention
- **WHEN** a user edits a mention label to "Short"
- **THEN** the mention renders "Short", still opens its original target, and exposes the target's full title on hover
