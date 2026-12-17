## Why

A mention whose label contains square brackets doesn't resolve, and the write returns no warning. The Markdown → blocks converter ends a mention's label at the first `]`, so `@[[Project] Title](task:id)` splits and the whole token is kept as plain text. This bites the common case of linking a task whose title has a `[Project]`-style prefix (found while building the "[Project] Parent ASIN wizard" page: every bracketed row rendered broken, the one without inner brackets worked, and `create_page` returned `ok` with no `warnings`). Nothing in the Markdown guide said brackets were unsupported.

## What Changes

- The mention label SHALL parse one level of `[...]` brackets (e.g. a `[Project]` prefix) and `\[` / `\]` escapes for a stray or nested bracket; the escapes are resolved in the stored label. Writing a mention back escapes a label that would not round-trip (unbalanced bracket, backslash, or `](`), so balanced labels stay literal and anything else round-trips.
- A `@[…](task:id)` / `@[…](page:id)` that reads like a mention but whose label can't be parsed SHALL be kept as text and SHALL add a `warnings` entry naming its line, like other unsupported Markdown.
- `get_markdown_guide` documents the bracket rule on the mention entry and lists the unparseable-mention case among the warned constructs.

## Capabilities

### Modified Capabilities
- `agent-api`: the Markdown conversion rules for mention labels, and the `warnings` list for an unparseable mention.

## Non-goals

- More than one level of bracket nesting in a label (escape it instead).
- Changing how the block editor types or renders mentions, or how the picker inserts them.
- Backfilling pages or comments already written with broken bracketed mentions.

## Cloudscape gaps

None: no UI change. The fix is in the shared Markdown ↔ blocks converter (`src/domain/blocks/markdown.ts`), which Cloudscape already uses for pages, comments, descriptions and suggestions.

## Impact

- `src/domain/blocks/markdown.ts`: the mention inline pattern (balanced-bracket + escape label), label unescape on read and escape on write, the failed-mention `warnings` detector, and the `get_markdown_guide` mention and unsupported entries.
- Tests: `tests/markdown.test.ts` (bracketed prefix, escapes, round-trip, warning).
