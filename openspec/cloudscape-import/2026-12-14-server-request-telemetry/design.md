## Context

`server.mjs` is Express 5: compression, `express.static` for `build/client`, a morgan line per request, a refused-origin warning, then `createRequestHandler` from `@react-router/express` with the built `build/server/index.js`. Every SQL statement comes from the single better-sqlite3 `Database` that `createServices` (`src/composition.ts`) opens; the repositories prepare their statements once, in their constructors, and call `run`/`get`/`all` (and `pluck`, which returns the same statement) per request. better-sqlite3 is synchronous, so SQL time is wall-clock time on the request's own stack. `app/lib/services.server.ts` keeps the services on `globalThis` in development so hot reloads reuse one connection. React Router is 7.18.4; no route uses the loader `context`, and no `getLoadContext` is set.

## Goals / Non-Goals

**Goals:** for every request the app handles, a span with route, status, total time, SQL time, query count and per-statement totals; a Server-Timing header; one JSON log line, with the top statements when slow; process health once a minute; overhead under 1% of a page load; no new dependency.

**Non-Goals:** see the proposal.

## Decisions

### The span opens in a root route middleware, not in `server.mjs`

The task first placed the span in an Express middleware in `server.mjs`. A React Router root `middleware` does the same job better here:

- It runs for every document, `.data` and resource-route request (API routes included), wraps all loaders and actions of the request, and gets back the final `Response` to add headers to and log.
- Its args carry `pattern`, the matched route pattern (`/tasks/:taskId`), which is the grouping key. No route matching of our own.
- It is TypeScript in the app bundle, next to the code it measures, so one module owns the `AsyncLocalStorage`, and it is unit-testable by calling it with a fake `next`.
- It also runs under `npm run dev`, which never loads `server.mjs`.

`server.mjs` keeps only what is about the process: the health line and the refused-origin warning. Enabling `future.v8_middleware` changes the loader `context` to a `RouterContextProvider`; nothing reads it. `middleware` is a server-only route export (React Router strips it from the client build), so `app/root.tsx` may import it from a `.server` module.

The span's `total` is the time from the middleware's start to `next()` returning: loaders, actions and React's render up to the first byte of a streamed body. The router's own matching and its origin check before the middleware are not included, nor is streaming the rest of the body.

### One `AsyncLocalStorage`, kept on `globalThis`

`src/infra/telemetry/request-span.ts` holds the store under `Symbol.for("ntm.telemetry.requestSpans")` on `globalThis`, created on first use. In development the database (kept on `globalThis` across hot reloads) and a reloaded middleware module then still share one store.

```ts
type RequestSpan = {
  id: string; // crypto.randomUUID()
  method: string;
  path: string; // URL pathname, no query string (search text stays out of the logs)
  route: string; // the matched pattern, e.g. "/tasks/:taskId"
  agent?: string; // X-Agent-Name on /api/agent/*, cut to 64 characters
  start: number; // performance.now()
  sqlMs: number;
  queries: number;
  statements: Map<string, { calls: number; ms: number }>; // keyed by the SQL text
  timings: Map<string, { calls: number; ms: number }>; // named timings
  closed: boolean;
};
export function currentSpan(): RequestSpan | undefined;
export function runInSpan<T>(span: RequestSpan, fn: () => T): T;
export function span<T>(name: string, fn: () => T): T; // sync or a promise; outside a request it just calls fn
export function serverTiming(span: RequestSpan, totalMs: number): string;
export function requestLogLine(span: RequestSpan, status: number, totalMs: number, slowMs: number): Record<string, unknown>;
```

When the middleware's `next()` returns, the span is closed. Work that runs later in the same async context, such as the live-updates event stream (`/api/events`) after it has opened, is not added to the closed span. An event stream is therefore logged once, when it opens.

### Query timing wraps `prepare` once, at `createServices`

`instrumentDatabase(db)` (`src/infra/sqlite/instrument.ts`) replaces the instance's `prepare` with one that calls the original and replaces the returned statement's `run`, `get`, `all` and `iterate` with timed versions. The timed version reads `currentSpan()`. With no open span it calls straight through. With one, it brackets the call with `performance.now()` and adds the elapsed time to `sqlMs`, `queries` and the statement's entry. `iterate` is timed from the call until the iterator finishes or is returned. Because the time is attributed at call time, statements prepared in the repository constructors, before any request, are counted. `db.exec`, `db.pragma` and the `BEGIN`/`COMMIT` that `db.transaction` issues internally don't go through `prepare`. They are migrations, startup pragmas and transaction edges, and stay untimed.

The statement key is its SQL text with whitespace collapsed, cut to 300 characters. Bound values are never read.

### Server-Timing and `X-Request-Id`

The middleware sets on the returned Response:

```
Server-Timing: total;dur=12.4, sql;dur=10.1;desc="42 queries", workspacePageTree;dur=8.2, recent;dur=1.3
X-Request-Id: 1b4e…
```

Durations are milliseconds with one decimal. Named timings are listed in the order they first ran, with their summed time. Names are code constants (`[A-Za-z0-9_-]`). If the Response's headers are immutable (a `Response.redirect` or a fetched Response), the middleware returns a copy with the same body, status and headers plus these two.

### One JSON line per request

```json
{"time":"2026-12-12T09:30:00.000Z","level":"info","msg":"request","id":"1b4e…","method":"GET","path":"/task-manager/tasks/e070….data","route":"/tasks/:taskId","status":200,"ms":104.9,"sqlMs":101.8,"queries":236,"timings":{"pageBacklinks":{"calls":1,"ms":17.2}}}
```

`agent` is added on agent API calls. A request with `ms` above `SLOW_REQUEST_MS` (default 200) logs at level `warn` and adds `slow`: the three statements with the largest summed time, as `{ sql, calls, ms }`. If `next()` throws, the line has status 500 and the error goes on rethrown. Lines go to `console.log` (stdout, read with `docker logs`).

### Process health in `server.mjs`

`server.mjs` starts `perf_hooks.monitorEventLoopDelay({ resolution: 10 })` and an unref'd 60 s interval. The histogram's samples include its own 10 ms timer interval, so that interval is subtracted (an idle loop reads about 0 ms). Each tick writes `{"time","level":"info","msg":"process","eventLoopMs":{"p50","p99","max"},"rssMb","heapUsedMb","cpuMs":{"user","system"}}`, with CPU time since the last tick, and resets the histogram. It runs only in the built server, not under `npm run dev`. The refused-origin warning becomes `{"level":"warn","msg":"refused origin","method","path","origin","seen","hint"}`. The "Listening on …" startup line stays plain text.

### Alternatives considered

- **Express middleware in `server.mjs` with an `AsyncLocalStorage`** (the task's first plan): it needs the store shared across the plain-JS server and the bundle, its own route matching to group `/tasks/<id>`, and it doesn't run in development.
- **OpenTelemetry or pino:** heavier than needed at this scale, and new dependencies (the user prefers none).
- **`performance.mark`/`measure` for named timings:** they put global entries on the process's performance timeline that must be cleared. A span map is simpler and per request.

## Risks / Trade-offs

- **Overhead:** two `performance.now()` calls and one `getStore()` per statement, about 0.1–0.3 µs. Home runs 2,810 statements today, under 1 ms against about 890 ms. This is checked with wrapper-on and wrapper-off timings of the home and shell views on a data copy.
- **Lost log line for a crash inside the router before the middleware** (route matching, the origin check): those still go through React Router's own error logging. The refused-origin case is covered by `server.mjs`.
- **`v8_middleware`:** a future flag. With nothing reading `context`, enabling it doesn't change loaders. The full test and e2e suites confirm it.
