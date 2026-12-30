## MODIFIED Requirements

### Requirement: Agent functions
The API SHALL offer exactly these functions, each returning only the listed fields. Functions that take Markdown (`POST tasks` `description`, `POST task/:id/comment`, `POST task/:id/finding`, `POST finding/:id`, `POST task/:id/description`, `POST pages`, `POST suggest`, `POST suggestion/:id/revise`) SHALL also return `warnings` when the Markdown held unsupported constructs (see Markdown guide and warnings), and only then:

| Function | Request | Response |
|---|---|---|
| `GET projects` | | `{ projects: [{ id, fullId, title }] }` |
| `POST projects` | `{ title }` | `{ ok: true, id }` |
| `GET tasks` | `project?`, `kind?`, `state?`, `query?` (title contains), `limit?`, `cursor?` | `{ tasks: [{ id, fullId, kind, state, title }], more, cursor? }`, most recently updated first |
| `POST tasks` | `{ project, kind, title, description?, urgency?, schedule?, iteratesOn? }` | `{ ok: true, id, state }` |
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
| `POST pages` | `{ title, project?, parent?, markdown?, tags? }` | `{ ok: true, id }` |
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

### Requirement: Agents create pages
`POST pages` SHALL create a page titled `title`, after the existing pages in its place, as the web forms do. Without `project` or `parent` it SHALL be a top-level workspace page; with `project` (a project ID or its 8-character prefix) a document at the top of that project's knowledge library; with `parent` (any page `GET pages` finds, by ID or prefix) a page nested in that page, in the same workspace or library. `markdown`, in the Markdown of the `Markdown conversion` requirement, SHALL become the page's content, and `tags` SHALL be added to its tags (after its project tag, see page-tags). A missing title, an invalid tag, or both `project` and `parent` SHALL be refused with status 422 (code `validation`); an unknown project or page with status 404 (code `not_found`). Nothing SHALL be created when a request is refused, including when the content can't be stored.

#### Scenario: A global page with content
- **WHEN** "planner" creates the page "Runbook" with "## Deploy\n\n- [ ] Tag the release"
- **THEN** the answer is `{ ok: true, id }`, "Runbook" is the last workspace page, and reading it gives the same Markdown

#### Scenario: A library document and a nested page
- **WHEN** an agent creates "Architecture" in the project, then "Layers" with `parent` set to Architecture's ID
- **THEN** the project's library shows Architecture containing Layers, and searching "layers" gives the place "Taskhub › Architecture"

#### Scenario: Ambiguous place
- **WHEN** an agent creates a page with both `project` and `parent`
- **THEN** it is refused with code `validation` and no page is created

#### Scenario: A tagged library document
- **WHEN** an agent creates "Restart" in project "Taskhub" with `tags: ["Runbook"]`
- **THEN** reading it gives `tags: ["runbook", "taskhub"]`

## ADDED Requirements

### Requirement: Agents tag pages
`POST page-tags` SHALL remove the `remove` tags from, then add the `add` tags to, a page, as the tag picker does (see page-tags): `id` is any page `GET pages` finds, a task (its description page) or a project (its home page), by ID or prefix. Removing a tag the page doesn't have SHALL change nothing. It SHALL answer the page's tags afterwards. An invalid tag (including a kind tag on a task's description page), or neither `add` nor `remove`, SHALL be refused with status 422 (code `validation`) and change nothing; an unknown ID with status 404 (code `not_found`).

#### Scenario: Tag a task's description
- **WHEN** an agent calls `POST page-tags` with the ID of a task in project "Taskhub" and `add: ["Auth"]`
- **THEN** the answer is `{ ok: true, tags: ["auth", "taskhub"] }`, and the task's Description tab shows them

#### Scenario: Invalid tag
- **WHEN** an agent adds the tags "fine" and "a,b"
- **THEN** it is refused with code `validation` and the page's tags are unchanged
