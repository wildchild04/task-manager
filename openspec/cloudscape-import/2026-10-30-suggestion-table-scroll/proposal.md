## Why

Bug: a table inside a suggestion spills out of the suggestion's yellow region and past the page's column. Tables are meant to scroll sideways inside the page (page-viewer), but the CSS for their scrolling wrapper (`.block-table-scroll`) was dropped in v0.6.0 while the markup kept the class, so a table with long words (identifiers in inline code) grows as wide as its content everywhere. It shows most in a suggestion, whose bordered region makes the overflow obvious.

## What Changes

- Restore the wrapper's rule: at most the width of its place, scrolling sideways when the table is wider.
- The suggestion region's spec says its proposed and removed content stays inside it, wide tables scrolling there.

## Capabilities

### Modified Capabilities
- `agent-suggestions`: content inside a suggestion region stays inside it.

## Non-goals

- Wrapping long identifiers inside table cells.
- Changing how tables look.

## Cloudscape gaps

None: tables are the app's own block rendering (Cloudscape has no block editor).

## Impact

- `app/app.css` (`.block-table-scroll`), which also fixes wide tables outside suggestions. An e2e test with a wide table suggested by an agent.
