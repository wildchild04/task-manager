## 1. Tool

- [x] 1.1 `ContentFetch` dependency of `createAgentServer`; `mcp/server.ts` fetches `${APP_URL}/content/<id>` and reports a failed fetch as `unreachable`
- [x] 1.2 `read_image { url }`: content ID from a bare ID or a `/content/<id>` link, refuses other links, 5 MB cap, type from the bytes, text + image result
- [x] 1.3 READS annotation, description; `read_page`, `read_description` and `read_project_description` point at it; `mcp/README.md` row

## 2. Verify

- [x] 2.1 MCP tests: tool list, annotations, structured-output exemption, result shape, each error
- [x] 2.2 Typecheck, vitest, build
- [x] 2.3 After `just install-mcp`, an agent reads an image from a real page with `read_image` and describes it
