# task-history Specification

## Purpose
What happened to a task, who did it and when, for the human and for agents.

## Requirements

### Requirement: Recorded task events
Besides its transitions, which keep their own records, every change to a task SHALL be recorded with who made it (the human or an agent's name) and when: created (also by a transition: promoted work, a chore's next occurrence); renamed; description edited; tags changed; a comment or finding added, edited or deleted; a reference added or removed; urgency or schedule changed; moved to another project; and a suggestion about the task or its description made, revised, sent back for changes, approved, rejected, withdrawn or reopened. What a task is created with SHALL be part of its creation, and the comment a `return` posts part of the return.

An event SHALL be recorded in the same step as its change, so a refused change records nothing, and a change that leaves the title, tags, urgency or schedule as it was SHALL record none. Repeated edits of the same title, description, comment or finding by the same actor, less than 10 minutes apart and with nothing else in between, SHALL be one event at the latest edit's time, since the editor saves as it is typed in. Deleting a task SHALL remove its events.

#### Scenario: Typing is one edit
- **WHEN** the human edits a task's description three times within five minutes
- **THEN** its history has one "Edited the description" by "You", at the last edit's time

#### Scenario: Created by promotion
- **WHEN** an agent's exploration is promoted by the human
- **THEN** the new work's history starts with "Created by promotion" by "You"

#### Scenario: An approved suggestion
- **WHEN** "builder" suggests renaming a task and the human approves it
- **THEN** its history shows, newest first, the approval by "You", "Renamed" with the new title, and the suggestion by "builder"

### Requirement: Agents read the history
`GET task/:id/history` and the `list_history` tool SHALL return a task's transitions and events newest first, at most `limit` (default 10) with `cursor` for older ones, each as `{ id, type, label, from?, to?, actor?, note?, at }`: `type` is `transition` or `event`, `from` and `to` are a transition's states, `actor` is `human` or the agent's name (absent when it wasn't recorded), and `at` is an ISO time.

#### Scenario: Paging the history
- **WHEN** an agent starts a work task and reads its history with `limit: 1`
- **THEN** it gets the Start transition with `more: true` and a `cursor`, and the next page has "Created"
