## Why

The app has no record of where request time goes. A one-off profile of a production copy (task 3f6dd416, "Performance logging and metrics") found that almost all of it is SQL: home takes about 890 ms and 2,810 queries, the shell about 167 ms on every navigation. That took a throwaway script. The running app should say the same thing on every request: which route, how long, how much of it SQL, how many queries and which statements, so slow pages can be found and fixes measured from the real server. This is step 2 of that task's plan (task e070dfb5); the telemetry store, the `/perf` page and the browser beacon build on it later.

## What Changes

- **Request spans.** A React Router root middleware (with the `v8_middleware` future flag on) opens a span for every request the app handles, in an `AsyncLocalStorage`. It records a request ID, method, path, the matched route pattern (`/tasks/:taskId`, so every task groups as one route), status, total time, SQL time, query count, per-statement totals, named timings, and the agent name (`X-Agent-Name`) on agent API calls. The response carries `X-Request-Id`.
- **Query timing.** `createServices` wraps the database's `prepare`, so `run`, `get`, `all` and `iterate` of every statement are timed and added to the current span. Only the SQL text is recorded, never bound values.
- **Server-Timing.** Every response from the app carries `Server-Timing: total;dur=…, sql;dur=…;desc="N queries"`, plus one entry per named timing.
- **Named timings.** A `span(name, fn)` helper times a function inside the current request; it wraps `workspacePageTree`, `allPages`, the home page's `recent` and `pageBacklinks`.
- **Request logs.** One JSON line per request on stdout replaces the morgan line. A request slower than 200 ms (`SLOW_REQUEST_MS`) logs at level `warn` with its three most expensive statements.
- **Process health.** `server.mjs` logs a JSON line each minute with event-loop delay (p50, p99, max), memory (RSS, heap used) and CPU time since the last line.
- **morgan** is removed (`server.mjs` and `package.json`). The refused-origin warning in `server.mjs` becomes a JSON line too.

## Capabilities

### New Capabilities
- `performance-telemetry`: request spans, query timing, the Server-Timing header, named timings, request log lines and process health lines.

### Modified Capabilities
- None.

## Non-goals

- No OpenTelemetry, pino or other new dependency, and no export to an external backend.
- No storage: nothing is written to a database or file (the telemetry store and `/perf` page are task 2e593677).
- No browser telemetry (task 318e0bef).
- Static assets served by `express.static` are no longer logged: they never reach the app, and morgan was their only log.
- The time to stream a rendered page's body is not measured: a span ends when the app returns its Response.
- No fixes to the slow queries themselves (tasks dc11b5f6 and 9573c538).
- No CPU or heap profiling (task 6715dc76).

## Cloudscape gaps

- None: no UI changes.
