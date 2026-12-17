## Context

Blocks live in the `blocks` table (`id`, `type`, `props` JSON, `content` JSON, parent and sibling links, owner). The domain type is `BlockOf<T>` in `src/domain/blocks/types.ts`; edits are `insert`/`update`/`move`/`delete` operations applied in batches (`src/infra/shared/apply-batch.ts`), validated by `validate.ts`/`schema.ts`, and the web editor sends them through `editBatchSchema` (`src/domain/blocks/page-edit.ts`). The editor holds `EditorBlock`s (`src/editor/editor-state.ts`, built by `stateFromTree`) and records an inverse batch for every undo step (`src/editor/history.ts`). The editor's clipboard is Markdown (`APP_FORMAT = "application/x-taskhub-markdown"`, `app/editor/clipboard.ts`), converted by the same `src/domain/blocks/markdown.ts` agents use. `copyPageContent` (`src/domain/blocks/copy.ts`) copies a page's blocks for templates, promotions and chore occurrences.

A throwaway prototype (`~/dev/typescript/ntm-rsvp-prototype`, commit dcde782) has `src/editor/rsvp.ts` (word list, recognition point, timing, sentence navigation, tests), `app/components/rsvp-reader.tsx` and the reader CSS. Its timing and recognition-point rules were accepted.

## Goals / Non-Goals

**Goals:** a reader on every editable page that reads the live editor state, a range picker, Read as text stored on blocks and editable from the block menu, Markdown round trip for agents, a seeded test page.

**Non-Goals:** see the proposal.

## Decisions

### `readAs` is a block field, not a prop

```ts
type BlockOf<T> = { …; props: PropsByType[T]; content: RichText; readAs: string | null; … };
type NewBlock = { …; readAs?: string | null };        // omitted = null
type UpdateOperation = { …; readAs?: string | null };  // omitted = unchanged, null = cleared
```

```sql
-- 019_block_read_as.sql
-- A block's Read as text: what the RSVP reader shows in place of a visual block (image, code, table, reference).
-- Plain text, at most 500 characters; NULL when unset. Separate from an image's alt text.
ALTER TABLE blocks ADD COLUMN read_as TEXT;
```

Validation (`schema.ts`): a string of at most 500 characters, or `null`. An empty or all-whitespace string is stored as `null`, so "unset" has one form. Line breaks are kept in storage (the Textarea allows them) but the reader and Markdown show them as spaces. Allowed on every type except `suggestion` (a suggestion is a wrapper, never read) — `comment` roots and `page` roots allow it but nothing uses it. A turn-into (`update` with `type`) keeps `readAs`: it's the block's, not the type's.

*Alternative:* a per-type prop (`props.readAs` on image/code/table/reference). Rejected by the user: it would need four prop schemas, and a later type would need a schema change; as a field it moves, copies and deletes with the block for free.

Every place that builds a block from a row or a node carries it: `rowToBlock`, the row store and apply-batch (insert and update), the SQLite repository's insert/update/select, the memory repository, `stateFromTree`/`EditorBlock`, `asBlock` in `src/editor/clipboard.ts`, `copyPageContent`, and `duplicateBlocks` (`src/editor/selection.ts`). Undo needs nothing new beyond the inverse of an `update` carrying the old `readAs` (the inverse builder copies the changed fields).

### Markdown: a `<!-- read-as: … -->` line after the block

Written right after the block's own lines (after a code block's closing fence, after a table's last row, before its children), at the block's indentation:

```markdown
![Architecture](https://…/arch.png)
<!-- read-as: Request flow: browser to API to the queue, two workers drain it -->

```ts
export const x = 1;
```
<!-- read-as: Exports a constant -->
```

- Writing: emitted for any block with a non-null `readAs`, its line breaks collapsed to spaces and `--` written as `-\-` so the comment can't end early. Not emitted inside table cells (they're the table's own lines; the table's Read as comes after the whole table).
- Reading: a line that is only `<!-- read-as: TEXT -->` (any indentation) attaches `TEXT` (unescaped, trimmed, cut to 500 with a warning) to the last block placed at that line's depth. It ends a paragraph's continuation. If no block is at that depth (first line, or deeper than any block), the line is dropped with a warning (`"Line N: read-as must follow a block at the same indentation; dropped"`). These lines raise no warning (the HTML warning only looks at tags, not comments).
- Since the editor's clipboard is this Markdown, copy and paste inside the app carry Read as text with no extra code. Pasting from outside the app never carries it.
- A reference block reads as a quote or a page link and its Read as line follows it; written back (e.g. via `suggest` replace), the reference becomes the quote it reads as, as it does today, and the Read as text moves to that quote. That's existing reference behaviour, not new.

*Alternatives:* an attribute in the block's own syntax (`![alt](src "read-as")`, a fence info string) — only works for images and code, not tables or references; a `^readAs` suffix like anchors — collides with anchor parsing. A comment line is invisible in other Markdown renderers and works for every block.

### The editor: "Read as…" in the block menu

In `page-editor.tsx`'s handle menu, next to "Alt text…": shown when `selectedRoots()` is exactly one block of type `image`, `code`, `table` or `reference`. It opens a `ReadAsDialog`, a copy of the Alt text dialog: header "Read as", a `FormField` with the description "Shown by the RSVP reader in place of this block, and listed in To review.", a `Textarea` (focused on open via ref, `rows={3}`, max 500 with a constraint text), Cancel and Save. Save runs one editor command `setReadAs(id, text | null)` producing one `update { id, readAs }` op (empty → `null`), so it's one undo step and goes through the normal save queue. The editor's edit batch schema (`editBatchSchema`) accepts `readAs` on insert and update.

### The reader

`src/editor/rsvp.ts` (from the prototype) builds the word list from the live `EditorState`, so unsaved edits are read:

```ts
type RsvpWord = {
  text: string; blockId: string; orp: number; weight: number; sentenceStart: boolean;
  section?: string;
  visual?: { kind: "image" | "code" | "table" | "reference"; label: string; readAs: string | null };
};
type RsvpStop = { blockId: string; first: number; last: number; label: string; kind: string };  // one per block with words
rsvpWords(state, mentionTitle): { words: RsvpWord[]; stops: RsvpStop[] }
```

- Order: the title, then blocks depth first, closed toggles included; comments and suggestions skipped; mentions read as the page's title (label first); sub-pages read "Page:" and the title; dividers add a ×3 pause to the word before.
- Timing (unchanged from the prototype): 60000/wpm × weight; ×2 before `. ! ? …`, ×1.5 before `, ; : — –`; ×1.2 over 8 letters, ×1.5 over 12; block end ≥ ×2, heading end ≥ ×2.5, title end ≥ ×3; visual words ×3.
- Visual blocks: image, code, table and reference each become one visual word. Its `label` is the type label (`Image`, `Code: ts` / `Code`, `Table`, `Reference`); it shows `readAs` in italic with a small Badge of the label, or `[label]` alone when `readAs` is null. `alt` is never read.
- **Tables:** a table is visual content like an image: one visual word (its Read as text, or `[Table]`), and its cells are **not** read (user decision). This supersedes the task description's first draft, which listed table cells among the text read word by word.
- The prototype's `marker` field and its `image: alt` text are replaced by `visual`.

`app/components/rsvp-reader.tsx` (from the prototype) adds:

- **Range:** two `Select`s, "From" and "To", side by side above the word (`ColumnLayout columns={2}`), `filteringType="auto"`. Options are the `stops` in order: label = the block's first words (up to 8, with "…") or, for a visual block, its Read as text or `[label]`; description = the type ("Heading 2", "Paragraph", "Image", …); the title stop is labelled with the page title and described "Title". To's options are the stops at or after From. Defaults: From = the caret block's stop (or the nearest stop before it, or the title), To = the last stop. Changing From pauses and moves to its first word; if To is now before From, To becomes the last stop. Changing To pauses and, when the current word is past it, moves to To's first word.
- Everything clamps to the range `[stops[from].first, stops[to].last]`: play stops at its end, previous/next sentence don't leave it, "Read again" restarts at From, the ProgressBar is "Word N of M" within the range and the minutes left count to the range's end.
- **To review:** the reader keeps the set of visual words it has shown in this session (any range). At the end of the range, and when Done is pressed, the reader's body is replaced by a "To review" list (a Cloudscape `List`/link buttons, one per visual block, in reading order: Badge with the type and its Read as text or "No description") with Close and "Read again". Selecting an entry closes the reader and scrolls to that block and selects it. With none passed, Done closes at once.
- **Keys:** Space, Left/Right, Up/Down as in the prototype, Esc closes (Modal). Keys from inside the From/To Selects and the To review list are left to them.
- **Opening and closing:** an icon button (`ariaLabel` "Read one word at a time") next to the save icon on every editor except comment editors and drafts. It snapshots the editor state into the word list when opened. Closing (Esc, ×, Done without To review) moves the caret to the start of the block where reading stopped; a visual block where reading stopped is selected instead.
- **Accessibility:** the stage is `aria-hidden`; the paused sentence is an `aria-live="polite"` region; it opens paused and Play is focused through its ref.

### Seeded test page

`scripts/seed-data.ts` gets a part `rsvp` with its own fixed ID (`id("rsvp")`), created when it doesn't exist (so an existing dev database gains it), reported by `scripts/seed.ts`. Content: a title, an intro paragraph, H2 sections ("Timing", "Lists and toggles", "Visual blocks", "Skipped"), sentences ending in each punctuation case, a dash, words of 9 and 13+ letters, a bulleted and numbered list, a todo, a quote, a callout, a closed toggle with children, a divider, a mention of the Welcome page, a sub-page, an image (an external URL already used by the showcase, or an uploaded seed image if the showcase has one) with Read as text, a code block (`ts`) with Read as text and one without, a table with and one without Read as text, a reference to a block with Read as text and a pending suggestion (via the services). Task comments live outside pages, so the page has none. The e2e test builds its own page through the agent API instead of relying on the seed.

## Risks / Trade-offs

- **Exact `toEqual` assertions on blocks** across repository, agent-api, mcp and shell tests will break when `readAs: null` is added to `Block` → run the full vitest and update them; the field is always present (never omitted) so shapes stay uniform.
- **Markdown comment lines in other agents' output**: agents that never write Read as text see no change; an agent that copies a page's Markdown into another page carries Read as text along, which is the intent.
- **Long pages in the Selects**: a page with hundreds of blocks gives long option lists → filtering is on; the list is built once when the reader opens.
- **Live state snapshot**: edits made while the reader is open aren't seen until it's reopened. Acceptable: the Modal covers the editor.

## Migration Plan

`019_block_read_as.sql` is additive (nullable column, no backfill). Rollback: the column is ignored by older code. After merging, the user pushes (deploys to the desktop) and runs `just install-mcp` only if `mcp/` changed (no tool shape changes are planned).

