## 1. Settings

- [x] 1.1 `app/lib/settings.ts`: setting definitions (`tableOfContents`, default `rail`), `parseSettings`, `readSetting`, `writeSetting` over localStorage key `ntm_settings`, `useSetting` hook (same-tab and cross-tab updates, server snapshot = defaults)
- [x] 1.2 `/settings` route: "Reading" section with the Table of contents choice, saved on change
- [x] 1.3 Top bar "Settings" item

## 2. Document outline

- [x] 2.1 Heading elements carry `toc-<blockId>` ids (read-only view and editor)
- [x] 2.2 `app/lib/outline.ts`: `currentHeading`, `headingPath` (pure)
- [x] 2.3 `app/components/document-outline.tsx`: `useOutline`, `useCurrentHeading`, `goToHeading`, the rail, minimap, inline contents, sticky breadcrumb, jump dialog and shortcut
- [x] 2.4 Pages: outline per setting, jump icon before Delete
- [x] 2.5 Task descriptions: outline on the Description tab, jump icon before Delete
- [x] 2.6 Narrow windows: the rail falls back to the minimap below 1200px
- [x] 2.7 Remove the prototype's header Contents dropdown

## 3. Dev data

- [x] 3.1 "Table of contents" seed page, created when missing; seed result and message

## 4. Tests

- [x] 4.1 Unit: settings parsing/fallbacks/writes; `currentHeading`, `headingPath`; seed
- [x] 4.2 e2e: settings page (default, choose, persists), each style on a page, task description outline hidden off the Description tab, going to a heading, jump dialog filtering, narrow-window fallback, header order with the jump button

## 5. Verify

- [x] 5.1 Typecheck, full vitest, build, full Playwright (Chromium + Firefox)
