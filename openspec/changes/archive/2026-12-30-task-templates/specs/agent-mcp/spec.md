## ADDED Requirements

### Requirement: Templates through the tools
The MCP server SHALL offer `list_templates` (`GET templates`, with an optional `appliesTo`), declared `readOnlyHint: true`, whose description says every project shares the templates and each applies to one task kind or to pages. `create_task` and `create_page` SHALL take an optional `template`, and their descriptions SHALL say that the template's blocks come before the given content and that its title prefix is added unless the title already starts with it.

#### Scenario: Create from a listed template
- **WHEN** an agent calls `list_templates` with `appliesTo: "work"`, then `create_task` with a returned ID as `template`
- **THEN** the task has the template's body and title prefix
