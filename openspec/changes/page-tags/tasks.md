## 1. Storage and rules

- [x] 1.1 Migration 011, tag rules, repository port with SQLite and in-memory versions, unit of work
- [x] 1.2 Tag service: changes, kinds, suggestions, project tag on creation, tags dropped with their page; contract tests on both

## 2. Search

- [x] 2.1 Global search matches tags after titles and shows the matched tag; tests

## 3. Picker

- [x] 3.1 `POST /api/page-tags` and the picker on pages, tasks' descriptions and projects' home pages
- [x] 3.2 The page doesn't move when the editor takes over
- [x] 3.3 Browser tests in Chromium and Firefox

## 4. Agents

- [x] 4.1 `tags` on reads, search and creation; `POST page-tags`; tests
- [x] 4.2 MCP: `set_page_tags`, output schemas, descriptions, README; tests

## 5. Checks

- [x] 5.1 Typecheck, unit tests, build and the full browser suite pass
