## Why

Every bug, feature request or ticket starts from an empty body, so the same sections (steps to reproduce, expected and actual behaviour, acceptance criteria) get retyped or forgotten. A repository of templates, each tied to a task kind or to pages, gives every new task or page the right form to fill in, for the human and for agents.

## What Changes

- A new **template**: a name, what it applies to (one task kind, or `page`), an optional title prefix (e.g. `[bug] `) and a body page edited with the block editor. Templates are global: every project sees the same ones. One kind can have several templates (work: "Bug", "Feature request"); a name is unique within what it applies to.
- Creating from a template copies the template's body blocks into the new task's or page's body (fresh block IDs, same order and nesting; references keep their targets) and puts the title prefix in front of the title, unless the title already starts with it. Nothing links back: editing or deleting a template only affects tasks and pages created after the edit is saved.
- Every New task dialog gets a **Template** select (default "Blank") listing only the templates for that kind, shown when there is at least one. The New page dialog (workspace pages) and the New document dialog (library documents) list only `page` templates.
- A **Templates** screen (`/templates`, linked from the side navigation) lists templates grouped by what they apply to, and creates, edits (name, applies to, title prefix, body) and deletes them.
- Agents: a new `list_templates` function and MCP tool, and an optional `template` (ID, ID prefix, or name) on `create_task` and `create_page`. A template that doesn't apply to the kind (or to pages) is refused.
- `TaskService.copyBody` is generalised into a block-level copy from any page to any page, used by promotions, chore occurrences and templates.
- Migration `018_templates.sql`: the `templates` table; template body pages are owned roots with `owner_kind = 'template'`.

## Capabilities

### New Capabilities
- `task-templates`: templates, applying them to new tasks and pages, and the Templates screen.

### Modified Capabilities
- `agent-api`: `list_templates`, and `template` on task and page creation.
- `agent-mcp`: the `list_templates` tool and the `template` parameter.

## Non-goals

- Project-specific templates: every template is global.
- Templates for code reviews: a review is created from a CR ID and its body is written by the review pipeline.
- Templates setting anything but the body and title prefix: a chore's schedule or urgency, a ticket's severity or URL, an experiment's hypothesis. These belong to a later project-templates scope.
- Any link from a task or page back to its template, or updating existing tasks when a template changes.
- Agents creating, editing or deleting templates.
- Applying a template to an existing task or page, or to sub-pages created inside the editor.
- Template variables or placeholders filled in at creation.
- Showing templates in the global search, the mention picker or the agent page search.

## Cloudscape gaps

None. The dialogs use Select, the Templates screen is a Table with a Header and actions, and the template body uses the existing block editor.

## Impact

- `db/migrations/018_templates.sql`; `tests/migration-009.test.ts` (migration list); `tests/unit-of-work.test.ts` (new repository).
- New `src/domain/templates/` (types, repository, service, protection hook); memory and SQLite repositories in `src/infra/`; `src/composition.ts` (service, protection hook, `Repositories`).
- `src/domain/blocks/` gains a page-to-page copy; `src/domain/tasks/task.service.ts` uses it and `create` takes an optional `templateId`.
- `app/components/new-task-dialog.tsx`, `new-page-dialog.tsx`, the library's New document dialog, their actions (`app/routes/task-list.tsx`, `create.ts`, `library.tsx` and their `*.server.ts` helpers).
- New routes `templates.tsx` and `template.tsx` in `app/routes.ts`; side navigation in `app/routes/shell.tsx`.
- `app/lib/agent/functions.server.ts`, `app/routes/api.agent.ts`, `mcp/tools.ts`, `mcp/outputs.ts`, `mcp/README.md`, `tests/mcp.test.ts`, `tests/app/agent-api.test.ts`; after merging, `just install-mcp` and reconnecting `/mcp`.
