## Why

An agent session keeps its notion-tasks MCP process for its whole life (days, often), so the
MCP it talks to is usually an older build than the app. When the app added `tags` to page answers
(`451cddf`), every MCP process started before it failed `read_page` and `search_pages` with
"Structured content does not match the tool's output schema: data must NOT have additional
properties". Two things went wrong:

1. The output schemas published to clients (`tools/list`) forbid unknown fields
   (`additionalProperties: false`), although `mcp/outputs.ts` claimed objects weren't strict. Zod
   strips unknown keys when parsing, but the client validates against the published JSON Schema
   (with ajv), so every field the app adds breaks every running MCP process.
2. Nothing told the agent why: the error is cryptic, and the fix (restart the session to get a new
   MCP process) is not discoverable.

## What Changes

- Every object in every tool's output schema is loose (`z.looseObject`), including the top-level
  object (`outputOf` returns a loose object instead of the raw shape `registerTool` would make
  strict), so the published schema no longer forbids other fields. A field the app adds later
  passes through to the agent.
- The app sends its build (the deploy's short SHA, `APP_VERSION`) as `X-App-Version` on every
  agent API answer. The deploy hook and the sandbox pass it to the image as a build argument.
- The MCP server reads its build once at startup from the `VERSION` file the install writes next
  to the bundle, reports it as its server version, and sends it as `X-MCP-Version`.
- When the two builds differ, the MCP server checks each answer against its own output schema.
  An answer it can't take becomes a `schema_mismatch` tool error saying to restart the agent
  session; other tool errors get the same note appended. Answers that fit pass through unchanged:
  builds differ after every deploy, mostly harmlessly.

## Cloudscape gaps

None: no UI changes.

## Non-goals

- Refusing calls when the builds differ.
- Fixing MCP processes already running an older build: they keep their strict schemas until
  their session restarts.
- Restarting or reconnecting MCP processes automatically.
- Using `X-MCP-Version` in the app beyond receiving it.
- Compatibility rules between builds (semver, minimum versions).
