# Working in this repo

A Notion-style task manager for one user: React Router 7 (framework mode), TypeScript, SQLite. `README.md` covers setup and deployment; `openspec/config.yaml` has the product scope and the full architecture rules.

## Commands

| | |
|---|---|
| `npm run dev` | The app, at http://localhost:5173 |
| `just seed` | Adds sample pages, templates and two projects; only what's missing |
| `npm run typecheck` | Route types, then `tsc` |
| `npm test` | Unit tests (Vitest); one file: `npx vitest run tests/markdown.test.ts` |
| `npm run test:e2e` | Browser tests, Chromium and Firefox, in parallel parts; one file: `npm run test:e2e -- --project=chromium images.spec.ts` |
| `npm run build` | Production build |

- Never run `npx playwright test` directly: `test:e2e` gives each run its own port and database.
- Browsers for the tests are installed once, with `npx playwright install chromium firefox`.
- `npm run db:reset` wipes the local database. Don't run it unless asked.

## Design system

UI comes from `@wildchild/design-system`. Never import `@mui/material` in product code. When a component is missing or broken, don't build it here: write it up as `openspec/config.yaml` describes.

> **Note: installing needs access to a private repository.** The design system is installed from GitHub over SSH, so `npm ci` and `npm install` fail with `Permission denied (publickey)` unless a key with access is loaded (`ssh-add`). `npm ci` deletes `node_modules` before it gets that far, so check access first with `git ls-remote ssh://git@github.com/wildchild04/Wildchild-Design-System.git`. If it fails, ask the user to load their key or run the install.
>
> Planned, not set up yet: a dedicated app token for this, so installs don't depend on a personal SSH key.

## Where things go

- `src/domain`: types, services and repository interfaces. Never imports from `app/` or `react-router`.
- `src/infra`: the SQLite and in-memory repositories. Every repository has both; `src/composition.ts` chooses.
- `src/editor`: the block editor's state and commands, without the DOM.
- `app/`: routes, components, and the editor's DOM side (`app/editor`). Only loaders and actions run domain services.
- `db/migrations`: numbered SQL files. Add the next number; don't edit an existing one.
- `mcp/`: the MCP server agents use.

## Changes

- Features and fixes to specified behaviour get a folder in `openspec/changes/<name>/`: a proposal (with "Non-goals" and "External dependencies"), spec deltas and tasks. Tick a task only once it's done and checked.
- `openspec/cloudscape-import/` holds changes from another version of this app, as reference. To port one, write a new change: use this design system's components and this repo's next migration number, and check first that the problem exists here.

## Editor pitfalls

- A page is drawn twice: read-only by the server (`app/blocks/block-view.tsx`), then by the editor (`app/editor/editor-blocks.tsx`). Change both, or the page jumps as it loads.
- Space around blocks is padding inside the block, not margin: in a margin, clicks miss the text and dragged blocks drop at the end of the page.
- `Editor.setSelection` doesn't redraw. Outside an edit, also call `writeSelection`.
- Browser tests run on macOS and Linux: use `ControlOrMeta`, not `Control`, for select all, and `caretToLineStart` instead of `Home`.
