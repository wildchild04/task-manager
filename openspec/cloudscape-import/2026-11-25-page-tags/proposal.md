## Why

Pages have no metadata beyond their place in the tree, so there's no way to say "this is a runbook" or "this is about SVS" and find it again that way. The top-bar search matches titles and IDs only. Tags are the agreed first step (exploration "Document searching"): they let the search find pages by what they are and what they're about, and they are what later filtering and faceting will build on.

## What Changes

- Every page can carry tags: workspace pages, library documents, nested pages, task description pages and project home pages. A tag is lower-case text (trimmed, inner spaces collapsed, 1–60 characters, no commas); `COE` and `coe` are the same tag.
- **Kind tags:** `runbook`, `how-to`, `reference`, `design`, `decision`, `investigation`, `notes`, `status`, `coe` are the document kind tags. A page has at most one: adding a kind tag replaces the page's previous kind tag. A task's description page has its task type (`work`, `ticket`, `exploration`, …) as its kind instead: derived, not stored, shown as a fixed token and matched by search; document kind tags are refused there. Every other tag is a free-form topic tag.
- **Project tag by default:** a page created inside a project (a library document, a page nested in one, a task's description page, the project's home page, a page nested in a task's description) gets the project's name as a tag when it's created. It's an ordinary tag: it can be removed.
- **Tag picker** under the title of a page, a task's Description tab and a project's Description tab: the page's tags as removable tokens and an input that autocompletes from the kind tags, the topic starter tags (`leap`, `svs`, `dags`, `wnks`, `oncall`, `mcp`, `editor`) and every tag in use. Enter or choosing a suggestion adds the tag. Changes save at once and show to other viewers through live updates. Tagging existing pages is done with the same picker (or by an agent).
- **Search:** the top-bar search also matches tags by prefix (a page whose tag starts with the text), after title matches, showing the matched tag. The agent API's `search_pages` matches tags the same way, returns each page's `tags`, and takes an optional `tag` that keeps only pages with exactly that tag.
- **Agents:** `read_page`, `read_description` and `read_project_description` return the page's `tags`; `create_page` takes optional `tags`; a new `set_page_tags` tool adds and removes tags on a page, a task's description or a project's home page, and returns the page's tags.
- Deleting a page drops its tags.

## Capabilities

### New Capabilities
- `page-tags`: tag storage and rules, kind tags, the project tag on creation, the tag picker.

### Modified Capabilities
- `app-shell`: the global search matches tags.
- `agent-api`: tags on `search_pages`, `read_page`, `read_description`, `read_project_description`, `create_page`; new `set_page_tags`.
- `agent-mcp`: the `set_page_tags` tool.

## Non-goals

These are left for a follow-up exploration on interacting with tags (listed on the task):

- Renaming, merging or deleting a tag everywhere; pruning unused tags from autocomplete.
- A tag browse page (all tags with counts, a tag's pages).
- Tags on library tree rows, task lists, the mention menu or search result rows beyond the matched tag.
- Filtering the library tree or task lists by tag; search facets; a `#tag` query syntax.
- Tag colours or groups beyond kind/topic; bulk tagging.
- Re-tagging when a page moves to another project or a project is renamed; carrying tags over when a task is promoted or copied.
- Full-text search.

## Cloudscape gaps

None for the picker: it is a Cloudscape `Autosuggest` in token mode (removable tokens inline, the typed text offered as "Add tag …"), and a task's fixed kind is a read-only `TokenGroup` token. Fields placed inside the block editor (the picker sits under the editable title) need the editor to leave their typing alone: its `beforeinput` handler now ignores events from `input` and `textarea` elements.

## Impact

- New migration `db/migrations/016_page_tags.sql` (`page_tags`), `src/domain/tags/` (rules, repository port, `TagService`), memory and SQLite repositories, composition wiring (block, task and project creation hooks).
- `app/lib/page-search.server.ts`, `app/components/global-search.tsx`, new `app/components/tag-picker.tsx`, `app/lib/page-tags.server.ts` and `app/routes/api.page-tags.ts`; loaders of `page.tsx`, `task.tsx`, `project-home.tsx`; `app/editor/page-editor.tsx` (`beforeinput` from fields).
- `app/lib/agent/functions.server.ts`, the agent API route, `mcp/tools.ts`, `mcp/outputs.ts`, `mcp/README.md`.
- Tests: migration list, unit-of-work, tag service, page search, agent API, MCP, e2e for the picker and tag search.
