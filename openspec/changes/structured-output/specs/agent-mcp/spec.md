## ADDED Requirements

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
