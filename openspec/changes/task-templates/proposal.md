## Why

Every bug, runbook or chore starts from an empty body, so the same sections get retyped or forgotten.

Ported from `openspec/cloudscape-import/2026-12-10-task-templates`.

## What Changes

- **Templates**: a name, what it applies to (one task kind, or pages), an optional title prefix and a body edited with the block editor. Every project shares them.
- Creating a task, workspace page or library document can start from one: its body is copied and its prefix put before the title. Nothing links back to the template.
- The create dialogs offer the templates that apply, when there are any.
- A Templates screen, linked from the navigation, creates, edits and deletes them.
- Agents list templates (`list_templates`) and give one to `create_task` and `create_page`.

Different from the source: this app's four task kinds only; prefixes are stored trimmed and put before the title with a space, since forms trim what's typed; a prefix ending in a letter isn't taken as already there in the middle of a word ("Bug" and "Buggy"); an agent's `template` is matched by name before ID.

## Capabilities

### New Capabilities
- `task-templates`: templates, creating from them, the dialogs and the Templates screen.

### Modified Capabilities
- `agent-api`: adds Agents use templates. (Builds on the `page-tags` change, which must be archived first; the Agent functions table gets the new rows.)
- `agent-mcp`: adds Templates through the tools.
- `app-shell`: adds Templates in the navigation.

## Non-goals

- Templates for one project only; placeholders filled in on creation; anything beyond the title and body (tags, urgency, schedule).
- Applying a template to something that exists, or to pages made inside the editor.
- Agents creating, changing or deleting templates. Templates in search or mentions.
- Pages inside a template's body.

## External dependencies

None: the screens use the design system's `Select`, `Table`, `TextField` and `Dialog`. The navigation uses the `content_copy` icon, as there's none for templates.

## Impact

- `db/migrations/012_templates.sql`, `src/domain/templates/`, `src/domain/blocks/copy.ts` (from `TaskService.copyBody`), template repositories, `src/composition.ts`, task and page creation.
- `app/routes/{templates,template}.tsx`, `app/components/{template-select,template-fields,delete-template}.tsx`, the create dialogs, the shell, `app/lib/agent/`, `mcp/`.
- An MCP server started before this change keeps working, without templates until it restarts.
