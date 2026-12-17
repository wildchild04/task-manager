## 1. Block field and storage

- [x] 1.1 `readAs` on `BlockOf`, `NewBlock` and `UpdateOperation` (`src/domain/blocks/types.ts`); validation in `schema.ts`/`validate.ts` (≤ 500, blank → null, not on `suggestion`)
- [x] 1.2 `db/migrations/019_block_read_as.sql`; add it to `tests/migration-009.test.ts`
- [x] 1.3 Row store, `rowToBlock`, apply-batch (insert/update), SQLite and memory block repositories
- [x] 1.4 `copyPageContent` carries it; `editBatchSchema` accepts it
- [x] 1.5 Tests: repository contract (set, clear, turn-into keeps, reload), validation, copy; fix exact-shape assertions broken by `readAs: null`

## 2. Markdown and agents

- [x] 2.1 Write `<!-- read-as: … -->` after a block's own lines; read it back onto the block at that depth; warnings for no block and for cut text; exempt from the HTML warning
- [x] 2.2 Markdown guide entry
- [x] 2.3 Tests in `tests/markdown.test.ts` and `tests/app/agent-api.test.ts` (create/read round trip, suggest approval, warnings, guide); `get_markdown_guide`'s output schema, description and README row gain `readAs`

## 3. Editor

- [x] 3.1 `EditorBlock.readAs`, `stateFromTree`, `asBlock` (clipboard), `duplicateBlocks`; undo inverse of `update` carries the old `readAs`
- [x] 3.2 `setReadAs` editor command; "Read as…" handle menu item and `ReadAsDialog`; drop `overflow: hidden` on `.editor-code`, which clipped the code block's handle so it couldn't be clicked
- [x] 3.3 Editor tests: op, undo/redo, duplicate, copy/paste round trip

## 4. Reader

- [x] 4.1 Port `src/editor/rsvp.ts` from the prototype: `visual` words, `stops`, tables as one visual word, range-aware navigation and minutes left; port and extend `tests/editor/rsvp.test.ts`
- [x] 4.2 Port `app/components/rsvp-reader.tsx` and the `.rsvp-*` CSS: visual word style, From/To Selects, range clamping, To review, key handling outside the Selects
- [x] 4.3 Reader button next to the save icon on every non-comment editor; closing puts the caret (or selection) at the stopped block; To review selects and scrolls to the block

## 5. Dev data

- [x] 5.1 "RSVP reading" sample page in `scripts/seed-data.ts` with its own idempotent part, reported by `scripts/seed.ts`; a seed test
- [x] 5.2 Run `npm run db:seed` on the local dev database (done; trying the reader there is the user's)

## 6. Verify and ship

- [x] 6.1 e2e `tests/e2e/rsvp-reader.spec.ts`: open, Play/Pause, keys, range, Read as… modal, To review jump (Chromium and Firefox)
- [x] 6.2 Typecheck, full vitest, build, full Playwright
- [ ] 6.3 `just sandbox deploy` and try it on the sandbox (offered to the user, not run)
- [x] 6.4 Archive the change, merge into main, tell the user to push
