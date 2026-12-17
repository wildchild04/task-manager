## 1. History keeps the old title

- [x] 1.1 Migration `017_task_event_previous.sql`: nullable `previous` column on `task_events`; add it to `tests/migration-009.test.ts`
- [x] 1.2 `TaskEvent.previous` in `task-events.ts`, the SQLite and memory repositories (insert, update); `renamed` coalesces by actor within 10 minutes, keeping the first `previous` and the latest `detail`
- [x] 1.3 Human renames from the task page (`page-edit.server.ts`) record the old title
- [x] 1.4 History label `Renamed to "X"` with the note `was "Y"` (`task-overview.server.ts`)

## 2. Agent rename

- [x] 2.1 `TaskService.rename(id, title, actor)`: trims, refuses empty, no-op for the same title, updates the description page's title and records the event in one unit of work
- [x] 2.2 Agent function `renameTask` (hold check) and route `POST task/:id/title`
- [x] 2.3 MCP tool `rename_task`: tool, output schema, annotations, README row, MCP tests

## 3. Verify

- [x] 3.1 Agent API and history tests (rename, empty, held, same title, typing coalesces)
- [x] 3.2 Typecheck, full vitest, build, full Playwright (Chromium + Firefox)
