## 1. Storage and domain

- [x] 1.1 Migration `016_page_tags.sql`: `page_tags (page_id, tag, created_at)`, primary key `(page_id, tag)`, index on `tag`; add it to the migration list test
- [x] 1.2 `src/domain/tags/`: `normalizeTag`, `KIND_TAGS`, `STARTER_TAGS`, `TagRepository` port, `TagService` (`tagsOf`, `byPage`, `taskKindOf`, `change`, `suggestionsFor`, `tagNewPageWithin`, `pruneDeleted`)
- [x] 1.3 Memory and SQLite repositories; `Repositories.tags`; unit-of-work test
- [x] 1.4 Project tag on creation: project home page, task description page (every task insert), pages inserted through `BlockService.apply` inside a project; drop tags of deleted pages
- [x] 1.5 Unit tests: normalisation, invalid tags, one kind per page, suggestions, project tag on creation, deletion

## 2. Search

- [x] 2.1 `globalSearch` matches tags by prefix after title matches, with `matchedTag`; the top bar shows it
- [x] 2.2 Unit tests

## 3. Tag picker

- [x] 3.1 `POST /api/page-tags`
- [x] 3.2 `TagPicker` (Autosuggest token mode; a task's kind as a read-only TokenGroup token) under the title of a page, a task's Description tab and a project's Description tab; loaders return tags and suggestions
- [x] 3.3 The editor ignores `beforeinput` from fields inside it
- [x] 3.4 e2e: add and remove a tag on a page, tag a task, search by tag

## 4. Agents

- [x] 4.1 `searchPages` (tags, tag matches, `tag` filter), `readPage`, `readDescription`, `readProjectDescription` (`tags`), `createPage` (`tags`), new `setPageTags` and its route
- [x] 4.2 MCP `set_page_tags` tool, output schemas, descriptions, README
- [x] 4.3 Agent API and MCP tests

## 5. Verify

- [ ] 5.1 Typecheck, vitest, build, Playwright (Chromium + Firefox)
- [ ] 5.2 Sandbox deploy for the user to try
