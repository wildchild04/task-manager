## 1. Storage and domain

- [x] 1.1 `db/migrations/018_templates.sql`; add it to `tests/migration-009.test.ts`
- [x] 1.2 `src/domain/templates/` types, repository interface, `TemplateService` (list, get, create, update, delete) and `templateProtection`
- [x] 1.3 Memory and SQLite template repositories; add to `Repositories`, `src/composition.ts` and `tests/unit-of-work.test.ts`
- [x] 1.4 `copyPageContent` in `src/domain/blocks/copy.ts`; `TaskService.copyBody` uses it (promotion and chore tests still pass)
- [x] 1.5 `TaskService.create` takes `templateId`: kind check, title prefix, body copy, one unit of work
- [x] 1.6 Applying a `page` template to a new workspace page and library document
- [x] 1.7 Unit tests: duplicate names per target, protection, prefix rules, wrong kind, no link back after edit or delete

## 2. Web

- [x] 2.1 Shell loader returns templates; `TemplateSelect` component
- [x] 2.2 Template select in every New task dialog, the New page dialog and the New document dialog; actions pass `template`
- [x] 2.3 `/templates` screen (Table grouped by target, create, delete with confirmation) and side navigation link
- [x] 2.4 `/templates/:id` screen (name, applies to, title prefix, body editor)
- [x] 2.5 e2e: create a template, file work from it, page from a page template, kind filtering, delete keeps tasks

## 3. Agents

- [x] 3.1 `listTemplates` and `GET /api/agent/templates`; `template` on `createTask` and `createPage`
- [x] 3.2 `list_templates` tool, `template` parameters and descriptions in `mcp/tools.ts`, `mcp/outputs.ts`, `mcp/README.md`
- [x] 3.3 Tests in `tests/app/agent-api.test.ts` and `tests/mcp.test.ts`
- [x] 3.4 MODIFIED deltas for the "Agent functions" table (agent-api) and the tool list (agent-mcp)

## 4. Verify and ship

- [x] 4.1 Typecheck, full vitest, build, full Playwright (Chromium and Firefox)
- [ ] 4.2 `just sandbox deploy` and try it on the sandbox
- [ ] 4.3 Archive the change, merge, tell the user to push and run `just install-mcp`
