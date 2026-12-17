## 1. Loose output schemas

- [x] 1.1 Test: no object in any tool's published `outputSchema` has `additionalProperties: false`
- [x] 1.2 Test: the every-tool scenario passes with an unknown field added to every object in every answer
- [x] 1.3 `mcp/outputs.ts`: every object `z.looseObject`; `outputOf` returns a loose object; comment says why

## 2. Build versions

- [x] 2.1 App: `withAppVersion` sets `X-App-Version` from `APP_VERSION` on agent API answers
- [x] 2.2 Dockerfile runtime `ARG APP_VERSION`; post-receive passes the deployed short SHA, the sandbox its commit (`+dirty` with changes)
- [x] 2.3 MCP: `mcp/http.ts` sends `X-MCP-Version` and returns the app's; `server.ts` reads `VERSION` at startup and reports it as the server version
- [x] 2.4 MCP: on differing builds, answers that don't fit the schema become `schema_mismatch` errors and errors get the restart note
- [x] 2.5 Tests for the headers, the server version and every skew case

## 3. Docs and checks

- [x] 3.1 `mcp/README.md`: builds and skew
- [x] 3.2 Typecheck, full vitest, build
- [x] 3.3 Live check on the desktop sandbox
