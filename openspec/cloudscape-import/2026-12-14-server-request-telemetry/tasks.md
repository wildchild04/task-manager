## 1. Spans and query timing

- [x] 1.1 `src/infra/telemetry/request-span.ts`: the `globalThis` store, `RequestSpan`, `currentSpan`, `runInSpan`, `span`, `serverTiming`, `requestLogLine` (top three statements when slow)
- [x] 1.2 `src/infra/sqlite/instrument.ts`: `instrumentDatabase(db)` wrapping `prepare` and the statements' `run`/`get`/`all`/`iterate`; call it in `createServices`
- [x] 1.3 Tests: span accounting, header format, log line (slow and not), closed span ignores late work, no bound values, untouched outside a span (fake statements); a real better-sqlite3 test

## 2. Middleware and named timings

- [x] 2.1 `future.v8_middleware` in `react-router.config.ts`; `app/lib/telemetry.server.ts` root middleware (pattern, agent name, `X-Request-Id`, `Server-Timing`, immutable-header copy, 500 on throw, `SLOW_REQUEST_MS`); `export const middleware` in `app/root.tsx`
- [x] 2.2 `span()` around `workspacePageTree`, `allPages`, home `recent` and `pageBacklinks`
- [x] 2.3 Middleware tests with a fake `next` (header, redirect copy, log line, throw)

## 3. Server

- [x] 3.1 `server.mjs`: drop morgan, JSON refused-origin line, the 60 s process health line; remove `morgan` from `package.json` and the lock file

## 4. Verify

- [x] 4.1 Typecheck, vitest, build, Playwright (Chromium and Firefox)
- [x] 4.2 Overhead: home and shell views on a data copy, wrapper on and off; under 1%
- [x] 4.3 Built server check with a production data copy (`node server.mjs` on 127.0.0.1, `SLOW_REQUEST_MS=20`): `Server-Timing` and `X-Request-Id` on a page, a `.data` URL, a 404 and an agent call; JSON request, slow, refused-origin and process lines on stdout. The Podman image build passed its typecheck and test stage, but Podman's VM storage then failed with I/O errors, so the image itself was not re-checked after the last fixes
