## Why

Agents can't put work into the right sub-project. 19 "[Parent ASIN wizard]" work tasks were created directly in LEAP and belong in a sub-project, but the agent API has no way to create a sub-project or to move a task, and the web app moves only tickets (between their shift and its root causes). Recreating the tasks loses their comments and history and breaks every mention of the old IDs (page e86d43a2 links all 19).

## What Changes

- **Moving any task within its container.** A task of any kind can move between a container and its own sub-projects: container to sub-project, sub-project back to the container, and between two sub-projects of the same container. Moves anywhere else are refused (`validation`), as are moves into, out of or within a closed shift. A sub-project always has its container's mode, so the task's kind is always offered there, and a code review's CR stays unique (it is unique per container already). The task keeps its ID, description, comments, references, steps, diagnostics and history; the move is recorded in its history ("Moved to …"). This generalises today's ticket-only move ("a ticket moves only within its shift").
- **Agents move tasks.** New agent function `POST tasks/move` `{ ids, project }` → `{ ok: true, moved }` and MCP tool `move_task`. `ids` (1 to 50, by prefix) all move or none do. Tasks already in `project` are left as they are and not counted in `moved`. A work task another agent holds is refused with `claimed`. Tickets are refused with `forbidden`: agents group tickets with `suggest_root_cause`, which the human approves.
- **Agents suggest sub-projects.** New agent function `POST sub-project-suggestion` `{ parent, title, summary?, tasks?, note? }` → `{ ok: true, id }` and MCP tool `suggest_sub_project`. Nothing is created until the human approves it on the container's home; approving creates the sub-project (its `summary` as its description) and moves the listed `tasks` (optional, from the container or its sub-projects) into it in one step, with Undo. It reuses the root cause suggestion mechanism (same storage, review card, one-pending-suggestion-per-task rule, outdated rule, history entries); On-call shifts are refused there (`validation`: use `suggest_root_cause`), as are closed shifts and sub-projects as `parent`. `get_suggestion` reports it with `action: "sub_project"`, place `project:<parent>`, `tasks` and, once approved, `subProject`; `withdraw_suggestion` and `list_suggestions` cover it.
- **Web app.**
  - The task page shows, for every task in a container that is not a shift, its sub-project (linking to it, or "None") with a **Move** control: a dialog listing "None (directly in <container>)", the container's sub-projects, and "New sub-project…" (named in the dialog, created and moved into at once), like the ticket's root cause control. The ticket control is unchanged.
  - A container's home shows pending sub-project suggestions above its tabs with Approve, Reject and Undo, like a shift's root cause suggestions; the home dashboard's "Waiting for review" lists them under the container.
  - A task in a pending sub-project suggestion says so on its page.

## Capabilities

### Modified Capabilities
- `project`: moving a task within its container; agents' sub-project suggestions.
- `on-call`: the ticket move requirement no longer refuses other kinds (the general rule covers them).
- `task-screen`: the sub-project control and the pending-suggestion notice on the task page.
- `project-screens`: sub-project suggestions on the container's home and in "Waiting for review".
- `agent-api`: `POST tasks/move`, `POST sub-project-suggestion`, permissions, and the suggestion responses.
- `agent-mcp`: `move_task` and `suggest_sub_project` tools and their annotations.

## Non-goals

- Moving a task to a different container (another project), or changing a task's kind or mode.
- Agents creating projects or sub-projects directly, or suggesting top-level projects.
- Agents moving tickets directly (they keep `suggest_root_cause`).
- Suggesting a move into an existing sub-project (agents move directly; humans move from the task page).
- Moving a sub-project to another container, or promoting a sub-project to a container.
- Bulk move in the web app (one task at a time from its page).

## Cloudscape gaps

None: the task page control reuses Box, Link, Button (inline-link), the shared FormDialog with Select and Input; the review card reuses the existing `GroupingReview` (Alert, Container, Header, List, StatusIndicator) with mode-aware wording.

## Impact

- `src/domain/tasks/task.service.ts` (`move`/`moveWithin` for every kind, `moveMany`), `src/domain/suggestions/grouping-suggestion.ts` (containers of any mode but On-call for sub-project suggestions; optional tasks; `kind` of suggestion derived from the container's mode). No migration: `grouping_suggestions.shift_id` holds the container ID and `ticket_ids` the task IDs (columns keep their names; documented in the repository).
- `app/lib/agent/functions.server.ts`, `request.server.ts`; `app/lib/task-overview.server.ts` (sub-project view, history labels by mode), `app/lib/projects.server.ts` (groupings on every container but closed shifts), `app/lib/home.server.ts`; `app/routes/task.tsx` (move intent), `app/routes/project-home.tsx`; `app/components/root-cause.tsx` (generalised to a sub-project control), `app/components/grouping-review.tsx` (wording by mode).
- `mcp/tools.ts`, `mcp/outputs.ts`, `mcp/README.md`.
- Tests: task service, grouping suggestions, agent API, MCP, task page and project home (unit), e2e for moving from the task page and approving a sub-project suggestion.
