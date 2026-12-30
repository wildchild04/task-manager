## MODIFIED Requirements

### Requirement: Agent functions
The API SHALL offer exactly these functions, each returning only the listed fields. Functions that take Markdown (`POST tasks` `description`, `POST task/:id/comment`, `POST task/:id/finding`, `POST finding/:id`, `POST task/:id/description`, `POST pages`, `POST suggest`, `POST suggestion/:id/revise`) SHALL also return `warnings` when the Markdown held unsupported constructs (see Markdown guide and warnings), and only then:

| Function | Request | Response |
|---|---|---|
| `GET projects` | | `{ projects: [{ id, fullId, title }] }` |
| `POST projects` | `{ title }` | `{ ok: true, id }` |
| `GET tasks` | `project?`, `kind?`, `state?`, `query?` (title contains), `limit?`, `cursor?` | `{ tasks: [{ id, fullId, kind, state, title }], more, cursor? }`, most recently updated first |
| `GET templates` | `appliesTo?` (a task kind, or `page`) | `{ templates: [{ id, name, appliesTo, titlePrefix? }] }`: every one, by what it applies to, then by name |
| `POST tasks` | `{ project, kind, title, description?, template?, urgency?, schedule?, iteratesOn? }` | `{ ok: true, id, state }` |
| `GET task/:id` | | `{ id, fullId, kind, state, title, project, projectFullId, heldBy?, transitions, counts: { comments, references, findings? } }` (`transitions`: those this agent may apply now, never the ending ones; `findings` for explorations only) |
| `GET task/:id/description` | `maxChars?`, `offset?`, `anchors?` | `{ tags, markdown, more, offset?, assets? }` (`tags`: the page's stored tags; the task's kind is `kind` in `GET task/:id`) |
| `GET task/:id/asset/:asset` | | `{ id, type, size, width?, height?, data }` (see Agents read images) |
| `GET task/:id/comments` | `limit?` (default 5), `cursor?`, `maxChars?` (per comment, default 1000) | `{ comments: [{ id, author, markdown }], more, cursor? }`, newest first |
| `GET task/:id/references` | `limit?` | `{ references: [{ kind, id, title }], more }` (missing targets as `{ kind, id, missing: true }`) |
| `POST task/:id/transition` | `{ name, reason?, title?, next?, scope? }` (`reason` for work `return`, `title` for `promote`, `next` for chore `complete`, `scope` for chore `cancel`) | `{ ok: true, state, work? }` (`work`: the new work's ID after `promote`) |
| `POST task/:id/comment` | `{ markdown }` | `{ ok: true, id }` |
| `GET task/:id/findings` | `limit?` (default 5), `cursor?`, `maxChars?` (per finding, default 1000) | `{ findings: [{ id, author, markdown }], more, cursor? }`, newest first |
| `POST task/:id/finding` | `{ markdown }` (an exploration) | `{ ok: true, id }` |
| `POST finding/:id` | `{ markdown }` (replaces the content of the caller's own finding) | `{ ok: true }` |
| `POST finding/:id/delete` | | `{ ok: true }` |
| `POST task/:id/description` | `{ markdown }` (appended) | `{ ok: true }` |
| `GET pages` | `query?`, `tag?` (exact, after normalising), `limit?` | `{ pages: [{ id, title, place, tags }], more }` (title contains the query, then a tag starts with it) |
| `POST pages` | `{ title, project?, parent?, markdown?, template?, tags? }` | `{ ok: true, id }` |
| `GET page/:id` | `maxChars?`, `offset?`, `anchors?` | `{ title, tags, markdown, more, offset?, assets? }` |
| `POST page-tags` | `{ id, add?, remove? }` | `{ ok: true, tags }` (see Agents tag pages) |
| `GET page/:id/asset/:asset` | | `{ id, type, size, width?, height?, data }` (see Agents read images) |
| `POST suggest` | `{ page? , task?, action, after?, inside?, target?, markdown?, note? }` | `{ ok: true, id }` |
| `POST suggest-action` | `{ action, project? , page? , task?, title?, schedule?, transition?, scope?, note? }` | `{ ok: true, id }` |
| `GET suggestions` | `state?` (`pending`, `outdated` or `changes_requested`), `limit?` (default 10), `cursor?` | `{ suggestions: [{ id, action, status, place, subject? }], more, cursor? }`: the caller's own open suggestions, oldest first |
| `GET suggestion/:id` | | `{ id, action, status, place, subject?, revision, note?, feedback?, resolvedAt? }` (`place`: `page:<id>` or `task:<id>`; `subject`, for action suggestions: `project:<id>`, `page:<id>` or `task:<id>`; `feedback`, while `changes_requested`: `[{ text, at }]`, oldest first) |
| `POST suggestion/:id/withdraw` | | `{ ok: true }` |
| `POST suggestion/:id/revise` | `{ markdown?, title?, schedule?, note? }` | `{ ok: true, revision }` |
| `GET markdown` | | `{ blocks: [{ type, markdown, example }], inline: [{ name, markdown }], unsupported: [{ name, markdown, kept }] }` |

#### Scenario: A work loop
- **WHEN** an agent lists to-do work, gets one task, reads its description, starts it, comments and completes it
- **THEN** each call returns only its listed fields, and the task's history and comments show the agent's name

#### Scenario: Recording an exploration's results
- **WHEN** an agent reads an exploration, adds a finding, then edits that finding
- **THEN** `GET task/:id/findings` returns it first, with the edited Markdown and the agent as author, and `GET task/:id` counts 1 finding

#### Scenario: Finding on the wrong kind
- **WHEN** an agent adds a finding to a work task
- **THEN** it is refused with code `validation` and nothing is created

#### Scenario: Comment and finding IDs don't mix
- **WHEN** an agent calls `POST finding/:id` with the ID of a comment
- **THEN** it is refused with code `not_found`

#### Scenario: Revising after feedback
- **WHEN** an agent lists its suggestions with `state: "changes_requested"`, reads one with `GET suggestion/:id`, and revises it
- **THEN** the list includes it, the read shows its `feedback`, and after `POST suggestion/:id/revise` it is `pending` with the next `revision`

#### Scenario: Search by tag
- **WHEN** page "Restart" is tagged `runbook` and an agent searches "runb", then with `tag: "Runbook"` and no query
- **THEN** both answers list the page with its `tags`

## ADDED Requirements

### Requirement: Agents use templates
`GET templates` SHALL list the templates, only those for `appliesTo` when given, with 8-character IDs. `POST tasks` and `POST pages` SHALL take an optional `template`: a template's name (ignoring case; among those for the kind, or for pages, first), its ID, or a unique ID prefix of at least 6 characters. It SHALL be applied as in the web forms, with the blocks of `description` or `markdown` after the template's. A template for something else SHALL be refused with status 422 (code `validation`), saying what it applies to; an unknown one with status 404 (code `not_found`). Nothing SHALL be created when a request is refused. Agents SHALL NOT create, change or delete templates.

#### Scenario: Filing a bug by template name
- **WHEN** an agent creates work "Login fails" with `template: "bug"` and a `description`, and the work template "Bug" has the prefix `[bug]`
- **THEN** the task is titled "[bug] Login fails", and its description holds the template's blocks followed by the given ones

#### Scenario: Template for another kind
- **WHEN** an agent creates a chore with a work template
- **THEN** it is refused with status 422, saying the template applies to work tasks, and no task is created
