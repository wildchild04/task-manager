## MODIFIED Requirements

### Requirement: MCP server for agents

A stdio MCP server in `mcp/` SHALL expose the agent API as tools — `list_projects`, `list_tasks`, `create_task`, `get_task`, `read_description`, `read_project_description`, `list_comments`, `list_history`, `list_references`, `transition`, `comment`, `append_description`, `rename_task`, `move_task`, `list_steps`, `update_step`, `list_diagnostics`, `add_diagnostic`, `update_diagnostic`, `mark_diagnostic_incorrect`, `clear_diagnostic_mark`, `get_or_create_shift`, `suggest_transition`, `suggest_root_cause`, `suggest_sub_project`, `set_finding`, `set_review_attributes`, `list_sections`, `read_section`, `write_section`, `mark_section_incorrect`, `clear_section_mark`, `list_drafts`, `add_draft`, `update_draft`, `delete_draft`, `search_pages`, `read_page`, `create_page`, `set_page_tags`, `suggest`, `list_suggestions`, `get_suggestion`, `withdraw_suggestion`, `get_markdown_guide`, `read_image` — with parameters matching the API's requests (`read_image` excepted: it reads uploaded content, not the agent API) (`read_page`, `read_description` and `read_project_description` taking `anchors`). It SHALL be configured by `APP_URL`, `AGENT_TOKEN` and `AGENT_NAME`, and send the token and name with every call. At startup it SHALL fill in `${VAR}` and `${VAR:-fallback}` in `AGENT_NAME` from its environment, and nothing else: a variable that is unset or empty uses its fallback, and one without a fallback, a name that ends up empty, or one holding control characters SHALL stop the server with a message naming the problem. The launcher SHALL pass a profile's `AGENT_NAME` through unexpanded, and an `AGENT_NAME` already in the environment SHALL win over the profile's. `list_steps` and `update_step` SHALL say they work on a ticket's triage steps or a code review's revision steps (`list_steps` taking `round`), and that other kinds (experiments included) have none; `write_section`'s description SHALL say that writing again adds a version and never edits one, `transition`'s that `conclude_review` suggests replacing the description with the revision's `review` section (the human approves it), and `add_draft`'s that drafts are never posted to the CR by the app. Each tool's description SHALL state what it returns, its defaults and caps, and how to ask for more; `suggest`'s description SHALL say to read with `anchors: true` first to get block IDs, that a human approves or rejects every suggestion, and that a `replace` swaps the target alone, keeping its nested blocks (which move under the first proposed block and shouldn't be repeated), while a table is replaced whole; `suggest_root_cause`'s description SHALL say to use it instead of writing a grouping into a diagnostic, to check `get_task` first for a ticket's `rootCause` and `groupingSuggestion`, and that nothing moves until the human approves; `move_task`'s description SHALL say that tasks move only between a container and its own sub-projects, keep their IDs and everything they hold, that all move or none do, and that tickets are grouped with `suggest_root_cause` instead; `suggest_sub_project`'s that nothing is created or moved until the human approves, and that shifts take `suggest_root_cause` instead; every tool that takes Markdown SHALL point to `get_markdown_guide` and say that unsupported Markdown comes back as `warnings`. Tool results SHALL be the API's response, compact (no added fields, no pretty-printing), as text and as `structuredContent`; every tool SHALL declare an `outputSchema` describing its response, and the structured content SHALL match it. `read_image` is the exception: its result is an image, so it declares no `outputSchema` and returns no `structuredContent`. The descriptions of `read_page`, `read_description` and `read_project_description` SHALL say to open an embedded image with `read_image`. API errors SHALL come back as tool errors with the API's code and message, without structured content.

#### Scenario: Tool call

- **WHEN** an agent calls `list_tasks` with `state: "todo"` and `limit: 3`
- **THEN** the result is at most three `{ id, kind, state, title }` entries and `more`, and nothing else

#### Scenario: Refused change

- **WHEN** an agent calls `transition` with `name: "cancel"`
- **THEN** the tool returns an error with code `forbidden`

#### Scenario: Missing configuration

- **WHEN** the server starts without `AGENT_TOKEN` or `AGENT_NAME`
- **THEN** it exits with a message naming the missing variable

#### Scenario: Suggest through the tools

- **WHEN** an agent calls `read_page` with `anchors: true`, then `suggest` with `action: "insert"` and `after` set to an anchor from it
- **THEN** the result is `{ ok, id }`, and `get_suggestion` with that ID reports `pending`

#### Scenario: Learning the Markdown

- **WHEN** an agent calls `get_markdown_guide`
- **THEN** the result is the API's guide, listing the supported blocks and what isn't supported

#### Scenario: A name per pane

- **WHEN** two sessions start the server with the profile line `AGENT_NAME=kiro-${HERDR_PANE_ID:-local}`, in panes `wQ:p4` and `wQ:p5`
- **THEN** they act as `kiro-wQ:p4` and `kiro-wQ:p5`, and a work task one started can't be completed by the other

#### Scenario: No pane

- **WHEN** the server starts with that template and no `HERDR_PANE_ID`
- **THEN** it acts as `kiro-local`

#### Scenario: Missing variable

- **WHEN** the server starts with `AGENT_NAME=kiro-${HERDR_PANE_ID}` and no `HERDR_PANE_ID`
- **THEN** it exits with a message naming `${HERDR_PANE_ID}`

#### Scenario: Steps are a ticket's

- **WHEN** a client lists the tools
- **THEN** there are 29, with no `add_step`, and `list_steps` and `update_step` describe a ticket's triage steps

#### Scenario: Structured results
- **WHEN** a client lists the tools and calls `get_task`
- **THEN** every tool but `read_image` has an object `outputSchema`, and the result's `structuredContent` equals its text parsed as JSON and matches `get_task`'s schema

#### Scenario: Errors have no structured content
- **WHEN** an agent calls `get_task` with an unknown ID
- **THEN** the result is a tool error `not_found: …` with no `structuredContent`

#### Scenario: What a replace keeps

- **WHEN** an agent reads `suggest`'s description
- **THEN** it says a `replace` keeps the target's nested blocks under the first proposed block, so they aren't repeated in `markdown`

#### Scenario: Grouping through the tools

- **WHEN** an agent calls `suggest_root_cause` with two tickets and a title, then `get_task` on one of them
- **THEN** the result is `{ ok, id }`, and the ticket has `groupingSuggestion` with that ID

### Requirement: Tool annotations
Every tool SHALL declare MCP annotations with `openWorldHint: false`. The tools that only read — `list_projects`, `list_tasks`, `get_task`, `read_description`, `read_project_description`, `list_comments`, `list_history`, `list_references`, `list_steps`, `list_diagnostics`, `search_pages`, `read_page`, `list_suggestions`, `get_suggestion`, `get_markdown_guide`, `read_image` — SHALL declare `readOnlyHint: true`. Every other tool SHALL declare `readOnlyHint: false` with `destructiveHint` (`true` only for `update_step`, `update_diagnostic` and `withdraw_suggestion`, which overwrite or remove the agent's own content, `set_finding`, which replaces the ticket's last finding, and `set_page_tags`, which can remove tags) and `idempotentHint` (`true` for `set_finding`, `update_step`, `update_diagnostic`, `mark_diagnostic_incorrect`, `clear_diagnostic_mark`, `get_or_create_shift`, `withdraw_suggestion`, `set_page_tags`, `rename_task` and `move_task`). `suggest_transition` and `suggest_root_cause` SHALL declare `destructiveHint: false` and `idempotentHint: true` (suggesting again replaces the agent's own); `suggest_sub_project` SHALL declare `destructiveHint: false` and `idempotentHint: false` (a suggestion without tasks replaces nothing).

#### Scenario: Reads are marked read-only
- **WHEN** a client lists the tools
- **THEN** `read_page` has `readOnlyHint: true`, and `transition` has `readOnlyHint: false` and `destructiveHint: false`

#### Scenario: Overwrites are marked destructive
- **WHEN** a client lists the tools
- **THEN** `update_diagnostic` has `destructiveHint: true` and `idempotentHint: true`

## ADDED Requirements

### Requirement: Reading images

The `read_image` tool SHALL take `url`: an image link as a read tool returns it (absolute, or relative such as `/content/<id>`), or a bare content ID (`<sha256>.<png|jpg|gif|webp>`). It SHALL read only uploaded content: it takes the content ID from the link's last path segment after `content/`, and SHALL always fetch `${APP_URL}/content/<id>`, never the host in the given link. Its result SHALL be a text block `<id>, <type>, <bytes> bytes` followed by an MCP `image` block with the bytes in base64 and `mimeType` read from the bytes, not from the response header. It SHALL return a tool error, with no `structuredContent`, of `invalid` when the content ID is malformed, `external` when the link isn't uploaded content (another host's path, a `data:` URL), `not_found` when the app has no such item, `unreachable` when the app can't be reached, `not_an_image` when the bytes aren't a supported image, and `too_large` when the image is over 5 MB. Its description SHALL say that it returns the image's pixels, for agents that can see images, and to pass a link from `read_page`, `read_description` or `read_project_description`.

#### Scenario: Seeing an embedded image
- **WHEN** an agent calls `read_image` with a PNG's link from `read_page`
- **THEN** the result is a text block naming the ID, `image/png` and its size, and an `image` block with the PNG's bytes in base64 and `mimeType: "image/png"`

#### Scenario: The link's host is ignored
- **WHEN** an agent calls `read_image` with `http://other.example/content/<id>.png`
- **THEN** the server fetches `${APP_URL}/content/<id>.png`, never `other.example`

#### Scenario: External image refused
- **WHEN** an agent calls `read_image` with `https://example.com/diagram.png`
- **THEN** the tool returns an `external: …` error and fetches nothing

#### Scenario: Too large
- **WHEN** the stored image is over 5 MB
- **THEN** the tool returns a `too_large: …` error
