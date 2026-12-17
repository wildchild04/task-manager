## Context

Task bodies, project pages and comment bodies are owned root pages in the `blocks` table (`owner_kind`, `owner_id`), protected by per-owner hooks registered in `src/composition.ts`. Task titles live in the body page's root block content. `TaskService.copyBody` (`src/domain/tasks/task.service.ts:279`) already copies one task's body into another's for promotions and chore occurrences, but only task to task. Workspace pages are created in `app/lib/workspace-pages.server.ts`, library documents in `app/lib/library.server.ts`, and the agent API's `createTask` / `createPage` in `app/lib/agent/functions.server.ts` build their own inserts.

## Goals / Non-Goals

**Goals:** global templates per task kind or for pages; applying one on create, in the web dialogs and the agent API; a screen to manage them.

**Non-Goals:** see the proposal (project templates, attributes, back-links, agent-managed templates, placeholders).

## Decisions

### Table

```sql
-- 018_templates.sql
CREATE TABLE templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  -- A task kind, or 'page'.
  applies_to TEXT NOT NULL CHECK (applies_to IN ('exploration', 'update', 'work', 'chore', 'ticket', 'experiment', 'page')),  -- not 'code_review'
  title_prefix TEXT,
  -- The owned root page (owner_kind 'template', owner_id = id) holding the body.
  body_page_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX templates_name ON templates (applies_to, name COLLATE NOCASE);
```

No `project_id`: templates are global (user decision). The unique index makes a name an unambiguous handle for agents within a kind. The CHECK lists `TASK_KINDS` minus `code_review`, plus `page`. Code reviews are excluded: a review is created from a CR ID and its body is written by the review pipeline (sections, drafts), so a form to fill has no place. A new kind would need a migration, which is acceptable since adding a kind already touches modes and migrations.

*Alternative:* store the body as Markdown text in the row. Rejected: it loses block types the Markdown conversion doesn't round-trip and needs a second editor.

### Domain

- `src/domain/templates/`: `types.ts` (`Template`, `TEMPLATE_OWNER_KIND = "template"`, `TEMPLATE_TARGETS = [...TASK_KINDS.filter((k) => k !== "code_review"), "page"]`), `template.repository.ts`, `template.service.ts` (`list(appliesTo?)`, `get`, `create`, `update`, `delete`), and `templateProtection` (the body root can't be deleted except by `delete`, which bypasses it like task deletion does).
- Memory and SQLite repositories in `src/infra/`, added to `Repositories` and `tests/unit-of-work.test.ts`.
- `src/domain/blocks/copy.ts`: `copyPageContent(repos, newId, fromPageId, toPageId)`, the current `copyBody` loop lifted out. `TaskService.copyBody` calls it with the two body page IDs, so promotions and chores keep their behaviour.
- `TaskService.create` takes `templateId?`. Inside the same unit of work it loads the template, checks `appliesTo === kind`, prefixes the title (`applyPrefix(title, prefix)`: unchanged when `title.toLowerCase().startsWith(prefix.toLowerCase().trimEnd())`), inserts the task and copies the body. One transaction, so a bad template creates nothing.
- Pages: a `TemplateService.applyToPage(repos, templateId, pageId)` helper, used by the workspace-page and library-document actions and by the agent `createPage`, after the page insert in the same batch scope.

### Where the prefix check trims

`[bug] ` with a trailing space is the common form. Comparing against the prefix with trailing whitespace trimmed treats "[bug]Login" and "[Bug] Login" as already prefixed, which avoids "[bug] [Bug] Login".

### UI

- A `TemplateSelect` in `app/components/` (Cloudscape Select, hidden input `template`) used by every dialog in `new-task-dialog.tsx`, by `NewPageDialog` and by the library's New document dialog. Each dialog gets its kind's templates as a prop.
- Data: the shell loader already feeds the New page dialog; it adds `templates` (id, name, appliesTo, titlePrefix), a small list. The project-home and task-list loaders read it from the shell's data (`useRouteLoaderData`) rather than each loading it.
- `/templates` (`routes/templates.tsx`): Table grouped by applies-to, header actions Create and Delete (with a confirmation Modal); create posts and redirects to `/templates/:id`. `/templates/:id` (`routes/template.tsx`): a form for name, applies to, title prefix (Save), and the block editor on the body page, as on the page screen.
- Side navigation: a "Templates" link after Home.

### Agent API and MCP

- `listTemplates(services, query)` and `GET /api/agent/templates`; `template` on `createBody` and `pageBody`, resolved by `resolveTemplate(services, value, appliesTo)`: exact ID, then a unique ≥6-char ID prefix (`resolveId`), then a name match among that target's templates.
- `createTask` passes `templateId` to `services.tasks.create`, then appends the `description` blocks as today, so they land after the template's. `createPage` applies the template before inserting the Markdown blocks.
- `mcp/tools.ts` (new tool, two new parameters, descriptions), `mcp/outputs.ts`, `mcp/README.md`, `tests/mcp.test.ts`.
- The "Agent functions" table in `openspec/specs/agent-api/spec.md` and the tool list in `openspec/specs/agent-mcp/spec.md` get `list_templates` through MODIFIED deltas added during implementation (copied from the current spec text by script, per the repo's archive rules).

## Risks / Trade-offs

- **Template bodies with mentions** create backlinks from the template page to their targets, and every copy creates more. Acceptable; the copies are real references.
- **Copying images** copies the image block, not the stored content; both point at the same content ID. Deleting content isn't a feature today, so nothing breaks.
- **Live updates**: template edits advance the change feed like any write; dialogs reading templates from the shell loader revalidate with it.

## Migration Plan

Additive migration; no existing rows change. Rollback is removing the code; the empty table can stay.
