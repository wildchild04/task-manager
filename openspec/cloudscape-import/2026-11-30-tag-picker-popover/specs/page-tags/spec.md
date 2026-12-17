## MODIFIED Requirements

### Requirement: Tag picker
A page's screen, a task's Description tab and a project's Description tab SHALL show the page's tags under its title, labelled "Tags", as a list of removable tokens (after a task's fixed kind token), followed by an "Add tag" button. Dismissing a token SHALL remove the tag at once. "Add tag" SHALL open a popover holding a tag search that autocompletes from the page's tag suggestions (matching anywhere, ignoring case) and offers the typed text as "Add tag …"; choosing a suggestion or pressing Enter SHALL collect the tag as a token in the search without saving it. The popover SHALL have two round icon buttons: "Add tags" (a check) SHALL save the collected tags, and any text still typed, and close the popover; "Cancel" (an X) SHALL drop them and close it, as SHALL closing the popover any other way. Each change SHALL save through `POST /api/page-tags` (`{ pageId, add?: string[], remove?: string[] }`, answering `{ ok: true, tags }` or `{ ok: false, message }`), a refused tag SHALL show its message under the tags, and other viewers SHALL see the change through live updates. The server-rendered page SHALL show the tokens read-only; the button appears once the page is interactive.

#### Scenario: Add and remove a tag
- **WHEN** the user opens "Add tag", types "Runbook" and presses Enter, types "svs" and presses Enter, chooses "Add tags", then dismisses the `runbook` token
- **THEN** the page shows `runbook` and `svs` tokens after the confirmation (none before it), only `svs` after the dismissal, and a reload shows the same

#### Scenario: Cancel adding
- **WHEN** the user opens "Add tag", collects `design`, and chooses "Cancel"
- **THEN** the popover closes and the page has no `design` tag

#### Scenario: Tag an existing task
- **WHEN** the user adds `svs` on an existing task's Description tab
- **THEN** the task's description page is tagged `svs`
