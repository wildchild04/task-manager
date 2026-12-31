## Why

`search_pages` and `list_references` say there is more but give no way to get it, and comments and findings come without their times, so an agent can't tell an old remark from a new one. And "Edit label" on a mention opens the browser's own prompt, unlike every other form in the app.

The agent half is what applies here of `openspec/cloudscape-import/2026-10-28-agent-api-gaps`.

## What Changes

- `GET pages` and `GET task/:id/references`, and their tools, take and return a `cursor`.
- Comments and findings come with `at`, and `editedAt` once edited.
- "Edit label" opens the app's dialog, the one alt text uses.

## Capabilities

### Modified Capabilities
- `agent-api`: "Agent functions".
- `block-editor`: "Mention labels".

## Non-goals

- Clearing a step's fields, the import's other gap: there are no steps here.

## External dependencies

None: the design system's `Dialog` and `TextField`.

## Impact

- `app/lib/agent/functions.server.ts`, `mcp/{tools,outputs}.ts`, `mcp/README.md`, `app/editor/page-editor.tsx`.
- Tests: `tests/app/agent-api.test.ts`, `tests/mcp.test.ts`, `tests/e2e/page-layout.spec.ts`.
