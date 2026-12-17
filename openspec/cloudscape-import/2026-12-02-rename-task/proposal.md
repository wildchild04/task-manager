## Why

Agents can't change a task's title after creating it: the agent API and MCP edit a task's description, tags and state, but not its title. Renaming by hand or recreating the task (new ID, broken links) were the only ways out, e.g. when three tasks needed a `[DCCS Ops Review]` prefix. The task's history also only keeps the new title of a rename, so what it was called before is lost.

## What Changes

- New agent function `POST task/:id/title` `{ title }` → `{ ok: true, title }` and MCP tool `rename_task { id, title }`. The title is trimmed and must not be empty, as for `POST tasks`. It works on any task kind, applies directly (no approval), and is refused with `claimed` on a work task another agent holds. The same title again changes nothing and records nothing.
- A rename's history event keeps the old title too: `Renamed to "New"`, with the note `was "Old"`, for agents (`list_history`) and on the task page. The human's renames from the task page record it as well.
- Renames by the same actor within 10 minutes are one event (the latest title, the first old title), like description edits, since the editor saves the title as it is typed.

The web app already edits a task's title inline (its description page's title), and mentions of a task render its live title, so neither changes.

## Capabilities

### Modified Capabilities
- `agent-api`: the `POST task/:id/title` function and its rules.
- `agent-mcp`: the `rename_task` tool and its annotations.
- `task-history`: renames keep the old title and coalesce.

## Non-goals

- Renaming projects or pages through the agent API.
- Suggesting a rename for the human to approve.
- Changing how mentions or the web app's title editing work.
- Back-filling the old title of renames recorded before this change (they show without the note).

## Cloudscape gaps

None: no UI changes; the history's existing note line shows the old title.

## Impact

- `db/migrations/017_task_event_previous.sql` (nullable `previous` column on `task_events`); `src/domain/tasks/task-events.ts`, `task.service.ts` (`rename`); SQLite and memory task event repositories.
- `app/lib/agent/functions.server.ts`, `request.server.ts`; `app/lib/page-edit.server.ts` (human renames record the old title); `app/lib/task-overview.server.ts` (history note).
- `mcp/tools.ts`, `mcp/outputs.ts`, `mcp/README.md`.
- Tests: agent API, MCP, task history, migrations.
