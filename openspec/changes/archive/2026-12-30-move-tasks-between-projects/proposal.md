## Why

A task made in the wrong project can only be deleted and written again, losing its comments, history and links.

This is this repo's own design: `openspec/cloudscape-import/2026-12-07-move-tasks-and-suggest-sub-projects` moves tasks between sub-projects, which don't exist here, and excludes moving to another project.

## What Changes

- The task page has "Move…", which moves the task to another project.
- Tasks that must share a project move together: a lineage (`born_from` and `iterates_on` stay in one project), and a chore's series.
- The move is in each moved task's history, and the project tag follows.
- An agent's Markdown mention with an empty label shows the target's title, instead of the whole write being refused.

## Capabilities

### Modified Capabilities
- `task-entity`: "Moving a task to another project".
- `task-screen`: "Moving a task".
- `task-history`: "Recorded task events".
- `page-tags`: "Project tag on creation".
- `agent-api`: "Empty mention labels".

## Non-goals

- Agents moving tasks, or suggesting it.
- Moving several unrelated tasks at once, library documents, or whole projects.
- Moving part of a lineage or series.

## External dependencies

None: the design system's `Button`, `Dialog` and `Select`.

## Impact

- `src/domain/tasks/{task.service,task.repository,types}.ts`, both task repositories, `src/domain/tags/tag.service.ts`, `src/domain/blocks/markdown.ts`.
- `app/lib/{task-actions,task-overview,task-history}.server.ts`, `app/components/move-task.tsx`, `app/routes/task.tsx`.
- No migration: `tasks.project_id` is updated.
