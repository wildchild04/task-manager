## ADDED Requirements

### Requirement: Request spans
Every request the app handles (documents, `.data` loader and action requests, and resource routes including the agent API) SHALL run inside a request span opened by the root route middleware. The span SHALL record a generated request ID, the method, the URL path without its query string, the matched route pattern (for example `/tasks/:taskId`), the response status, the total time from the middleware's start until the app returns its Response, the SQL time, the query count, per-statement totals and named timings. On `/api/agent/*` requests it SHALL also record the `X-Agent-Name` header, cut to 64 characters. Every response SHALL carry the request ID in `X-Request-Id`. Work that runs after the span has ended (for example in an open event stream) SHALL NOT be added to it.

#### Scenario: Two tasks group as one route
- **WHEN** `/tasks/A` and `/tasks/B` are requested
- **THEN** both spans have route `/tasks/:taskId` and different request IDs

#### Scenario: Agent name on agent calls
- **WHEN** an agent calls `GET /api/agent/tasks/A` with `X-Agent-Name: kiro-7`
- **THEN** its span records agent `kiro-7`

#### Scenario: Event stream logged once
- **WHEN** `/api/events` opens and later sends events that read the database
- **THEN** one request line is logged when it opens, and its query count does not grow afterwards

### Requirement: Query timing
Every call to `run`, `get`, `all` or `iterate` on a statement prepared from the app database SHALL, while a request span is open, add its elapsed time to the span's SQL time, add one to its query count, and add to that statement's call count and summed time. This SHALL include statements prepared before the request. A statement SHALL be identified by its SQL text with whitespace collapsed, cut to 300 characters. Bound parameter values SHALL NOT be recorded anywhere. Outside a request span, statements SHALL run unchanged and nothing SHALL be recorded.

#### Scenario: Statements counted per request
- **WHEN** a request runs `SELECT * FROM blocks WHERE id = ?` three times and another statement once
- **THEN** its span has 4 queries, and the first statement has 3 calls

#### Scenario: No bound values
- **WHEN** a request runs a statement bound to the value "secret text"
- **THEN** neither the span, the Server-Timing header nor the log line contains "secret text"

#### Scenario: Outside a request
- **WHEN** a statement runs at startup, outside any request span
- **THEN** it returns its normal result and no span changes

### Requirement: Server-Timing header
Every response the app returns SHALL carry a `Server-Timing` header with `total;dur=T`, `sql;dur=S;desc="N queries"` and one `NAME;dur=D` entry per named timing that ran, with durations in milliseconds to one decimal. A response whose headers can't be changed SHALL be returned as a copy with the same status, body and headers plus `Server-Timing` and `X-Request-Id`.

#### Scenario: Header on a page and on a data request
- **WHEN** the home page is loaded, then its `.data` loader URL is requested
- **THEN** both responses carry `Server-Timing` with `total`, `sql` and a query count

#### Scenario: Redirect
- **WHEN** a loader returns a redirect
- **THEN** the redirect response carries `Server-Timing` and `X-Request-Id`

### Requirement: Named timings
A `span(name, fn)` helper SHALL time `fn` (synchronous or returning a promise) and add the call and its elapsed time under `name` in the current request span. Outside a request span it SHALL only call `fn`. `workspacePageTree`, `allPages`, the home page's recent items and `pageBacklinks` SHALL be timed under their own names.

#### Scenario: Timing on the shell
- **WHEN** any page under the shell is loaded
- **THEN** its Server-Timing header has a `workspacePageTree` entry

### Requirement: Request log lines
The app SHALL write one JSON line per request to stdout, with `time` (ISO), `level`, `msg: "request"`, the request ID, method, path, route, status, total time (`ms`), SQL time (`sqlMs`), query count, named timings when any ran, and the agent name when recorded. A request whose total time is above `SLOW_REQUEST_MS` milliseconds (default 200) SHALL be logged at level `warn` with `slow`: up to three statements with the largest summed time, each as its SQL text, call count and summed time. A request whose handler throws SHALL be logged with status 500 before the error propagates. The production server SHALL NOT also write morgan lines.

#### Scenario: Normal request
- **WHEN** a fast page loads
- **THEN** one `info` line with its route, status, `ms`, `sqlMs` and `queries` is written

#### Scenario: Slow request names its statements
- **WHEN** a request takes longer than `SLOW_REQUEST_MS`
- **THEN** its line has level `warn` and `slow` lists its three most expensive statements by summed time

### Requirement: Process health lines
The production server (`server.mjs`) SHALL write a JSON line with `msg: "process"` every 60 seconds, with event-loop delay p50, p99 and max in milliseconds over the last interval, resident and heap-used memory in MB, and user and system CPU milliseconds since the last line. A form post refused for its origin SHALL be logged as a JSON line at level `warn` with the method, path, origin, the origin the app saw and how to allow it.

#### Scenario: Health line
- **WHEN** the production server has run for a little over a minute
- **THEN** stdout has one `process` line with event-loop, memory and CPU figures
