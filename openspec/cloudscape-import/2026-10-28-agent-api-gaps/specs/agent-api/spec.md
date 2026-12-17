## MODIFIED Requirements

### Requirement: Agent functions
The API SHALL offer exactly these functions, each returning only the listed fields:

| Function | Request | Response |
|---|---|---|
| `GET projects` | | `{ projects: [{ id, title, mode, parent? }] }` (`mode`: the mode ID; `parent`: a sub-project's container) |
| `GET tasks` | `project?`, `kind?`, `state?`, `query?` (title contains), `ticketId?` (exact, ignoring case), `limit?`, `cursor?` | `{ tasks: [{ id, kind, state, title }], more, cursor? }`, most recently updated first |
| `POST tasks` | `{ project, kind, title, description?, urgency?, schedule?, iteratesOn?, ticketId?, url?, severity? }` | `{ ok: true, id, state }` |
| `GET task/:id` | | `{ id, kind, state, title, project, heldBy?, ticketId?, hypothesis?, triage?, transitions, suggestable?, suggestion?, counts: { comments, references, steps?, diagnostics? } }` (`transitions`: those this agent may apply now; `suggestable`: those it may suggest now, when any; `suggestion`: the pending state suggestion as `{ id, transition, by }`) |
| `GET task/:id/description` | `maxChars?`, `offset?`, `anchors?` | `{ markdown, more, offset? }` |
| `GET task/:id/comments` | `limit?` (default 5), `cursor?`, `maxChars?` (per comment, default 1000) | `{ comments: [{ id, author, at, editedAt?, markdown }], more, cursor? }`, newest first (`at`, `editedAt`: ISO) |
| `GET task/:id/history` | `limit?` (default 10), `cursor?` | `{ entries: [{ id, type, label, from?, to?, actor?, note?, at }], more, cursor? }`, newest first (`type`: `transition`, `step`, `flag` or `event`; `actor`: `human` or an agent's name; `at`: ISO) |
| `GET task/:id/references` | `limit?`, `cursor?` | `{ references: [{ kind, id, title }], more, cursor? }` (missing targets as `{ kind, id, missing: true }`) |
| `POST task/:id/transition` | `{ name, reason?, note? }` | `{ ok: true, state }` |
| `GET task/:id/steps` | | `{ steps: [{ index, title, status, description?, resolution? }] }` |
| `POST task/:id/steps` | `{ title, description? }` (appended) | `{ ok: true, index }` |
| `POST task/:id/step/:index` | `{ status?, resolution?, title?, description? }` (`null` clears `resolution` or `description`) | `{ ok: true }` |
| `POST shifts` | `{ date? }` (YYYY-MM-DD, default today) | `{ ok: true, id, title, created }` |
| `POST task/:id/comment` | `{ markdown }` | `{ ok: true, id }` |
| `GET task/:id/diagnostics` | `stage?`, `kind?`, `limit?` (default 5), `cursor?`, `maxChars?` (per entry, default 1000) | `{ entries: [{ id, author, stage, round, kind?, incorrect?: { reason, stage }, at, editedAt?, markdown }], more, cursor? }`, newest first |
| `POST task/:id/diagnostics` | `{ markdown, kind? }` | `{ ok: true, id, stage }` |
| `POST diagnostic/:id` | `{ markdown }` (replaces the body) | `{ ok: true }` |
| `POST diagnostic/:id/incorrect` | `{ reason }` | `{ ok: true }` |
| `DELETE diagnostic/:id/incorrect` | | `{ ok: true }` |
| `POST task/:id/description` | `{ markdown }` (appended) | `{ ok: true }` |
| `GET pages` | `query`, `limit?`, `cursor?` | `{ pages: [{ id, title, place }], more, cursor? }` |
| `POST pages` | `{ title, project?, parent?, markdown? }` | `{ ok: true, id }` |
| `GET page/:id` | `maxChars?`, `offset?`, `anchors?` | `{ title, markdown, more, offset? }` |
| `GET project/:id/description` | `maxChars?`, `offset?`, `anchors?` | `{ title, markdown, more, offset? }` |
| `POST suggest` | `{ page?, task?, project?, action, after?, inside?, target?, markdown?, note? }` | `{ ok: true, id }` |
| `POST task/:id/transition-suggestion` | `{ name, note?, title?, next?, scope? }` | `{ ok: true, id }` |
| `GET suggestions` | `status?`, `limit?` (default 10), `cursor?` | `{ suggestions: [{ id, action, transition?, status, place, note?, createdAt, resolvedAt? }], more, cursor? }`: the calling agent's own page and transition suggestions, newest first |
| `GET suggestion/:id` | | `{ id, action, transition?, status, place, resolvedAt? }` (`place`: `page:<id>`, `task:<id>` or `project:<id>`; a state suggestion has `action: "transition"` and its `transition`) |
| `POST suggestion/:id/withdraw` | | `{ ok: true }` |

#### Scenario: Projects with their modes
- **WHEN** an agent lists projects with Personal container "Garden" and sub-project "Editor" of Project work container "Taskhub"
- **THEN** it gets "Garden" with mode `personal`, "Taskhub" with mode `project`, and "Editor" with mode `project` and parent Taskhub's ID

#### Scenario: A work loop
- **WHEN** an agent lists to-do work, gets one task, reads its description, starts it, comments and completes it
- **THEN** each call returns only its listed fields, and the task's history and comments show the agent's name

#### Scenario: Own suggestions
- **WHEN** "planner" suggests an insert on a task's description and a tombstone of an exploration, and "reviewer" suggests something else
- **THEN** `GET suggestions` as "planner" returns its two, the tombstone first, and with `status: "pending"` only the pending ones

#### Scenario: Paging search results
- **WHEN** three pages match "plan" and an agent searches with `limit: 2`
- **THEN** it gets two with `more: true` and a `cursor`, and the next call with that cursor gets the third
