## ADDED Requirements

### Requirement: Output schemas take added fields

Every object in every tool's output schema, as published to clients in `tools/list`, SHALL allow
fields it doesn't describe (no `additionalProperties: false`), at the top level and nested, so an
MCP server built before the app added a field to an answer still returns that answer, with the
field, to the agent.

#### Scenario: No closed objects

- **WHEN** a client lists the tools
- **THEN** no object anywhere in any tool's `outputSchema` has `additionalProperties: false`

#### Scenario: A newer app's answer

- **WHEN** the app answers every tool with an extra field in every object
- **THEN** every tool call succeeds, with the extra fields in the structured content

### Requirement: MCP server reports build skew

The MCP server SHALL read its build once at startup from the `VERSION` file next to its bundle
(unknown when it has none, e.g. run from source), report it as its MCP server version (`dev` when
unknown), and send it with every agent API call as `X-MCP-Version`. It SHALL take the app's build
from the `X-App-Version` header of the app's answers. When both builds are known and differ:

- an answer that doesn't match the tool's output schema SHALL come back as a tool error
  `schema_mismatch: …` naming the tool, without structured content;
- every tool error, `schema_mismatch` included, SHALL say that this MCP server is build X but the
  app is build Y, and to restart the agent session (or reconnect the MCP server) and try again;
- an answer that matches SHALL come back unchanged.

When the builds match or either is unknown, results SHALL be unchanged.

#### Scenario: Answer doesn't fit after a deploy

- **WHEN** the server is build `old1111`, the app answers as build `new2222`, and its `list_tasks` answer has no `tasks`
- **THEN** the result is a tool error starting `schema_mismatch:` that names `list_tasks` and says to restart the agent session, with no `structuredContent`

#### Scenario: Error after a deploy

- **WHEN** the builds differ and the app refuses a call
- **THEN** the tool error keeps the app's code and message and adds the restart note

#### Scenario: Compatible answer after a deploy

- **WHEN** the builds differ and the answer only adds fields
- **THEN** the result is the answer, unchanged, with no restart note

#### Scenario: Same or unknown builds

- **WHEN** the builds match, or the app or the server has no build
- **THEN** results and errors are unchanged
