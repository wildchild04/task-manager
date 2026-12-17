## 1. Domain

- [x] 1.1 `TaskService.move`/`moveWithin`: every kind, within the task's container (container ↔ its sub-projects, sub-project ↔ sibling); "A task moves only within its container"; closed shift refused; same project is a no-op.
- [x] 1.2 `TaskService.moveMany(ids, projectId, actor)`: one unit of work, all or none, returns the IDs that moved.
- [x] 1.3 `GroupingSuggestionService`: sub-project suggestions on containers that aren't shifts (new sub-project only, optional tasks of any kind in the container); shifts keep root cause rules; one pending grouping per task across both; outdated only when it lists tasks and all are gone; approve/reject/withdraw/reopen unchanged.
- [x] 1.4 Unit tests: task service moves (every rule and scenario), sub-project suggestions (approve with/without tasks, undo, conflict, refusals).

## 2. Agent API and MCP

- [x] 2.1 `POST tasks/move` (`moveTasks`): prefix resolution, ticket `forbidden`, held work `claimed`, codes; `moved` list.
- [x] 2.2 `POST sub-project-suggestion` (`suggestSubProject`); `GET suggestion/:id`, `GET suggestions` and withdraw report `action: "sub_project"`, place `project:<parent>`, `tasks`, `subProject`; `get_task`'s `groupingSuggestion` for listed tasks.
- [x] 2.3 Permissions text, MCP tools `move_task` and `suggest_sub_project` (descriptions, annotations, output schemas), `mcp/README.md`.
- [x] 2.4 Tests: agent API scenarios, MCP tool list, structured content and annotations.

## 3. Web app

- [x] 3.1 Task page: sub-project control (generalised from the ticket root cause control) with "New sub-project…", for every task outside shifts; `task.tsx` move intent; pending-suggestion notice.
- [x] 3.2 Container home: `GroupingReview` on every open container, wording by mode ("sub-project", "group", "root cause"); approve message for tasks/no tasks.
- [x] 3.3 Home dashboard "Waiting for review" lists sub-project suggestions under their container; history labels by mode.
- [x] 3.4 Unit tests for the view models; e2e: move from the task page; approve and undo a sub-project suggestion.

## 4. Verify and ship

- [x] 4.1 Typecheck, full vitest, build, full Playwright (Chromium + Firefox).
- [x] 4.2 Desktop sandbox: suggest a sub-project of LEAP with the wizard tasks through the API, approve it, check page e86d43a2's mentions.
- [x] 4.3 Archive the change, merge into main, verify on main.
