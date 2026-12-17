## Why

Long task descriptions and library pages take time to read with the eyes moving across lines. A Rapid Serial Visual Presentation (RSVP) reader shows a page one word at a time in the same spot, so it reads faster with less eye movement. Pages also hold images, code, tables and references that can't be read word by word, so each such block needs a short description the reader can show in its place, and a list at the end of what to go back and look at. The research, the timing rules and a prototype come from the exploration "Rapid Serial Visual Presentation (RSVP) mode" (task 49ee8ad6).

## What Changes

- **Read as text on blocks.** Every block gets an optional `readAs` field (plain text, at most 500 characters, `null` when unset), next to `props` and `content`. Migration `019_block_read_as.sql` adds a `read_as TEXT` column to `blocks`. `insert` and `update` take `readAs` (`null` clears it). It moves, copies, duplicates, pastes and deletes with its block, and the page copy used by templates, promotions and chores carries it.
- **Editing it.** The block menu (drag handle) gets "Read as…" when exactly one image, code, table or reference block is selected. It opens a Modal like the Alt text dialog. Saving is one `update` op, so it can be undone. Read as and image `alt` stay separate: neither fills in, copies or falls back to the other.
- **The reader.** An icon button "Read one word at a time" next to the editor's save icon opens a Modal, paused, at the caret's block (or the title). It shows one word at a time with its recognition point in red between two ticks, the current heading above it, and the whole sentence below it while paused. Controls: Play/Pause, previous and next sentence, a 100–900 wpm Slider (default 300, kept in localStorage), a ProgressBar with word N of M and the minutes left, and keys (Space, Left/Right, Up/Down, Esc). Words are timed by length and punctuation, and block ends, headings, the title and dividers pause longer.
- **Reading range.** "From" and "To" Selects in the reader list the page's blocks in reading order, so the user reads only part of a page. By default the range runs from the caret's block (or the title) to the end.
- **Visual blocks.** Images, code, tables and references show their Read as text in a visual style, or the bare type label (`[Image]`, `[Code: ts]`, `[Table]`, `[Reference]`) when there is none, and hold longer.
- **To review.** At the end of the range, and on Done, the reader lists the visual blocks passed in this session. Selecting one closes the reader and scrolls to the block. Closing moves the caret to the block where reading stopped.
- **Agents and Markdown.** A block's Read as text reads and writes as a `<!-- read-as: … -->` line right after the block's own lines. `read_page`, `read_description`, `suggest`, page creation and description edits round-trip it, and the Markdown guide lists it.
- **Dev data.** `npm run db:seed` adds an "RSVP reading" sample page to exercise the reader.

## Capabilities

### New Capabilities
- `rsvp-reader`: the reader, its timing, controls, reading range, visual blocks and To review.

### Modified Capabilities
- `block-tree`: the `readAs` field and the operations that set it.
- `block-editor`: the "Read as…" block menu item and dialog, and Read as text carried by copy, paste, duplicate and undo.
- `agent-api`: Read as text in Markdown and in the Markdown guide.
- `dev-data`: the RSVP reading sample page.

## Non-goals

- Grouping two or three short words into one step.
- Reading comments, the task header (state, fields) or pending suggestions.
- A reader button on comment editors or comment drafts.
- Read as text on block types other than image, code, table and reference in the editor UI (the model allows it on every block; agents can set it on any block through Markdown, and the reader ignores it on text blocks).
- Choosing the range from the editor's own block selection (option A in the task discussion); maybe later.
- Text-to-speech or reading aloud.
- A separate demo route: the prototype's `/rsvp-demo` is dropped in favour of the seeded page.

## Cloudscape gaps

- The large single-word display, its red recognition letter and the two centre ticks: custom CSS on the `--app-*` tokens (`.rsvp-*` classes in `app/app.css`).
- Focusing Play when the reader opens: Button has no `autoFocus`, so it's focused through its ref after the Modal opens.
- The visual-block word (italic text with a small type badge) is custom markup styled with tokens; Badge is used for the type label.

## Impact

- `db/migrations/019_block_read_as.sql`; `tests/migration-009.test.ts`.
- `src/domain/blocks/types.ts`, `schema.ts`, `validate.ts`, `copy.ts`, `markdown.ts`, `page-edit.ts`; `src/infra/shared/rows.ts`, `apply-batch.ts`, `row-store.ts`; `src/infra/sqlite/sqlite-block.repository.ts`; the memory repository.
- `src/editor/editor-state.ts`, `commands.ts`, `clipboard.ts`, `save-queue.ts`; new `src/editor/rsvp.ts`.
- `app/editor/page-editor.tsx`, `app/editor/clipboard.ts`; new `app/components/rsvp-reader.tsx`; `app/app.css`; `app/lib/page-edit.server.ts` (the edit batch schema).
- `app/lib/agent/functions.server.ts` (Markdown writer and reader), the Markdown guide; `mcp/README.md` only if wording changes (no tool shape changes).
- `scripts/seed-data.ts`, `scripts/seed.ts`.
- Tests: `tests/editor/rsvp.test.ts`, block repository and migration tests, editor tests, `tests/markdown.test.ts`, `tests/app/agent-api.test.ts`, `tests/mcp.test.ts`, a new `tests/e2e/rsvp-reader.spec.ts`.
