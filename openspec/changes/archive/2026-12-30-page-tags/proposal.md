## Why

Pages can only be found by title or by where they live. Nothing says that a page is a runbook, or that three pages in different places are about the same thing.

Ported from `openspec/cloudscape-import/2026-11-25-page-tags` and `2026-11-30-tag-picker-popover`.

## What Changes

- Any page, a task's description and a project's home page included, can have tags: short lower-case text, stored in a new `page_tags` table.
- Eight tags are document kinds (`runbook`, `how-to`, …), at most one per page. A task's description has its task's kind instead, fixed.
- A page created inside a project gets the project's name as a tag, which can be removed.
- Tags show under the title, with an "Add tag" dialog.
- The top bar's search and agents' `search_pages` also match the start of a tag. Agents read tags, give them when creating a page, and change them with a new `set_page_tags` tool.

Different from the source: no `coe` kind and no starter topics (both were about one workplace; projects' names are suggested instead), and the picker opens a dialog rather than a popover, with refusals explained inside it.

## Capabilities

### New Capabilities
- `page-tags`: storage and rules, kinds, the project tag, suggestions, the picker.

### Modified Capabilities
- `app-shell`: Global search matches tags. (Builds on the `global-search` change, which must be archived first.)
- `agent-api`: Agent functions, Agents create pages; adds Agents tag pages.
- `agent-mcp`: adds Tags through the tools.

## Non-goals

- Renaming, merging or deleting a tag everywhere; a page listing a tag's pages; filtering by tag; colours; tagging many pages at once.
- Tagging pages that already exist with their project's name, or retagging when a page moves or a project is renamed.
- Bringing back a deleted page's tags when the deletion is undone.

## External dependencies

None required: the picker uses the design system's `Dialog`, `Autosuggest` and `Chip`. The design system has no popover that takes focus and allows a list inside it (`HoverCard` closes when a suggestion is pressed), so the source's popover isn't reproduced; no request has been written, as the dialog does the job.

## Impact

- `db/migrations/011_page_tags.sql`, `src/domain/tags/`, tag repositories, `src/composition.ts`, project and task creation.
- `app/components/tag-picker.tsx`, `app/routes/{page,task,project-home,api.page-tags}`, `app/lib/{page-tags,page-search}.server.ts`, `app/lib/agent/`, `mcp/`.
- An MCP server started before this change keeps working, without `set_page_tags` until it restarts.
