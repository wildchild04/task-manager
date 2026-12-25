## Why

A mention's label ended at its first `]`, so `@[[Project] Title](task:id)` stayed plain text, with no warning to the agent that wrote it. Titles with brackets broke the same way when an agent read a page and wrote it back.

Ported from `openspec/cloudscape-import/2026-12-07-mention-bracket-labels`.

## What Changes

- A mention's label may hold one level of `[...]`, and `\[`, `\]` and `\\` escapes. Labels and titles are written literally when they read back as they are, and escaped otherwise.
- A mention whose label can't be parsed stays text and adds a `warnings` entry naming its line. This includes a lone `[` in a label, which used to be accepted and now needs escaping.
- The Markdown guide documents both.

## Capabilities

### Modified Capabilities
- `agent-api`: mention labels in "Markdown conversion"; the new warning in "Markdown guide and warnings".

## Non-goals

- More than one unescaped level of brackets.
- Repairing mentions already stored as text.
- Changing how the editor shows or inserts mentions.

## External dependencies

None.

## Impact

- `src/domain/blocks/markdown.ts`, `tests/markdown.test.ts`.
