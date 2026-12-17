## Why

The rest of the MCP functions audit: agents can't find their own suggestions without keeping the IDs, `search_pages` and `list_references` say there is more but give no way to get it, comments and diagnostic entries carry no times, and a step's resolution or description can't be cleared through the tool.

## What Changes

- **Own suggestions**: `GET suggestions` and the `list_suggestions` tool (read-only; 30 tools) list the calling agent's page and transition suggestions, newest first, with status, place, note and times, filtered by `status` and paged.
- **Paging**: `search_pages` and `list_references` take `cursor` and return it with `more`.
- **Times**: comments and diagnostic entries come with `at` and, once edited, `editedAt`.
- **Clearing steps**: `update_step` takes `null` for `resolution` and `description` (the API already did).

## Capabilities

### Modified Capabilities
- `agent-api`: the functions above.
- `agent-mcp`: `list_suggestions`, cursors, nullable step fields.

## Non-goals

- Structured tool output (`outputSchema`): its own task.
- Listing other agents' suggestions.

## Cloudscape gaps

None: no screens change.

## Impact

- `SuggestionRepository.listByAuthor` and `StateSuggestionRepository.listByAuthor` (SQLite and memory) and their services; `app/lib/agent/functions.server.ts`, `request.server.ts`; `mcp/tools.ts`, `mcp/README.md`. Tests: `tests/app/agent-audit-gaps.test.ts`, updated API and MCP tests.
