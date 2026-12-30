## Why

A task's history shows only its transitions. Comments, edits, renames, references, schedule changes and suggestions leave no trace, so there's no telling who changed what, and agents can't read the history at all.

Ported from the history half of `openspec/cloudscape-import/2026-10-28-comments-and-history`. The problem exists here: `task_transitions` is the only record.

## What Changes

- Every change to a task is recorded with who made it and when, in the same step as the change. Edits close together are one entry.
- The History tab lists these with the transitions, newest first, starting with "Created".
- Agents read it with `GET task/:id/history` and the `list_history` tool (29 tools).

## Capabilities

### New Capabilities
- `task-history`: recorded task events, and agents reading the history.

### Modified Capabilities
- `task-screen`: "Task history" lists every entry.
- `agent-api`: "Agent functions" gets the history.
- `agent-mcp`: "MCP server for agents" gets `list_history`.

## Non-goals

- Comments on explorations and updates, the import's other half: findings do that here.
- History for pages and projects, and what exactly an edit changed.
- Filling in what happened to tasks before this, other than when they were created.

## External dependencies

None: the history keeps using the design system's `List`.

## Impact

- New: `db/migrations/013_task_events.sql`, `src/domain/tasks/task-events.ts`, `app/lib/task-history.server.ts`.
- Recording: the task, comment, chore, tag and suggestion services; the page editor's saves of tasks go through `TaskService.editBody`.
- `app/lib/task-overview.server.ts`, `app/components/task-relations.tsx`, `app/lib/agent/*`, `mcp/*`.
- Tests: `tests/contract/task-history.contract.ts` (memory and SQLite), `tests/app/task-history.test.ts`, `tests/e2e/task-history.spec.ts`.
