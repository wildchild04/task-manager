# page-tags Specification

## Purpose
Tags on pages: how they are stored, the document kinds, the project's tag, and adding and removing them.
## Requirements
### Requirement: Tags on pages
Every page people can open (a workspace page, a library document, a nested page, a task's description page, a project's home page) SHALL be able to carry tags, stored in `page_tags` (one row per page and tag). A tag SHALL be stored normalised: trimmed, inner whitespace collapsed to one space, lower case. A normalised tag SHALL be 1 to 60 characters and contain no comma; anything else SHALL be refused. A change SHALL apply whole or not at all, removals first. A page SHALL carry each tag at most once, and its tags SHALL be listed alphabetically. Deleting a page SHALL drop its tags and those of every page deleted with it.

#### Scenario: Tags are normalised
- **WHEN** `  On   Call ` and then `on call` are added to a page
- **THEN** the page has the one tag `on call`

#### Scenario: Invalid tag
- **WHEN** an empty tag, a tag with a comma, or a tag longer than 60 characters is added
- **THEN** it is refused and the page's tags are unchanged

#### Scenario: Deleted page
- **WHEN** a tagged page with a tagged nested page is deleted
- **THEN** neither page's tags remain, and tags used only by them are no longer suggested

### Requirement: Kind tags
The tags `runbook`, `how-to`, `reference`, `design`, `decision`, `investigation`, `notes` and `status` SHALL be the document kinds. A page that isn't a task's description page SHALL have at most one: adding another SHALL replace it. A task's description page SHALL instead have its task's kind (`exploration`, `work`, `update` or `chore`), which SHALL NOT be stored: it is shown as a fixed token, matched by the top bar's search like a tag, and adding a document kind to the page SHALL be refused. Every other tag is a topic, and a page MAY have any number of them.

#### Scenario: One kind per page
- **WHEN** a page tagged `runbook` is tagged `how-to`
- **THEN** its tags include `how-to` and not `runbook`

#### Scenario: A task's kind
- **WHEN** a work task's Description tab is shown, and `runbook` is added to it
- **THEN** it shows a fixed `work` token, and adding `runbook` is refused

### Requirement: Project tag on creation
A page created inside a project SHALL get the project's title, normalised, as a tag: its home page, a task's description page, a library document, and a page nested in any of them. A title that doesn't make a valid tag SHALL add none. The project tag SHALL be an ordinary tag: once removed it stays removed. When a task moves to another project, its description page's tag for the old project SHALL be replaced by the new project's, if it still has it. Workspace pages SHALL get no tag, and pages that already existed SHALL be left as they are.

#### Scenario: Library document
- **WHEN** a document is created in the library of project "Taskhub"
- **THEN** it is tagged `taskhub`

#### Scenario: Workspace page
- **WHEN** a workspace page is created outside any project
- **THEN** it has no tags

### Requirement: Tag suggestions
The tags suggested for a page SHALL be the document kinds in the order above (not for a task's description page), then the projects' names and every tag in use, alphabetically, each once and without the page's own tags.

#### Scenario: Tags in use are suggested
- **WHEN** one page is tagged `alarms`
- **THEN** another page's picker suggests `alarms`, after the kinds

### Requirement: Tag picker
A page's screen, a task's Description tab and a project's Description tab SHALL show the page's tags above its content, labelled "Tags": a task's kind as a fixed token, then the tags as removable tokens, then an "Add tag" button. Removing a token SHALL save at once. "Add tag" SHALL open an "Add tags" dialog with a search of the page's suggestions (matching anywhere, ignoring case) that offers the typed text as "Add tag …". Choosing a suggestion or pressing Enter SHALL collect the tag in the dialog without saving it. "Add tags" SHALL save the collected tags and any text still typed, and close the dialog; "Cancel", or closing it any other way, SHALL drop them. A refusal SHALL be explained in the dialog, which stays open, or under the tags for a removal. Changes SHALL save through `POST /api/page-tags` (`{ pageId, add?: string[], remove?: string[] }`, answering `{ ok: true, tags }` or `{ ok: false, message }`), and other viewers SHALL see them through live updates. The server-rendered page SHALL show the tokens read-only, in the same place; the button appears once the page is interactive.

#### Scenario: Add and remove a tag
- **WHEN** the user opens "Add tag", collects `how-to` and `alarms`, chooses "Add tags", then removes the `how-to` token
- **THEN** the page shows both tokens after the confirmation (none before it), only `alarms` after the removal, and a reload shows the same

#### Scenario: Cancel adding
- **WHEN** the user collects `design` and chooses "Cancel"
- **THEN** the dialog closes and the page has no `design` tag

#### Scenario: Refused tag
- **WHEN** the user types "one, two" and presses Enter
- **THEN** the dialog says a tag can't have a comma, and keeps the text
