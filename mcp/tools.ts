import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { outputs } from "./outputs";

/**
 * Calls the app's agent API: `GET`/`POST /api/agent/<path>` with a query or a
 * JSON body. Returns the HTTP status and the parsed JSON answer.
 */
export type AgentCall = (
  method: "GET" | "POST",
  path: string,
  input?: Record<string, unknown>,
) => Promise<{ status: number; body: unknown }>;

type ToolResult = {
  content: ({ type: "text"; text: string } | { type: "image"; data: string; mimeType: string })[];
  isError?: boolean;
  structuredContent?: Record<string, unknown>;
};

/** The API's answer as a tool result: compact JSON, or the error's code and message. */
async function run(call: AgentCall, method: "GET" | "POST", path: string, input?: Record<string, unknown>): Promise<ToolResult> {
  // Leave out parameters the agent didn't pass, so the API's defaults apply.
  const given = input && Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
  const { status, body } = await call(method, path, given);
  const error = (body as { error?: { code: string; message: string } } | null)?.error;
  if (status >= 400 || error)
    return {
      content: [{ type: "text", text: `${error?.code ?? status}: ${error?.message ?? "request failed"}` }],
      isError: true,
    };
  return { content: [{ type: "text", text: JSON.stringify(body) }], structuredContent: body as Record<string, unknown> };
}

/**
 * An image from the API as MCP image content, so the agent sees it, followed
 * by its metadata (the API's answer without the bytes) as text.
 */
async function image(call: AgentCall, path: string): Promise<ToolResult> {
  const result = await run(call, "GET", path);
  if (result.isError) return result;
  const { data, ...meta } = JSON.parse((result.content[0] as { text: string }).text) as { data: string; type: string };
  return {
    content: [
      { type: "image", data, mimeType: meta.type },
      { type: "text", text: JSON.stringify(meta) },
    ],
    structuredContent: meta,
  };
}

const id = z.string().describe("Task ID: the 8-character ID from list_tasks (or the full ID)");
const limit = (fallback: number) =>
  z.number().int().min(1).max(50).optional().describe(`How many to return (default ${fallback}, max 50)`);
const cursor = z.string().optional().describe("The `cursor` from the previous result, to get the next ones");
const maxChars = (fallback: number) =>
  z.number().int().min(1).max(20000).optional().describe(`Cut the text after this many characters (default ${fallback})`);
const offset = z.number().int().min(0).optional().describe("Continue reading from this `offset` (from the previous result)");
const anchors = z
  .boolean()
  .optional()
  .describe("End each block's first line with ` ^` and its block ID, to point `suggest` at it (default false)");

/** What every tool that takes Markdown says about it. */
const MARKDOWN_NOTE =
  " Markdown as described by get_markdown_guide (including pipe tables, ``` code fences and > [!NOTE] callouts); anything unsupported is kept as text and listed in `warnings` by line.";

/** The MCP server for agents: one tool per agent API function. */
export function createAgentServer(call: AgentCall): McpServer {
  const server = new McpServer({ name: "notion-task-manager", version: "0.1.0" });
  // Keep registering a tool impossible without its declared response schema.
  // The proxy also means the schema remains next to the canonical list in
  // outputs.ts instead of duplicating every response shape here.
  const registerTool = new Proxy(server.registerTool.bind(server), {
    apply(target, _thisArg, [name, config, handler]) {
      const outputSchema = outputs[name as keyof typeof outputs];
      if (!outputSchema) throw new Error(`MCP tool ${String(name)} has no output schema`);
      return Reflect.apply(target, server, [name, { ...config, outputSchema }, handler]);
    },
  }) as typeof server.registerTool;
  const enc = encodeURIComponent;

  registerTool("list_projects", { annotations: { readOnlyHint: true, openWorldHint: false }, description: "List the projects. Returns { projects: [{ id, fullId, title }] }; fullId is the ID used in project page URLs." }, () =>
    run(call, "GET", "projects"),
  );

  registerTool(
    "create_project",
    { annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      description: "Create a project, with its home page and knowledge library. Returns { ok, id }.",
      inputSchema: { title: z.string() },
    },
    (input) => run(call, "POST", "projects", input),
  );

  registerTool(
    "list_tasks",
    { annotations: { readOnlyHint: true, openWorldHint: false },
      description:
        "List tasks, most recently updated first. Returns at most `limit` tasks (default 10) as { id, fullId, kind, state, title }, plus `more`; fullId is the ID used in task page URLs. Pass the returned `cursor` for the next ones. Kinds: exploration, update, work, chore. Exploration and update states: open, promoted, tombstoned; work states: todo, in_progress, done, cancelled; chore states: todo, done, cancelled.",
      inputSchema: {
        project: z.string().optional().describe("Only this project's tasks (ID from list_projects)"),
        kind: z.enum(["exploration", "update", "work", "chore"]).optional(),
        state: z.string().optional().describe("Only tasks in this state, e.g. todo"),
        query: z.string().optional().describe("Only tasks whose title contains this"),
        limit: limit(10),
        cursor,
      },
    },
    (input) => run(call, "GET", "tasks", input),
  );

  registerTool(
    "list_templates",
    { annotations: { readOnlyHint: true, openWorldHint: false },
      description:
        "List the templates new tasks and pages can start from. They are shared by every project, and each applies to one task kind or to pages. Returns every one as { templates: [{ id, name, appliesTo, titlePrefix? }] }. Pass an ID or name as `template` to create_task or create_page.",
      inputSchema: {
        appliesTo: z.enum(["exploration", "update", "work", "chore", "page"]).optional().describe("Only templates for this task kind, or for pages"),
      },
    },
    (input) => run(call, "GET", "templates", input),
  );

  registerTool(
    "create_task",
    { annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      description:
        "Create a task in a project, in its kind's first state. `description` is Markdown (same as `comment`). Chores take `urgency` and `schedule`; updates take `iteratesOn` (a done work task). `template` starts it from a template for its kind (see list_templates): the template's blocks come before `description`, and its title prefix is added unless the title already starts with it. Returns { ok, id, state, warnings? }." +
        MARKDOWN_NOTE,
      inputSchema: {
        project: z.string().describe("Project ID from list_projects"),
        kind: z.enum(["exploration", "update", "work", "chore"]),
        title: z.string(),
        description: z.string().optional().describe("The task's description, in Markdown"),
        urgency: z.enum(["normal", "urgent"]).optional().describe("Chores only (default normal)"),
        schedule: z
          .record(z.string(), z.unknown())
          .optional()
          .describe(
            'Chores only. One of: { type: "time", time: "HH:mm" }, { type: "date", date: "YYYY-MM-DD", time }, { type: "timer", minutes }, { type: "frequency", every: "daily" | "weekly" | "monthly", time, weekday? (1 = Monday, weekly), dayOfMonth? (monthly) }, { type: "interval", amount, unit: "minutes" | "hours" | "days" | "weeks" }',
          ),
        iteratesOn: z.string().optional().describe("Updates only: the done work task's ID"),
        template: z.string().optional().describe("Template ID or name from list_templates; it must apply to `kind`"),
      },
    },
    (input) => run(call, "POST", "tasks", input),
  );

  registerTool(
    "get_task",
    { annotations: { readOnlyHint: true, openWorldHint: false },
      description:
        "A task's summary: { id, fullId, kind, state, title, project, projectFullId, heldBy?, transitions, counts: { comments, references, findings? } }. fullId and projectFullId are the IDs used in page URLs (`findings` for explorations). `transitions` are the ones you may apply now. Read the description, comments, findings and references with their own tools.",
      inputSchema: { id },
    },
    ({ id }) => run(call, "GET", `task/${enc(id)}`),
  );

  registerTool(
    "read_description",
    { annotations: { readOnlyHint: true, openWorldHint: false },
      description:
        "A task's description as { markdown, tags, assets? }, cut at `maxChars` (default 2000). If `more` is true, call again with the returned `offset`. Pending suggestions show as `<suggestion …>` … `</suggestion>`. Uploaded images are listed in `assets` as { id, alt }: look at one with read_page_asset.",
      inputSchema: { id, maxChars: maxChars(2000), offset, anchors },
    },
    ({ id, ...rest }) => run(call, "GET", `task/${enc(id)}/description`, rest),
  );

  registerTool(
    "list_comments",
    { annotations: { readOnlyHint: true, openWorldHint: false },
      description:
        "A task's comments, newest first: at most `limit` (default 5) as { id, author, at, editedAt?, markdown }, each cut at `maxChars` (default 1000). `author` is \"human\" or an agent's name. Pass `cursor` for older ones.",
      inputSchema: { id, limit: limit(5), cursor, maxChars: maxChars(1000) },
    },
    ({ id, ...rest }) => run(call, "GET", `task/${enc(id)}/comments`, rest),
  );

  registerTool(
    "list_history",
    { annotations: { readOnlyHint: true, openWorldHint: false },
      description:
        "What happened to a task, newest first: its transitions, edits, comments, references, tags, schedule changes and suggestions. At most `limit` (default 10) as { id, type, label, from?, to?, actor?, note?, at }: `type` is \"transition\" (with the states it went `from` and `to`) or \"event\", `actor` is \"human\" or an agent's name, `at` an ISO time. Pass `cursor` for older ones. Read it before taking over a task, to see what was already tried.",
      inputSchema: { id, limit: limit(10), cursor },
    },
    ({ id, ...rest }) => run(call, "GET", `task/${enc(id)}/history`, rest),
  );

  registerTool(
    "list_references",
    { annotations: { readOnlyHint: true, openWorldHint: false },
      description:
        "What a task references: at most `limit` (default 10) as { kind, id, title } (or { kind, id, missing: true }). Pass `cursor` for the next ones.",
      inputSchema: { id, limit: limit(10), cursor },
    },
    ({ id, ...rest }) => run(call, "GET", `task/${enc(id)}/references`, rest),
  );

  registerTool(
    "transition",
    { annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      description:
        "Move a task through its lifecycle; get_task lists the `transitions` you may apply now. Explorations and updates (open, promoted, tombstoned): promote (turn it into a new work task born from it; `title` defaults to the idea's), revive. Work (todo, in_progress, done, cancelled): start (take it; it also takes over unheld in-progress work), pause, complete, return (back to todo; needs a `reason`, posted as your comment), reopen. Work stays held until it leaves in_progress or the human releases its hold. Chores (todo, done, cancelled): complete (`next`: create the following occurrence; defaults to yes when recurring), cancel (skips this occurrence). Returns { ok, state, work? } (`work`: the new work task's ID, after promote).",
      inputSchema: {
        id,
        // Not an enum: the app decides what's allowed, and says why when it isn't.
        name: z.string().describe("The transition, e.g. promote, start, complete, return"),
        reason: z.string().optional().describe("return: why you're giving the work back (required)"),
        title: z.string().optional().describe("promote: the new work task's title (default: the idea's title)"),
        next: z.boolean().optional().describe("Chore complete: create the following occurrence"),
        scope: z.literal("occurrence").optional().describe("Chore cancel: this occurrence (the default)"),
      },
    },
    ({ id, ...rest }) => run(call, "POST", `task/${enc(id)}/transition`, rest),
  );

  registerTool(
    "comment",
    { annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      description:
        "Comment on a work task, in Markdown (paragraphs, # headings, - lists, - [ ] todos, > quotes, **bold**, *italic*, `code`, [links](url); mention with @[Label](task:id) or @[Label](page:id), whose differing label is kept). Returns { ok, id, warnings? }." +
        MARKDOWN_NOTE,
      inputSchema: { id, markdown: z.string() },
    },
    ({ id, markdown }) => run(call, "POST", `task/${enc(id)}/comment`, { markdown }),
  );

  registerTool(
    "list_findings",
    { annotations: { readOnlyHint: true, openWorldHint: false },
      description:
        "An exploration's findings (its recorded results), newest first: at most `limit` (default 5) as { id, author, at, editedAt?, markdown }, each cut at `maxChars` (default 1000). `author` is \"human\" or an agent's name. Pass `cursor` for older ones.",
      inputSchema: { id, limit: limit(5), cursor, maxChars: maxChars(1000) },
    },
    ({ id, ...rest }) => run(call, "GET", `task/${enc(id)}/findings`, rest),
  );

  registerTool(
    "add_finding",
    { annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      description:
        "Record a finding on an exploration (in any state): what you learned, decided or ruled out, in Markdown (same as `comment`). Findings are an exploration's results, kept apart from its description; they're added without approval, and you can edit and delete only your own. Returns { ok, id, warnings? }." +
        MARKDOWN_NOTE,
      inputSchema: { id, markdown: z.string() },
    },
    ({ id, markdown }) => run(call, "POST", `task/${enc(id)}/finding`, { markdown }),
  );

  registerTool(
    "edit_finding",
    { annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
      description:
        "Replace the whole content of one of your own findings with `markdown` (same as `comment`); `id` is the finding's ID from add_finding or list_findings. Returns { ok, warnings? }." +
        MARKDOWN_NOTE,
      inputSchema: { id: z.string().describe("The finding's ID"), markdown: z.string() },
    },
    ({ id, markdown }) => run(call, "POST", `finding/${enc(id)}`, { markdown }),
  );

  registerTool(
    "delete_finding",
    { annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
      description: "Delete one of your own findings for good. Returns { ok }.",
      inputSchema: { id: z.string().describe("The finding's ID") },
    },
    ({ id }) => run(call, "POST", `finding/${enc(id)}/delete`, {}),
  );

  registerTool(
    "append_description",
    { annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      description:
        "Add Markdown to the end of a work task's description (same Markdown as `comment`). Returns { ok, warnings? }." +
        MARKDOWN_NOTE,
      inputSchema: { id, markdown: z.string() },
    },
    ({ id, markdown }) => run(call, "POST", `task/${enc(id)}/description`, { markdown }),
  );

  registerTool(
    "search_pages",
    { annotations: { readOnlyHint: true, openWorldHint: false },
      description:
        "Find project home pages, knowledge library and workspace pages whose title contains `query`, then those with a tag starting with it. `tag` keeps only pages with exactly that tag; leave out `query` to list them all. Returns at most `limit` (default 10) as { id, title, place, tags }. Pass `cursor`, with the same `query` and `tag`, for the next ones.",
      inputSchema: { query: z.string().optional(), tag: z.string().optional().describe("Only pages with this tag"), limit: limit(10), cursor },
    },
    (input) => run(call, "GET", "pages", input),
  );

  registerTool(
    "read_page",
    { annotations: { readOnlyHint: true, openWorldHint: false },
      description:
        "A page or project home as { title, tags, markdown, assets? }, cut at `maxChars` (default 2000). Give a page ID from search_pages or a project ID from list_projects; a project ID reads its home page. If `more` is true, call again with the returned `offset`. Pending suggestions show as `<suggestion …>` … `</suggestion>`. `assets` lists the page's uploaded images as { id, alt } (the whole page, in order): look at one with read_page_asset.",
      inputSchema: { id: z.string().describe("Page ID from search_pages, or project ID for its home page"), maxChars: maxChars(2000), offset, anchors },
    },
    ({ id, ...rest }) => run(call, "GET", `page/${enc(id)}`, rest),
  );

  registerTool(
    "read_page_asset",
    { annotations: { readOnlyHint: true, openWorldHint: false },
      description:
        "Look at an uploaded image from a page, project home or a task's description: give `page` (a page ID or project ID for its home) or `task`, and `asset`, an ID from the `assets` that read_page or read_description returned. Returns the image (PNG, JPEG, GIF or WebP) and { id, type, size, width?, height? }. Only images uploaded to that page or description; external image URLs are never fetched.",
      inputSchema: {
        page: z.string().optional().describe("Page ID from search_pages, or project ID for its home page"),
        task: z.string().optional().describe("Task ID: its description"),
        asset: z.string().describe("An image ID from `assets`"),
      },
    },
    ({ page, task, asset }) =>
      (page === undefined) === (task === undefined)
        ? { content: [{ type: "text", text: "validation: Give `page` or `task`, not both" }], isError: true }
        : image(call, page !== undefined ? `page/${enc(page)}/asset/${enc(asset)}` : `task/${enc(task!)}/asset/${enc(asset)}`),
  );

  registerTool(
    "create_page",
    { annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      description:
        "Create a page titled `title`, with optional Markdown content (same as `comment`; mention with `@[Title](page:id)`). Where it goes: a workspace page by default; with `project`, a document at the top of that project's library; with `parent`, a page inside that page (workspace or library). Give `project` or `parent`, not both. It's added after the existing pages there. `tags` are added to its tags; a page in a project already gets the project's name as one. `template` starts it from a template for pages (see list_templates): the template's blocks come before `markdown`, and its title prefix is added unless the title already starts with it. Returns { ok, id, warnings? }." +
        MARKDOWN_NOTE,
      inputSchema: {
        title: z.string(),
        project: z.string().optional().describe("Project ID from list_projects: create in its knowledge library"),
        parent: z.string().optional().describe("Page ID from search_pages: create inside that page"),
        markdown: z.string().optional().describe("The page's content, in Markdown"),
        tags: z.array(z.string()).optional().describe("Tags for the page (see set_page_tags)"),
        template: z.string().optional().describe("Template ID or name from list_templates; it must apply to pages"),
      },
    },
    (input) => run(call, "POST", "pages", input),
  );

  registerTool(
    "set_page_tags",
    { annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
      description:
        "Add and remove tags on a page, a task's description or a project's home page; removals go first. Tags are lower-case text of 1 to 60 characters without commas. The kinds runbook, how-to, reference, design, decision, investigation, notes and status say what sort of document a page is: it has at most one, so adding one replaces the last, and a task's description takes none (its kind is the task's). Any other tag is a topic. Returns { ok, tags }, the page's tags afterwards.",
      inputSchema: {
        id: z.string().describe("Page ID from search_pages, task ID from list_tasks or project ID from list_projects"),
        add: z.array(z.string()).optional(),
        remove: z.array(z.string()).optional(),
      },
    },
    (input) => run(call, "POST", "page-tags", input),
  );

  registerTool(
    "suggest",
    { annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      description:
        "Propose a change to a page, project home or a task's description; a human approves or rejects it, and nothing changes until then. Give `page` as a page ID or a project ID for its home page. Read it first with `anchors: true` to get block IDs. `insert` adds `markdown` after the block `after`, as the last children of `inside`, or at the end; `replace` swaps only `target`, keeping its nested blocks under the first proposed block, or after the proposed blocks if the first cannot hold children; do not repeat them in `markdown`. A table is replaced whole. `delete` removes `target` and what's nested in it. `note` (at most 280 characters) tells the human why. Works on any page or task, including work another agent holds. A table is suggested on as a whole: its rows and cells can't be targets. Returns { ok, id, warnings? }." +
        MARKDOWN_NOTE,
      inputSchema: {
        page: z.string().optional().describe("Page ID from search_pages or project ID for its home (or give `task`)"),
        task: z.string().optional().describe("Task ID: suggest on its description (or give `page`)"),
        action: z.enum(["insert", "replace", "delete"]),
        after: z.string().optional().describe("insert: the block ID to follow"),
        inside: z.string().optional().describe("insert: the block ID to add under"),
        target: z.string().optional().describe("replace and delete: the block ID"),
        markdown: z.string().optional().describe("insert and replace: the proposed blocks, in Markdown"),
        note: z.string().optional().describe("Why, for the human reviewing it"),
      },
    },
    (input) => run(call, "POST", "suggest", input),
  );

  registerTool(
    "suggest_action",
    { annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      description:
        "Propose an action for a human to approve or reject; nothing changes until then. On exactly one of `project`, `page` or `task`: `rename` (with `title`) or `delete` a project, a page or a task; `schedule` a chore in to do (`schedule`, or `null` to remove it); `transition`: cancel work, tombstone an exploration or update, or cancel a recurring chore's whole series (`transition: \"cancel\"`, `scope: \"series\"`). `note` (at most 280 characters) tells the human why. If the subject changes first, the suggestion becomes outdated. Returns { ok, id }.",
      inputSchema: {
        action: z.enum(["rename", "delete", "schedule", "transition"]),
        project: z.string().optional().describe("Project ID from list_projects"),
        page: z.string().optional().describe("Page ID from search_pages"),
        task: z.string().optional().describe("Task ID from list_tasks"),
        title: z.string().optional().describe("rename: the new title"),
        schedule: z
          .record(z.string(), z.unknown())
          .nullable()
          .optional()
          .describe("schedule: as for create_task, or null to remove the chore's schedule"),
        transition: z.enum(["cancel", "tombstone"]).optional().describe("transition: cancel (work, chore series) or tombstone (ideas)"),
        scope: z.literal("series").optional().describe("transition: a chore's cancel needs scope series"),
        note: z.string().optional().describe("Why, for the human reviewing it"),
      },
    },
    (input) => run(call, "POST", "suggest-action", input),
  );

  registerTool(
    "get_suggestion",
    { annotations: { readOnlyHint: true, openWorldHint: false },
      description:
        "A suggestion's status: { id, action, status, place, subject?, revision, note?, feedback?, resolvedAt? } (`subject`: what an action from suggest_action acts on). Status is pending, changes_requested (the human asked for changes: `feedback` is [{ text, at }], oldest first; revise it with revise_suggestion), outdated (its target or subject changed since; revise it against the page as it is now, or withdraw it), approved, rejected or withdrawn.",
      inputSchema: { id: z.string().describe("Suggestion ID from suggest or suggest_action") },
    },
    ({ id }) => run(call, "GET", `suggestion/${enc(id)}`),
  );

  registerTool(
    "list_suggestions",
    { annotations: { readOnlyHint: true, openWorldHint: false },
      description:
        "Your own open suggestions (from suggest and suggest_action), oldest first: at most `limit` (default 10) as { id, action, status, place, subject? }, plus `more`; pass the returned `cursor` for the next ones. `state` narrows them to pending, outdated or changes_requested; a changes_requested one has the human's feedback, which get_suggestion shows. Check it to find suggestions to revise.",
      inputSchema: {
        state: z.enum(["pending", "outdated", "changes_requested"]).optional().describe("Only suggestions in this state"),
        limit: z.number().int().min(1).max(50).optional().describe("How many to return (default 10, max 50)"),
        cursor: z.string().optional().describe("The `cursor` from the previous result, to get the next ones"),
      },
    },
    (input) => run(call, "GET", "suggestions", input),
  );

  registerTool(
    "revise_suggestion",
    { annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
      description:
        "Change your own open suggestion in place, usually after the human asked for changes (see get_suggestion's `feedback`); the human then reviews it again. It keeps its ID, action, place and target or subject, and is checked against them as they are now. Give what fits its action: insert and replace take `markdown` (the new proposed blocks, replacing the old ones), rename takes `title`, schedule takes `schedule` (or null); any suggestion takes `note` (at most 280 characters), your reply to the human. To change the action, target or subject, withdraw it and suggest again. Returns { ok, revision, warnings? }." +
        MARKDOWN_NOTE,
      inputSchema: {
        id: z.string().describe("Suggestion ID from list_suggestions, suggest or suggest_action"),
        markdown: z.string().optional().describe("insert and replace: the new proposed blocks, in Markdown"),
        title: z.string().optional().describe("rename: the new title"),
        schedule: z
          .record(z.string(), z.unknown())
          .nullable()
          .optional()
          .describe("schedule: as for create_task, or null to remove the chore's schedule"),
        note: z.string().optional().describe("Your reply to the human"),
      },
    },
    ({ id, ...input }) => run(call, "POST", `suggestion/${enc(id)}/revise`, input),
  );

  registerTool(
    "withdraw_suggestion",
    { annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
      description: "Take back your own open suggestion (pending, outdated or changes_requested; from suggest or suggest_action). Returns { ok }.",
      inputSchema: { id: z.string().describe("Suggestion ID from suggest or suggest_action") },
    },
    ({ id }) => run(call, "POST", `suggestion/${enc(id)}/withdraw`, {}),
  );

  registerTool(
    "get_markdown_guide",
    { annotations: { readOnlyHint: true, openWorldHint: false },
      description:
        "The Markdown you can write in comments, descriptions, pages and suggestions: { blocks: [{ type, markdown, example }], inline, unsupported }. Check it before writing tables, code or callouts; what's unsupported is kept as text and reported in `warnings`.",
    },
    () => run(call, "GET", "markdown"),
  );

  return server;
}
