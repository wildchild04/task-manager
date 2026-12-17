## ADDED Requirements

### Requirement: Agents rename tasks
`POST task/:id/title` SHALL set the title of any task (of any kind, by ID or prefix) to `title`, trimmed, at once, without the human's approval, and answer the title as saved. It SHALL be recorded in the task's history as renamed by the agent, in the same step as the change. A title that is empty after trimming SHALL be refused with status 422 (code `validation`), as for `POST tasks`; a work task held by another agent with status 409 (code `claimed`, naming the holder); an unknown task with status 404 (code `not_found`). A refused rename SHALL change nothing. A title equal to the current one SHALL answer `ok` and change and record nothing. The new title SHALL show wherever the task's title does: `GET tasks`, `GET task/:id`, the web app, and mentions of the task.

#### Scenario: Prefix a title
- **WHEN** an agent renames work task "Fix alarms" to "  [DCCS Ops Review] Fix alarms "
- **THEN** the answer is `{ ok: true, title: "[DCCS Ops Review] Fix alarms" }`, `get_task` and `list_tasks` show that title, and its history's newest entry is `Renamed to "[DCCS Ops Review] Fix alarms"` by the agent with the note `was "Fix alarms"`

#### Scenario: Empty title
- **WHEN** an agent renames a task to "   "
- **THEN** it is refused with code `validation` and the title and history are unchanged

#### Scenario: Held by another agent
- **WHEN** "builder" holds a work task and "reviewer" renames it
- **THEN** it is refused with code `claimed` naming "builder", and the title is unchanged

#### Scenario: Same title
- **WHEN** an agent renames a ticket to its current title
- **THEN** the answer is `ok` with that title and nothing is added to its history

## MODIFIED Requirements

### Requirement: Agent permissions and claiming

Agents SHALL be able to read projects, tasks, descriptions, comments, references, pages and suggestions; create tasks of any kind in existing projects; create pages; suggest changes to any page or task description and withdraw their own suggestions; apply `start`, `pause`, `complete` and `return` to work tasks; comment on any task (of any kind); read any task's history; rename any task; and append to a work task's description. On tickets, agents SHALL be able to apply `triage`, `block` and `unblock`, comment, append to the description, and update steps; and they SHALL be able to get or create the shift for a date. On code reviews, agents SHALL be able to apply `start_review`, `conclude_review`, `abandon_review`, `block`, `unblock` and `new_revision`, comment, append to the description, update steps, write sections, mark their own sections incorrect, and add, edit and delete their own drafts while in `draft`; `send_back`, `close`, `drop`, `reopen` and changing a draft's status SHALL be refused with code `forbidden`. Code reviews SHALL NOT be held. On experiments, agents SHALL be able to apply `start` and `shelve`, comment and append to the description (experiments have no steps); learning, dropping, promoting and reviving an experiment SHALL be refused with code `forbidden`. Resolving and handing off a ticket SHALL be refused with code `forbidden`. Approving or rejecting a suggestion, and any other change, SHALL be refused with status 403 (code `forbidden`). A work task an agent started SHALL be held by that agent while it is in progress, until the human releases it: `pause`, `complete`, `return`, comments, description additions and renames by another agent SHALL be refused with status 409 (code `claimed`, naming the holder); suggestions on its description SHALL be allowed. An in-progress work task nobody holds (released, or started by the human) SHALL list `start` in `get_task`'s `transitions`, and an agent's `start` on it SHALL keep it in progress and make that agent its holder; `start` on a task another agent holds SHALL be refused with code `invalid_transition`. Agents SHALL NOT release a hold. Transitions not allowed from the current state SHALL be refused with status 409 (code `invalid_transition`).

#### Scenario: Accepting triage is human

- **WHEN** an agent concludes triage on a ticket and then tries to accept it
- **THEN** the conclusion is recorded, accepting is refused with code `forbidden`, and the ticket is triaged

#### Scenario: Closing a ticket is human

- **WHEN** an agent tries to delegate, verify or dismiss a ticket
- **THEN** it is refused with code `forbidden` and the ticket is unchanged

#### Scenario: Closing a review is human
- **WHEN** an agent concludes a code review and then tries to close it as approved
- **THEN** the conclusion is recorded, closing is refused with code `forbidden`, and the review is ready

#### Scenario: Learning is human

- **WHEN** an agent tries to learn or promote an experiment
- **THEN** it is refused with code `forbidden` and the experiment is unchanged

#### Scenario: Agent runs an experiment

- **WHEN** an agent starts an experiment and comments "Cold start: 310 ms"
- **THEN** the experiment is running, with that comment by the agent

#### Scenario: Cancel is refused

- **WHEN** an agent tries to cancel a work task
- **THEN** it is refused with code `forbidden` and the task is unchanged

#### Scenario: Claimed by another agent

- **WHEN** "builder" started a work task and "reviewer" tries to complete it
- **THEN** it is refused with code `claimed` naming "builder", and the task stays in progress

#### Scenario: Taking over released work

- **WHEN** "builder" started a work task, the human releases it, and "reviewer" applies `start`
- **THEN** the task stays in progress, `get_task` shows `heldBy` "reviewer", and a comment by "builder" is refused with code `claimed` naming "reviewer"

#### Scenario: Return with a reason

- **WHEN** "builder" returns the work task it started with the reason "Missing API key"
- **THEN** the task is back in to do, its comments end with "Missing API key" by "builder", and another agent can start it

#### Scenario: Suggesting on held work

- **WHEN** "builder" holds a work task and "reviewer" suggests inserting a paragraph into its description
- **THEN** the suggestion is created and pending

#### Scenario: Comment on an exploration

- **WHEN** an agent comments "Worth a spike" on an open exploration
- **THEN** the comment is created by the agent and the exploration is unchanged

#### Scenario: No steps on experiments

- **WHEN** an agent lists or updates an experiment's steps
- **THEN** it is refused with code `validation`, and adding one (`POST task/:id/steps`) is not a function (`not_found`)

### Requirement: Agent functions

The API SHALL offer exactly these functions, each returning only the listed fields:

| Function                              | Request                                                                                                           | Response                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET projects`                        | `{ includeClosed? }` (default false)                                                                              | `{ projects: [{ id, fullId, title, mode, parent?, closed? }] }` (`mode`: the mode ID; `parent`: a sub-project's container; `fullId`: the full ID, for a web link; `closed: true` for a closed shift and its root causes, which are left out unless `includeClosed`)                                                                                                                                                                                                                                                                                           |
| `GET tasks`                           | `project?`, `kind?`, `state?`, `query?` (title contains), `ticketId?` (exact, ignoring case), `crId?` (exact, ignoring case), `limit?`, `cursor?` | `{ tasks: [{ id, fullId, kind, state, title }], more, cursor? }`, most recently updated first (`fullId`: the full ID, for a web link)                                                                                                                                                                                                                                                                                                               |
| `POST tasks`                          | `{ project, kind, title, description?, urgency?, schedule?, iteratesOn?, ticketId?, url?, severity?, crId?, revision?, author?, packages?, source? }`            | `{ ok: true, id, state }`                                                                                                                                                                                                                                                                                                                                                                           |
| `GET task/:id`                        |                                                                                                                   | `{ id, fullId, kind, state, title, project, projectFullId, heldBy?, ticketId?, crId?, revision?, revisions?, traceDecision?, verdict?, crStatus?, hypothesis?, triage?, conclusion?, finding?, rootCause?, groupingSuggestion?, transitions, suggestable?, suggestion?, counts: { comments, references, steps?, diagnostics?, sections?, drafts? } }` (code reviews: `revision` the current one, `revisions` the reviewed numbers oldest first, `traceDecision` and `verdict` the current revision's as `{ decision, reason? }` and `{ verdict, summary }`, `sections` and `drafts` counting the current revision's; `fullId`: the task's full ID and `projectFullId` its project's, for web links; `steps` and `diagnostics`: tickets only; `transitions`: those this agent may apply now; `suggestable`: those it may suggest now, when any; `suggestion`: the pending state suggestion as `{ id, transition, by }`; `conclusion`: a ticket's standing triage conclusion as `{ hypothesis, nextStep, severity?, exit?, corrected?: { hypothesis?, severity? }, incorrect?: { reason, stage } }`, as its page shows it; `finding`: a ticket's finding as `{ text, author, at }`; `rootCause`: a ticket's root cause as `{ id, title }`; `groupingSuggestion`: the pending root cause suggestion a ticket is in, as `{ id, by, rootCause? | title? }`) |
| `GET task/:id/description`            | `maxChars?`, `offset?`, `anchors?`                                                                                | `{ markdown, tags, more, offset? }` (`tags`: the description page's stored tags; the task's kind is `get_task`'s `kind`)                                                                                                                                                                                                                                                                                                                                                                       |
| `GET task/:id/comments`               | `limit?` (default 5), `cursor?`, `maxChars?` (per comment, default 1000)                                          | `{ comments: [{ id, author, at, editedAt?, markdown }], more, cursor? }`, newest first (`at`, `editedAt`: ISO)                                                                                                                                                                                                                                                                                      |
| `GET task/:id/history`                | `limit?` (default 10), `cursor?`                                                                                  | `{ entries: [{ id, type, label, from?, to?, actor?, note?, at }], more, cursor? }`, newest first (`type`: `transition`, `step`, `flag` or `event`; `actor`: `human` or an agent's name; `at`: ISO)                                                                                                                                                                                                  |
| `GET task/:id/references`             | `limit?`, `cursor?`                                                                                               | `{ references: [{ kind, id, title }], more, cursor? }` (missing targets as `{ kind, id, missing: true }`)                                                                                                                                                                                                                                                                                           |
| `POST task/:id/transition`            | `{ name, reason?, note? }`                                                                                        | `{ ok: true, state }`                                                                                                                                                                                                                                                                                                                                                                               |
| `GET task/:id/steps`                  | `round?` (a ticket's round or a code review's revision; default the current)                                     | `{ steps: [{ index, title, status, description?, resolution? }] }` (a ticket's triage round or a code review's revision steps)                                                                                                                                                                                                                                                                                                |
| `POST task/:id/step/:index`           | `{ status?, resolution?, title?, description? }` (`null` clears `resolution` or `description`)                    | `{ ok: true }`                                                                                                                                                                                                                                                                                                                                                                                      |
| `POST shifts`                         | `{ date? }` (YYYY-MM-DD, default today)                                                                           | `{ ok: true, id, title, created, closed? }` (`closed: true` when the week's shift is closed)                                                                                                                                                                                                                                                                                                                                                                  |
| `POST task/:id/comment`               | `{ markdown }`                                                                                                    | `{ ok: true, id }`                                                                                                                                                                                                                                                                                                                                                                                  |
| `GET task/:id/diagnostics`            | `stage?`, `kind?`, `limit?` (default 5), `cursor?`, `maxChars?` (per entry, default 1000)                         | `{ entries: [{ id, author, stage, round, kind?, incorrect?: { reason, stage }, at, editedAt?, markdown }], more, cursor? }`, newest first                                                                                                                                                                                                                                                           |
| `POST task/:id/diagnostics`           | `{ markdown, kind? }`                                                                                             | `{ ok: true, id, stage }`                                                                                                                                                                                                                                                                                                                                                                           |
| `POST diagnostic/:id`                 | `{ markdown }` (replaces the body)                                                                                | `{ ok: true }`                                                                                                                                                                                                                                                                                                                                                                                      |
| `POST diagnostic/:id/incorrect`       | `{ reason }`                                                                                                      | `{ ok: true }`                                                                                                                                                                                                                                                                                                                                                                                      |
| `DELETE diagnostic/:id/incorrect`     |                                                                                                                   | `{ ok: true }`                                                                                                                                                                                                                                                                                                                                                                                      |
| `POST task/:id/description`           | `{ markdown }` (appended)                                                                                         | `{ ok: true }`                                                                                                                                                                                                                                                                                                                                                                                      |
| `POST task/:id/title` | `{ title }` | `{ ok: true, title }` (the title as saved, trimmed) |
| `POST task/:id/finding` | `{ text }` (an empty text clears it) | `{ ok: true }` |
| `POST task/:id/review-attributes` | `{ crStatus?, packages? }` (code reviews only) | `{ ok: true }` |
| `GET task/:id/sections` | `revision?` (default current), `kind?`, `label?` | `{ sections: [{ id, revision, kind, label?, version, author, at, chars, incorrect? }] }`: the latest version of each, oldest first |
| `POST task/:id/sections` | `{ revision?, kind, label?, markdown }` | `{ ok: true, id, version }` |
| `GET section/:id` | `version?`, `maxChars?`, `offset?` | `{ id, revision, kind, label?, version, versions, author, at, incorrect?, markdown, more, offset? }` |
| `POST section/:id/incorrect` | `{ reason }` | `{ ok: true }` |
| `DELETE section/:id/incorrect` | | `{ ok: true }` |
| `GET task/:id/drafts` | `revision?` (default current), `status?`, `limit?` (default 20), `cursor?` | `{ drafts: [{ id, revision, file?, line?, severity, status, author, at, editedAt?, markdown }], more, cursor? }` |
| `POST task/:id/drafts` | `{ revision?, file?, line?, severity, markdown }` | `{ ok: true, id }` |
| `POST draft/:id` | `{ markdown?, file?, line?, severity? }` | `{ ok: true }` |
| `DELETE draft/:id` | | `{ ok: true }` |
| `GET pages`                           | `query`, `tag?` (exact, after normalising), `limit?`, `cursor?`                                                   | `{ pages: [{ id, title, place, tags }], more, cursor? }` (title contains the query, or a tag starts with it; title matches first)                                                                                                                                                                                                                                                                                                                                                  |
| `POST pages`                          | `{ title, project?, parent?, markdown?, tags? }`                                                                         | `{ ok: true, id }`                                                                                                                                                                                                                                                                                                                                                                                  |
| `GET page/:id`                        | `maxChars?`, `offset?`, `anchors?`                                                                                | `{ title, tags, markdown, more, offset? }`                                                                                                                                                                                                                                                                                                                                                                |
| `GET project/:id/description`         | `maxChars?`, `offset?`, `anchors?`                                                                                | `{ title, tags, markdown, more, offset? }` (`tags`: the home page's tags)
| `POST page-tags`                      | `{ id, add?, remove? }` (`id`: a page, a task (its description page) or a project (its home page))               | `{ ok: true, tags }`                                                                                                                                                                                                                                                                                                                                                                |
| `POST suggest`                        | `{ page?, task?, project?, action, after?, inside?, target?, markdown?, note? }`                                  | `{ ok: true, id }`                                                                                                                                                                                                                                                                                                                                                                                  |
| `POST root-cause-suggestion` | `{ tickets, rootCause?, title?, summary?, note? }` | `{ ok: true, id }` |
| `POST task/:id/transition-suggestion` | `{ name, note?, title?, next?, scope? }`                                                                          | `{ ok: true, id }`                                                                                                                                                                                                                                                                                                                                                                                  |
| `GET suggestions`                     | `status?`, `limit?` (default 10), `cursor?`                                                                       | `{ suggestions: [{ id, action, transition?, status, place, note?, createdAt, resolvedAt? }], more, cursor? }`: the calling agent's own page and transition suggestions, newest first                                                                                                                                                                                                                |
| `GET suggestion/:id`                  |                                                                                                                   | `{ id, action, transition?, status, place, resolvedAt? }` (`place`: `page:<id>`, `task:<id>` or `project:<id>`; a state suggestion has `action: "transition"` and its `transition`)                                                                                                                                                                                                                 |
| `POST suggestion/:id/withdraw`        |                                                                                                                   | `{ ok: true }`                                                                                                                                                                                                                                                                                                                                                                                      |

#### Scenario: Closed shifts

- **WHEN** an agent lists projects while the shift of the week of 12 Oct 2026 and its root cause "DNS" are closed
- **THEN** neither is listed, and with `includeClosed: true` both are, each with `closed: true`

#### Scenario: Projects with their modes

- **WHEN** an agent lists projects with Personal container "Garden" and sub-project "Editor" of Project work container "Taskhub"
- **THEN** it gets "Garden" with mode `personal`, "Taskhub" with mode `project`, and "Editor" with mode `project` and parent Taskhub's ID

#### Scenario: A work loop

- **WHEN** an agent lists to-do work, gets one task, reads its description, starts it, comments and completes it
- **THEN** each call returns only its listed fields, and the task's history and comments show the agent's name

#### Scenario: Own suggestions

- **WHEN** "planner" suggests an insert on a task's description and a tombstone of an exploration, and "reviewer" suggests something else
- **THEN** `GET suggestions` as "planner" returns its two, the tombstone first, and with `status: "pending"` only the pending ones

#### Scenario: Search by tag

- **WHEN** page "Restart the fleet" is tagged `runbook` and an agent searches "runb", then searches with `tag: "Runbook"` and an empty query
- **THEN** both answers list the page with `tags: ["runbook"]`

#### Scenario: Paging search results

- **WHEN** three pages match "plan" and an agent searches with `limit: 2`
- **THEN** it gets two with `more: true` and a `cursor`, and the next call with that cursor gets the third
