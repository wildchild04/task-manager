## ADDED Requirements

### Requirement: Tags on pages
Every page (a workspace page, a library document, a nested page, a task's description page, a project's home page) SHALL be able to carry tags, stored in `page_tags` (one row per page and tag). A tag SHALL be stored normalised: trimmed, inner whitespace collapsed to one space, lower case. A normalised tag SHALL be 1 to 60 characters and contain no comma; anything else SHALL be refused with a validation error naming the tag. A page SHALL carry each tag at most once, and its tags SHALL be listed in alphabetical order. Deleting a page SHALL drop the tags of the page and of every page deleted with it.

#### Scenario: Tags are normalised
- **WHEN** `  COE ` and then `coe` are added to a page
- **THEN** the page has the one tag `coe`

#### Scenario: Invalid tag
- **WHEN** an empty tag, a tag with a comma, or a tag longer than 60 characters is added
- **THEN** it is refused and the page's tags are unchanged

#### Scenario: Deleted page
- **WHEN** a tagged page with a tagged nested page is deleted
- **THEN** neither page's tags remain, and tags used only by them are no longer suggested

### Requirement: Kind tags
The tags `runbook`, `how-to`, `reference`, `design`, `decision`, `investigation`, `notes`, `status` and `coe` SHALL be the document kind tags. A page that isn't a task's description page SHALL have at most one: adding a document kind tag to a page that has another SHALL replace it. A task's description page SHALL instead have its task's type as its kind: `exploration`, `update`, `work`, `chore`, `ticket`, `experiment` or `code review`. That kind SHALL NOT be stored: it is shown as a fixed token that can't be removed and matched by search like a tag, and adding a document kind tag to a task's description page SHALL be refused with a validation error. Every other tag is a topic tag, and a page MAY have any number of them.

#### Scenario: One kind per page
- **WHEN** a page tagged `runbook` is tagged `how-to`
- **THEN** its tags include `how-to` and not `runbook`

#### Scenario: A task's kind is its type
- **WHEN** a ticket's Description tab is shown, and `runbook` is added to it
- **THEN** it shows a fixed `ticket` token, and adding `runbook` is refused

### Requirement: Project tag on creation
A page created inside a project SHALL get the project's title, normalised, as a tag when it is created: a project's home page when the project is created, a task's description page when the task is created (in the task's project), a library document, and a page created inside any page that belongs to a project (see knowledge-library: Which project a page belongs to). A title that doesn't make a valid tag (empty, or more than 60 characters) SHALL add no tag. The project tag SHALL be an ordinary tag: removing it SHALL keep it removed. Workspace pages outside any project SHALL get no tag.

#### Scenario: Library document
- **WHEN** a document is created in the library of project "LEAP"
- **THEN** it is tagged `leap`

#### Scenario: Task
- **WHEN** a task is created in project "Notion task manager"
- **THEN** its description page is tagged `notion task manager`

#### Scenario: Workspace page
- **WHEN** a workspace page is created outside any project
- **THEN** it has no tags

### Requirement: Tag suggestions
The tags suggested for a page SHALL be the document kind tags (not for a task's description page), the topic starter tags `leap`, `svs`, `dags`, `wnks`, `oncall`, `mcp` and `editor`, and every tag on an existing page, each once, without the page's own tags: kind tags first in the order above, then the others alphabetically.

#### Scenario: Tags in use are suggested
- **WHEN** one page is tagged `alarms`
- **THEN** another page's picker suggests `alarms`, after the kind tags

### Requirement: Tag picker
A page's screen, a task's Description tab and a project's Description tab SHALL show the page's tags under its title as removable tokens (after a task's fixed kind token), labelled "Tags", with an input that autocompletes from the page's tag suggestions (matching anywhere, ignoring case) and offers the typed text as "Add tag …". Choosing a suggestion or pressing Enter SHALL add the tag and clear the input; dismissing a token SHALL remove the tag. Each change SHALL save at once through `POST /api/page-tags` (`{ pageId, add?: string[], remove?: string[] }`, answering `{ ok: true, tags }` or `{ ok: false, message }`), a refused tag SHALL show its message under the input, and other viewers SHALL see the change through live updates. The server-rendered page SHALL show the tokens read-only; the input appears once the page is interactive.

#### Scenario: Add and remove a tag
- **WHEN** the user types "Runbook" in a page's tag input and presses Enter, then dismisses the `runbook` token
- **THEN** the page shows a `runbook` token after the first step, none after the second, and a reload shows the same

#### Scenario: Tag an existing task
- **WHEN** the user adds `svs` on an existing task's Description tab
- **THEN** the task's description page is tagged `svs`
