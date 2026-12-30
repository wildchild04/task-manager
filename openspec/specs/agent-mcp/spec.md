# agent-mcp Specification

## Purpose
TBD - created by archiving change agent-api. Update Purpose after archive.
## Requirements
### Requirement: MCP server for agents
A stdio MCP server in `mcp/` SHALL expose the agent API as tools — `list_projects`, `create_project`, `list_tasks`, `create_task`, `get_task`, `read_description`, `list_comments`, `list_history`, `list_references`, `transition`, `comment`, `append_description`, `list_findings`, `add_finding`, `edit_finding`, `delete_finding`, `search_pages`, `read_page`, `read_page_asset`, `create_page`, `suggest`, `suggest_action`, `list_suggestions`, `get_suggestion`, `revise_suggestion`, `withdraw_suggestion`, `get_markdown_guide` — with parameters matching the API's requests (`read_page` and `read_description` taking `anchors`). It SHALL be configured by `APP_URL` and `AGENT_TOKEN` (the agent's own token, which decides its name), and send the token with every call; `AGENT_NAME` SHALL be ignored when set. Each tool's description SHALL state what it returns, its defaults and caps, and how to ask for more; `add_finding`'s description SHALL say that findings record an exploration's results, are added without approval, and that an agent may edit and delete only its own; `suggest`'s description SHALL say to read with `anchors: true` first to get block IDs, and that a human approves or rejects every suggestion; `suggest_action`'s description SHALL list what can be suggested (renaming or deleting a project, page or task, a chore's schedule, and the ending transitions) and say that a human approves or rejects it; `list_suggestions`'s description SHALL say it lists only the agent's own open suggestions and that `changes_requested` ones have feedback to read with `get_suggestion`; `revise_suggestion`'s description SHALL say it changes the same suggestion in place, which fields fit which action, and to withdraw and suggest again to change the action, target or subject; the `suggest` description SHALL explain that a replacement retains the target’s nested blocks under the first proposed block, or after the proposed blocks if the first cannot hold them, and that tables are replaced whole; every tool that takes Markdown SHALL point to `get_markdown_guide` and say that unsupported Markdown comes back as `warnings`. `read_page_asset`'s description SHALL say it returns an uploaded image listed in `assets` by `read_page` or `read_description`, that external image URLs are never fetched, and which formats come back. Tool results SHALL be the API's response, compact (no added fields, no pretty-printing), except `read_page_asset`, whose result SHALL be the image as MCP image content (its bytes and MIME type) followed by a text item with the API's response without `data`; API errors SHALL come back as tool errors with the API's code and message.

#### Scenario: Tool call
- **WHEN** an agent calls `list_tasks` with `state: "todo"` and `limit: 3`
- **THEN** the result is at most three `{ id, fullId, kind, state, title }` entries and `more`, and nothing else

#### Scenario: Refused change
- **WHEN** an agent calls `transition` with a transition not allowed from the task's state
- **THEN** the tool returns an error with code `invalid_transition`

#### Scenario: Missing configuration
- **WHEN** the server starts without `APP_URL` or `AGENT_TOKEN`
- **THEN** it exits with a message naming the missing variable

#### Scenario: Suggest through the tools
- **WHEN** an agent calls `read_page` with `anchors: true`, then `suggest` with `action: "insert"` and `after` set to an anchor from it
- **THEN** the result is `{ ok, id }`, and `get_suggestion` with that ID reports `pending`

#### Scenario: Learning the Markdown
- **WHEN** an agent calls `get_markdown_guide`
- **THEN** the result is the API's guide, listing the supported blocks and what isn't supported

#### Scenario: Findings through the tools
- **WHEN** an agent calls `add_finding` on an exploration, then `list_findings` on it
- **THEN** the first result is `{ ok, id }`, and the list starts with that finding by the agent

#### Scenario: Suggesting an action through the tools
- **WHEN** an agent calls `suggest_action` with `action: "delete"` and a `page`
- **THEN** the result is `{ ok, id }`, and `get_suggestion` reports it `pending` with the page as its subject

#### Scenario: Creating a project through the tools
- **WHEN** an agent calls `create_project` with the title "Garden"
- **THEN** the result is `{ ok, id }`, and `list_projects` includes "Garden"

#### Scenario: Revising through the tools
- **WHEN** the human requested changes on an agent's suggestion, and the agent calls `list_suggestions` with `state: "changes_requested"`, `get_suggestion`, then `revise_suggestion`
- **THEN** the list includes it, `get_suggestion` shows the `feedback`, and `revise_suggestion` returns `{ ok, revision }`

#### Scenario: Looking at an image through the tools
- **WHEN** an agent calls `read_page` on a page holding an uploaded PNG, then `read_page_asset` with the page and the ID from `assets`
- **THEN** the result is an image item with `mimeType: "image/png"` and the image's bytes, then a text item `{"id":…,"type":"image/png","size":…,"width":…,"height":…}`

#### Scenario: What a replacement keeps
- **WHEN** an agent reads the `suggest` description
- **THEN** it explains where retained nested blocks go and says not to repeat them

### Requirement: Project home pages are agent-addressable
`search_pages` SHALL list a project home page with `place: "Project"`. `read_page`, `read_page_asset` and `suggest` SHALL accept either that page ID or the project's ID, with a project ID resolving to its home page. Pending block suggestions on a project home SHALL render through the same review controls as other page suggestions. Comments and findings remain author-edited records and are not agent-addressable suggestion targets.

#### Scenario: Suggesting on a project home
- **WHEN** an agent calls `read_page` with a project ID and `anchors: true`, then calls `suggest` with that project ID and an anchor from the read
- **THEN** the project's home page is read and holds the pending suggestion for the human to review

### Requirement: Tool annotations
Every tool SHALL declare MCP annotations with `openWorldHint: false`. Read-only tools SHALL declare `readOnlyHint: true`; all others SHALL declare `readOnlyHint: false` and explicit `destructiveHint` and `idempotentHint` values. Editing or deleting a finding, revising a suggestion, and withdrawing a suggestion SHALL be marked destructive. Editing a finding and withdrawing a suggestion SHALL be marked idempotent.

#### Scenario: Reads are marked read-only
- **WHEN** a client lists the tools
- **THEN** `read_page` has `readOnlyHint: true`, and `transition` has `readOnlyHint: false` and `destructiveHint: false`

#### Scenario: Overwrites are marked destructive
- **WHEN** a client lists the tools
- **THEN** `edit_finding` has `destructiveHint: true` and `idempotentHint: true`

### Requirement: MCP tools publish structured responses
Every agent MCP tool SHALL declare an `outputSchema` describing its successful API response. Successful tool calls SHALL return that response both as compact JSON text and as MCP `structuredContent`; the two representations SHALL describe the same response. Schemas SHALL permit additional fields so an updated app response remains compatible with an already-installed server. Starting the server SHALL fail if a registered tool lacks an output schema. API errors SHALL remain MCP tool errors carrying the API error code and message, without `structuredContent`.

#### Scenario: Client uses structured output
- **WHEN** an agent successfully calls an MCP tool
- **THEN** the response includes `structuredContent` that satisfies the tool's declared output schema and compact JSON text for the same response

#### Scenario: API refusal
- **WHEN** the agent API refuses an MCP tool call
- **THEN** the MCP response is a tool error with the API's code and message and does not include `structuredContent`

#### Scenario: Missing schema
- **WHEN** the server registers an MCP tool that has no output schema
- **THEN** server creation fails before accepting client connections

### Requirement: Tags through the tools
The MCP server SHALL offer `set_page_tags` (`POST page-tags`), whose description lists the kind tags and says a page has at most one of them, and SHALL declare it `readOnlyHint: false`, `destructiveHint: true` and `idempotentHint: true`. `search_pages` SHALL take an optional `query` and `tag`, and `create_page` optional `tags`; `search_pages`, `read_page` and `read_description` SHALL return `tags`. An answer without `tags`, from an app older than the server, SHALL still be accepted from the tools that read.

#### Scenario: Tagging through the tools
- **WHEN** an agent calls `set_page_tags` with a page's ID and `add: ["runbook"]`
- **THEN** the result is `{ ok, tags }` with `runbook` among the tags

### Requirement: Templates through the tools
The MCP server SHALL offer `list_templates` (`GET templates`, with an optional `appliesTo`), declared `readOnlyHint: true`, whose description says every project shares the templates and each applies to one task kind or to pages. `create_task` and `create_page` SHALL take an optional `template`, and their descriptions SHALL say that the template's blocks come before the given content and that its title prefix is added unless the title already starts with it.

#### Scenario: Create from a listed template
- **WHEN** an agent calls `list_templates` with `appliesTo: "work"`, then `create_task` with a returned ID as `template`
- **THEN** the task has the template's body and title prefix
