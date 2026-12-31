import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { beforeEach, describe, expect, it } from "vitest";

import { handleAgentRequest } from "../app/lib/agent/request.server";
import { type AgentCall, createAgentServer } from "../mcp/tools";
import { type AppServices, createInMemoryServices } from "~/composition";

/** A real MCP client talking to the agent server, which calls the app in-process. */
/** Agents' tokens, registered the first time each one connects. */
const tokens = new WeakMap<AppServices, Map<string, string>>();
function tokenFor(services: AppServices, agent: string): string {
  const known = tokens.get(services) ?? new Map<string, string>();
  tokens.set(services, known);
  if (!known.has(agent)) known.set(agent, services.agentTokens.register(agent).token);
  return known.get(agent)!;
}

async function connect(services: AppServices, agent = "builder") {
  const token = tokenFor(services, agent);
  const call: AgentCall = async (method, path, input) => {
    const url = new URL(`http://app/api/agent/${path}`);
    if (method === "GET") for (const [key, value] of Object.entries(input ?? {})) url.searchParams.set(key, String(value));
    const request = new Request(url, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(method === "POST" ? { "content-type": "application/json" } : {}),
      },
      ...(method === "POST" ? { body: JSON.stringify(input ?? {}) } : {}),
    });
    const response = await handleAgentRequest(services, request, path);
    return { status: response.status, body: await response.json() };
  };
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await createAgentServer(call).connect(serverSide);
  const client = new Client({ name: "test", version: "1" });
  await client.connect(clientSide);
  return client;
}

const text = (result: Awaited<ReturnType<Client["callTool"]>>) => (result.content as { text: string }[])[0]!.text;
const structured = (result: Awaited<ReturnType<Client["callTool"]>>) => result.structuredContent;

describe("MCP server", () => {
  let services: AppServices;

  beforeEach(() => {
    services = createInMemoryServices();
    services.projects.create({ id: "proj0001-0000-0000-0000-000000000000", title: "Taskhub" });
    for (let i = 0; i < 5; i++) {
      services.tasks.create({
        id: `task000${i}-0000-0000-0000-000000000000`,
        projectId: "proj0001-0000-0000-0000-000000000000",
        kind: "work",
        title: `Task ${i}`,
      });
    }
  });

  it("offers the twenty-nine tools, each describing its defaults", async () => {
    const client = await connect(services);
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([
      "add_finding",
      "append_description",
      "comment",
      "create_page",
      "create_project",
      "create_task",
      "delete_finding",
      "edit_finding",
      "get_markdown_guide",
      "get_suggestion",
      "get_task",
      "list_comments",
      "list_findings",
      "list_history",
      "list_projects",
      "list_references",
      "list_suggestions",
      "list_tasks",
      "list_templates",
      "read_description",
      "read_page",
      "read_page_asset",
      "revise_suggestion",
      "search_pages",
      "set_page_tags",
      "suggest",
      "suggest_action",
      "transition",
      "withdraw_suggestion",
    ]);
    expect(tools.find((t) => t.name === "list_tasks")!.description).toContain("default 10");
    expect(tools.find((t) => t.name === "list_suggestions")!.description).toContain("changes_requested");
    expect(tools.find((t) => t.name === "revise_suggestion")!.description).toContain("withdraw it and suggest again");
    expect(tools.find((t) => t.name === "suggest")!.description).toContain("do not repeat them");
    for (const name of ["comment", "append_description", "add_finding", "edit_finding", "create_task", "create_page", "suggest", "revise_suggestion"]) {
      expect(tools.find((t) => t.name === name)!.description).toContain("get_markdown_guide");
    }
    for (const tool of tools) expect(tool.outputSchema, `${tool.name} needs a response schema`).toBeDefined();
  });

  it("annotates each tool's read and write behavior", async () => {
    const client = await connect(services);
    const { tools } = await client.listTools();
    const reads = new Set(["list_projects", "list_tasks", "list_templates", "get_task", "read_description", "list_comments", "list_history", "list_references", "list_findings", "search_pages", "read_page", "read_page_asset", "get_suggestion", "list_suggestions", "get_markdown_guide"]);
    for (const tool of tools) {
      expect(tool.annotations).toMatchObject({ openWorldHint: false, readOnlyHint: reads.has(tool.name) });
      if (!reads.has(tool.name)) {
        expect(tool.annotations).toMatchObject({
          destructiveHint: ["edit_finding", "delete_finding", "revise_suggestion", "withdraw_suggestion", "set_page_tags"].includes(tool.name),
          idempotentHint: ["edit_finding", "withdraw_suggestion", "set_page_tags"].includes(tool.name),
        });
      }
    }
  });

  it("shows an uploaded image as image content, and refuses others as tool errors", async () => {
    const client = await connect(services);
    const be32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...be32(13), 0x49, 0x48, 0x44, 0x52, ...be32(64), ...be32(48), 8, 6, 0, 0, 0]);
    const shot = await services.content.put(bytes, "image/png");
    const made = JSON.parse(
      text(await client.callTool({ name: "create_page", arguments: { title: "Scores", markdown: `![Score](http://app/content/${shot.id})` } })),
    );
    const read = JSON.parse(text(await client.callTool({ name: "read_page", arguments: { id: made.id } })));
    expect(read.assets).toEqual([{ id: shot.id, alt: "Score" }]);

    const result = await client.callTool({ name: "read_page_asset", arguments: { page: made.id, asset: read.assets[0].id } });
    expect(result.isError).toBeFalsy();
    const [picture, meta] = result.content as [{ type: string; data: string; mimeType: string }, { type: string; text: string }];
    expect(picture).toEqual({ type: "image", data: Buffer.from(bytes).toString("base64"), mimeType: "image/png" });
    expect(meta.text).toBe(JSON.stringify({ id: shot.id, type: "image/png", size: bytes.length, width: 64, height: 48 }));

    const other = await client.callTool({ name: "read_page_asset", arguments: { task: "task0001", asset: shot.id } });
    expect(other).toMatchObject({ isError: true, content: [{ text: expect.stringMatching(/^not_found: /) }] });
    const both = await client.callTool({ name: "read_page_asset", arguments: { page: made.id, task: "task0001", asset: shot.id } });
    expect(both.isError).toBe(true);
  });

  it("gives the Markdown guide", async () => {
    const client = await connect(services);
    const guide = JSON.parse(text(await client.callTool({ name: "get_markdown_guide", arguments: {} })));
    expect(guide.blocks.map((b: { type: string }) => b.type)).toContain("table");
  });

  it("returns compact results with only the API's fields", async () => {
    const client = await connect(services);
    const result = await client.callTool({ name: "list_tasks", arguments: { state: "todo", limit: 3 } });
    expect(result.isError).toBeFalsy();
    const body = JSON.parse(text(result));
    expect(body.tasks).toHaveLength(3);
    expect(Object.keys(body.tasks[0]).sort()).toEqual(["fullId", "id", "kind", "state", "title"]);
    expect(text(result)).not.toContain("\n");
    expect(structured(result)).toEqual(body);
  });

  it("validates structured output from every tool", async () => {
    const response = (method: "GET" | "POST", path: string) => {
      const bodies: Record<string, unknown> = {
        "GET projects": { projects: [{ id: "project", fullId: "project-full", title: "Project" }] },
        "POST projects": { ok: true, id: "project" },
        "GET tasks": { tasks: [{ id: "task", fullId: "task-full", kind: "work", state: "todo", title: "Task" }], more: false },
        "GET templates": { templates: [{ id: "template", name: "Bug", appliesTo: "work", titlePrefix: "[bug]" }] },
        "POST tasks": { ok: true, id: "task", state: "todo" },
        "GET task/task": { id: "task", fullId: "task-full", kind: "work", state: "todo", title: "Task", project: "project", projectFullId: "project-full", transitions: [], counts: { comments: 0, references: 0 } },
        "GET task/task/description": { markdown: "", more: false },
        "GET task/task/comments": { comments: [], more: false },
        "GET task/task/references": { references: [], more: false },
        "POST task/task/transition": { ok: true, state: "in_progress" },
        "POST task/task/comment": { ok: true, id: "comment" },
        "GET task/task/findings": { findings: [], more: false },
        "POST task/task/finding": { ok: true, id: "finding" },
        "POST finding/finding": { ok: true },
        "POST finding/finding/delete": { ok: true },
        "POST task/task/description": { ok: true },
        "GET pages": { pages: [], more: false },
        "GET page/page": { title: "Page", markdown: "", more: false },
        "GET task/task/history": { entries: [{ id: "created", type: "event", label: "Created", at: "2026-10-14T08:00:00.000Z" }], more: false },
        "GET page/page/asset/asset": { id: "asset", type: "image/png", size: 1, data: "AA==" },
        "POST pages": { ok: true, id: "page" },
        "POST page-tags": { ok: true, tags: ["runbook"] },
        "POST suggest": { ok: true, id: "suggestion" },
        "POST suggest-action": { ok: true, id: "suggestion" },
        "GET suggestion/suggestion": { id: "suggestion", action: "insert", status: "pending", place: "page:page", revision: 1 },
        "GET suggestions": { suggestions: [], more: false },
        "POST suggestion/suggestion/revise": { ok: true, revision: 2 },
        "POST suggestion/suggestion/withdraw": { ok: true },
        "GET markdown": { blocks: [], inline: [], unsupported: [] },
      };
      return bodies[`${method} ${path}`]!;
    };
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    await createAgentServer(async (method, path) => ({ status: 200, body: response(method, path) })).connect(serverSide);
    const client = new Client({ name: "test", version: "1" });
    await client.connect(clientSide);
    const calls: [string, Record<string, unknown>][] = [
      ["list_projects", {}], ["create_project", { title: "Project" }], ["list_tasks", {}], ["list_templates", { appliesTo: "work" }],
      ["create_task", { project: "project", kind: "work", title: "Task" }], ["get_task", { id: "task" }],
      ["read_description", { id: "task" }], ["list_comments", { id: "task" }], ["list_history", { id: "task" }], ["list_references", { id: "task" }],
      ["transition", { id: "task", name: "start" }], ["comment", { id: "task", markdown: "Hi" }],
      ["list_findings", { id: "task" }], ["add_finding", { id: "task", markdown: "Found it" }],
      ["edit_finding", { id: "finding", markdown: "Edited" }], ["delete_finding", { id: "finding" }],
      ["append_description", { id: "task", markdown: "More" }], ["search_pages", { query: "Page" }],
      ["read_page", { id: "page" }], ["read_page_asset", { page: "page", asset: "asset" }],
      ["create_page", { title: "Page" }], ["set_page_tags", { id: "page", add: ["runbook"] }], ["suggest", { page: "page", action: "insert" }],
      ["suggest_action", { action: "rename", project: "project" }], ["get_suggestion", { id: "suggestion" }],
      ["list_suggestions", {}], ["revise_suggestion", { id: "suggestion", note: "Revised" }],
      ["withdraw_suggestion", { id: "suggestion" }], ["get_markdown_guide", {}],
    ];

    for (const [name, arguments_] of calls) {
      const result = await client.callTool({ name, arguments: arguments_ });
      expect(result.isError, name).toBeFalsy();
      expect(structured(result), name).toBeDefined();
      if (name !== "read_page_asset") expect(structured(result), name).toEqual(JSON.parse(text(result)));
    }
  });

  it("creates a task with a description", async () => {
    const client = await connect(services);
    const result = await client.callTool({
      name: "create_task",
      arguments: { project: "proj0001", kind: "exploration", title: "Try search", description: "Look at **FTS5**" },
    });
    expect(result.isError).toBeFalsy();
    const { id, state } = JSON.parse(text(result));
    expect(state).toBe("open");
    const description = await client.callTool({ name: "read_description", arguments: { id } });
    expect(JSON.parse(text(description)).markdown).toBe("Look at **FTS5**");
  });

  it("creates a page in a project's library", async () => {
    const client = await connect(services);
    const result = await client.callTool({
      name: "create_page",
      arguments: { title: "Architecture", project: "proj0001", markdown: "Three **layers**" },
    });
    expect(result.isError).toBeFalsy();
    const { id } = JSON.parse(text(result));
    const page = await client.callTool({ name: "read_page", arguments: { id } });
    expect(JSON.parse(text(page))).toEqual({ title: "Architecture", tags: ["taskhub"], markdown: "Three **layers**", more: false });
  });

  it("suggests at an anchor and reports the status", async () => {
    const client = await connect(services);
    await client.callTool({ name: "append_description", arguments: { id: "task0001", markdown: "First idea" } });
    const read = JSON.parse(text(await client.callTool({ name: "read_description", arguments: { id: "task0001", anchors: true } })));
    const after = /\^(\w{8})$/.exec(read.markdown)![1];
    const made = await client.callTool({ name: "suggest", arguments: { task: "task0001", action: "insert", after, markdown: "Second idea" } });
    expect(made.isError).toBeFalsy();
    const { id } = JSON.parse(text(made));
    expect(JSON.parse(text(await client.callTool({ name: "get_suggestion", arguments: { id } })))).toMatchObject({ status: "pending" });
  });

  it("reads and suggests every kind of change on a project home through its project ID", async () => {
    const client = await connect(services);
    const project = services.projects.get("proj0001-0000-0000-0000-000000000000")!;
    services.blocks.apply([{ op: "insert", block: { id: "home-note", type: "paragraph", content: [{ text: "First idea" }] }, parentId: project.homePageId }]);

    const listed = JSON.parse(text(await client.callTool({ name: "search_pages", arguments: { query: "Taskhub" } })));
    expect(listed.pages).toContainEqual({ id: project.homePageId.slice(0, 8), title: "Taskhub", place: "Project", tags: ["taskhub"] });
    const read = JSON.parse(text(await client.callTool({ name: "read_page", arguments: { id: "proj0001", anchors: true } })));
    expect(read.markdown).toMatch(/^First idea \^home-not$/);

    const calls = await Promise.all(
      [
        { action: "insert", after: "home-not", markdown: "Second idea" },
        { action: "replace", target: "home-not", markdown: "Revised idea" },
        { action: "delete", target: "home-not" },
      ].map((arguments_) => client.callTool({ name: "suggest", arguments: { page: "proj0001", ...arguments_ } })),
    );
    const suggestions = calls.map((result) => JSON.parse(text(result)));
    for (const suggestion of suggestions) {
      expect(JSON.parse(text(await client.callTool({ name: "get_suggestion", arguments: { id: suggestion.id } })))).toMatchObject({
        status: "pending",
        place: `page:${project.homePageId.slice(0, 8)}`,
      });
    }
  });

  it("works a task end to end as the agent", async () => {
    const client = await connect(services);
    expect(text(await client.callTool({ name: "transition", arguments: { id: "task0001", name: "start" } }))).toBe(
      '{"ok":true,"state":"in_progress"}',
    );
    await client.callTool({ name: "comment", arguments: { id: "task0001", markdown: "Done with **step one**" } });
    const comments = JSON.parse(text(await client.callTool({ name: "list_comments", arguments: { id: "task0001" } })));
    expect(comments.comments[0]).toMatchObject({ author: "builder", markdown: "Done with **step one**" });
  });

  it("records findings on an exploration", async () => {
    services.tasks.create({ id: "expl0001-0000-0000-0000-000000000000", projectId: services.projects.list()[0]!.id, kind: "exploration", title: "Idea" });
    const client = await connect(services);
    const added = JSON.parse(text(await client.callTool({ name: "add_finding", arguments: { id: "expl0001", markdown: "It works" } })));
    expect(added).toEqual({ ok: true, id: expect.any(String) });
    const listed = JSON.parse(text(await client.callTool({ name: "list_findings", arguments: { id: "expl0001" } })));
    expect(listed.findings[0]).toEqual({ id: added.id, author: "builder", at: expect.any(String), markdown: "It works" });
    const refused = await client.callTool({ name: "add_finding", arguments: { id: "task0001", markdown: "x" } });
    expect(text(refused)).toMatch(/^validation: /);
  });

  it("creates a project and suggests deleting a page", async () => {
    const client = await connect(services);
    const project = JSON.parse(text(await client.callTool({ name: "create_project", arguments: { title: "Garden" } })));
    expect(project).toEqual({ ok: true, id: expect.any(String) });
    const projects = JSON.parse(text(await client.callTool({ name: "list_projects", arguments: {} })));
    expect(projects.projects).toContainEqual({ id: project.id, fullId: expect.any(String), title: "Garden" });

    const page = JSON.parse(text(await client.callTool({ name: "create_page", arguments: { title: "Scratch" } })));
    const made = JSON.parse(text(await client.callTool({ name: "suggest_action", arguments: { action: "delete", page: page.id } })));
    expect(made).toEqual({ ok: true, id: expect.any(String) });
    const status = JSON.parse(text(await client.callTool({ name: "get_suggestion", arguments: { id: made.id } })));
    expect(status).toMatchObject({ status: "pending", subject: `page:${page.id}` });
  });

  it("finds the human's feedback and revises the suggestion", async () => {
    const client = await connect(services);
    const call = async (name: string, args: Record<string, unknown>) => JSON.parse(text(await client.callTool({ name, arguments: args })));
    const page = await call("create_page", { title: "Scratch" });
    const made = await call("suggest_action", { action: "rename", page: page.id, title: "Notes from the Monday meeting" });
    services.suggestions.requestChanges(services.suggestions.idsStartingWith(made.id)[0]!, "Shorter, please");

    const listed = await call("list_suggestions", { state: "changes_requested" });
    expect(listed).toEqual({
      suggestions: [{ id: made.id, action: "rename", status: "changes_requested", place: `page:${page.id}`, subject: `page:${page.id}` }],
      more: false,
    });
    expect(await call("get_suggestion", { id: made.id })).toMatchObject({ feedback: [{ text: "Shorter, please" }] });
    expect(await call("revise_suggestion", { id: made.id, title: "Monday notes", note: "Shortened" })).toEqual({ ok: true, revision: 2 });
    expect(await call("get_suggestion", { id: made.id })).toMatchObject({ status: "pending", revision: 2, note: "Shortened" });
  });

  it("returns refusals as tool errors with the API's code", async () => {
    const client = await connect(services);
    const result = await client.callTool({ name: "transition", arguments: { id: "task0001", name: "complete" } });
    expect(result.isError).toBe(true);
    expect(text(result)).toMatch(/^invalid_transition: /);
    const missing = await client.callTool({ name: "get_task", arguments: { id: "nothere" } });
    expect(text(missing)).toMatch(/^not_found: /);
    expect(structured(result)).toBeUndefined();
    expect(structured(missing)).toBeUndefined();
  });
});
