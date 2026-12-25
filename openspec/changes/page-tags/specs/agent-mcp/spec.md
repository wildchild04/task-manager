## ADDED Requirements

### Requirement: Tags through the tools
The MCP server SHALL offer `set_page_tags` (`POST page-tags`), whose description lists the kind tags and says a page has at most one of them, and SHALL declare it `readOnlyHint: false`, `destructiveHint: true` and `idempotentHint: true`. `search_pages` SHALL take an optional `query` and `tag`, and `create_page` optional `tags`; `search_pages`, `read_page` and `read_description` SHALL return `tags`. An answer without `tags`, from an app older than the server, SHALL still be accepted from the tools that read.

#### Scenario: Tagging through the tools
- **WHEN** an agent calls `set_page_tags` with a page's ID and `add: ["runbook"]`
- **THEN** the result is `{ ok, tags }` with `runbook` among the tags
