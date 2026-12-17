## Why

When `read_page`, `read_description` or `read_project_description` returns a page with an embedded image, the agent sees only a Markdown link such as `![](http://localhost:3003/content/<sha256>.png)`, never the pixels. To see a diagram it has to curl the link from a shell, and when the local forward is down it needs a Midway cookie and the tunnel host. Exploration 0287d837 verified that `kiro-cli` 3.9.0 passes MCP `image` content blocks to the model, and that the MCP server can fetch uploaded content itself: links are built on its own `APP_URL` origin and `GET /content/:id` needs no auth.

## What Changes

- New MCP tool `read_image { url }`. `url` is an image link exactly as a read tool returned it (absolute or relative), or a bare content ID (`<sha256>.<png|jpg|gif|webp>`).
- Uploaded content only: the tool takes the content ID from the link and always fetches `${APP_URL}/content/<id>`, never the host in the given link. A link that isn't uploaded content (an external `http(s)` URL, a `data:` URL, another app path) is refused, so the server never fetches an arbitrary URL.
- Result: a text block `<id>, <type>, <bytes> bytes` and an `image` block `{ data: <base64>, mimeType }`, the type read from the bytes. It has no `outputSchema` or `structuredContent`: an image isn't JSON.
- Tool errors with a plain message for a malformed ID (`invalid`), a link that isn't uploaded content (`external`), a missing item (`not_found`), an unreachable app (`unreachable`, as other tools report it), bytes that aren't an image (`not_an_image`) and an image over 5 MB, the model's per-image limit (`too_large`).
- `read_image` is a read (`readOnlyHint: true`). The descriptions of `read_page`, `read_description` and `read_project_description` say to open an embedded image with `read_image`.

## Capabilities

### Modified Capabilities
- `agent-mcp`: the `read_image` tool, its result and errors, its annotation, and its exemption from the structured-output rule.

## Non-goals

- Downscaling or re-encoding images (it would need a native dependency like `sharp`).
- Inlining images into `read_page` or the other read tools.
- Alt text or OCR at upload time, for agents without vision.
- External image URLs, videos and PDFs.
- Any change to the app or the agent API.

## Cloudscape gaps

None: no UI changes.

## Impact

- `mcp/tools.ts` (the tool, a `ContentFetch` dependency of `createAgentServer`, read tool descriptions), `mcp/server.ts` (fetches `${APP_URL}/content/<id>`), `mcp/README.md`.
- `tests/mcp.test.ts`.
