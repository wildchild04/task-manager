import { describe, expect, it } from "vitest";

import { HISTORY, seed } from "../../scripts/seed-data";
import { createInMemoryServices } from "~/composition";
import { taskOverviewView } from "../../app/lib/task-overview.server";
import { imageSize } from "~/domain/content/content.repository";
import { TASK_KINDS } from "~/domain/tasks/types";

describe("seed", () => {
  it("seeds an empty database with the pages and a project with every kind of task", async () => {
    const services = createInMemoryServices();
    expect(await seed(services)).toHaveLength(10);
    expect(services.blocks.listRootPages().map((p) => p.content[0]?.text)).toEqual(["Welcome", "Block showcase", "Long read", "Suggestions", "Code, diffs and diagrams", "Tables, callouts and images", "Mentions and tags"]);
    expect(services.suggestions.listPending().map((s) => s.action).sort()).toEqual(["delete", "insert", "insert", "insert", "replace"]);
    const tasks = services.tasks.list("seed-project");
    for (const kind of TASK_KINDS) expect(tasks.some((t) => t.kind === kind), kind).toBe(true);
    const workStates = new Set(tasks.filter((t) => t.kind === "work").map((t) => t.state));
    expect([...workStates].sort()).toEqual(["cancelled", "done", "in_progress", "todo"]);
    expect(services.library.getLibraryTree("seed-project")?.[0]?.children.length).toBeGreaterThan(0);
  });

  it("adds nothing the second time", async () => {
    const services = createInMemoryServices();
    await seed(services);
    const count = services.tasks.list("seed-project").length;
    expect(await seed(services)).toEqual([]);
    expect(services.blocks.listRootPages()).toHaveLength(7);
    expect(services.suggestions.listPending()).toHaveLength(5);
    expect(services.projects.list()).toHaveLength(2);
    expect(services.templates.list()).toHaveLength(2);
    expect(services.tasks.list("seed-project")).toHaveLength(count);
  });

  it("adds only what is missing to a database seeded before it existed", async () => {
    const services = createInMemoryServices();
    await seed(services);
    const pages = services.blocks.listRootPages().slice(0, 2);
    const older = createInMemoryServices();
    // Recreate an older database: the first two pages exist, the others and the project do not.
    older.blocks.apply(
      pages.map((p, i) => ({ op: "insert" as const, block: { id: p.id, type: "page" as const, content: p.content }, parentId: null, afterId: pages[i - 1]?.id ?? null })),
    );
    expect(await seed(older)).not.toContain("Welcome and Block showcase");
    expect(older.blocks.listRootPages()).toHaveLength(7);
    expect(older.projects.get("seed-project")).toBeDefined();
  });

  it("gives tasks a history over several days, ending at the real time", async () => {
    let time: string | undefined;
    const now = () => time ?? new Date().toISOString();
    const services = createInMemoryServices({ now });
    await seed(services, (at) => (time = at));
    expect(time).toBeUndefined();
    const lines = (taskId: string) => taskOverviewView(services, taskId)!.history.map((entry) => [entry.label, entry.actor]);
    const work = lines(HISTORY.work);
    expect(work[0]).toEqual(["Commented", "builder"]);
    expect(work.at(-1)).toEqual(["Created", "planner"]);
    // More than agents get in one go, so there's a second page to ask for.
    expect(work.length).toBeGreaterThan(10);
    expect(lines(HISTORY.chore)[0]).toEqual(["Complete", "builder"]);
    expect(lines(HISTORY.promoted)).toEqual([["Created by promotion", "You"]]);
    const times = services.tasks.events(HISTORY.work).map((event) => Date.parse(event.at));
    expect(times.at(-1)! - times[0]!).toBeGreaterThan(3 * 24 * 3_600_000);
  });

  it("adds the history to a database seeded before it existed", async () => {
    const services = createInMemoryServices();
    await seed(services);
    for (const taskId of Object.values(HISTORY)) services.tasks.delete(taskId);
    expect(await seed(services)).toEqual(["tasks with a history"]);
  });

  it("includes returned work, an overdue chore and an urgent chore for the dashboard", async () => {
    const services = createInMemoryServices();
    await seed(services);
    const dashboard = services.dashboard.getDashboard("seed-project")!;
    expect(dashboard.find((s) => s.id === "returned-work")?.count).toBe(1);
    const chores = dashboard.find((s) => s.id === "chores")!;
    expect(chores.items.filter((i) => i.urgent).length).toBeGreaterThanOrEqual(2);
  });

  it("shows the features on their demo pages", async () => {
    const services = createInMemoryServices();
    await seed(services);
    const blocks = (page: string) => services.blocks.getChildren(`seed-${page}`);
    const languages = blocks("code").flatMap((block) => (block.type === "code" ? [block.props.language] : []));
    expect(languages).toEqual(["ts", "go", "sql", "diff", "mermaid", "mermaid", "mermaid"]);
    const media = new Set(blocks("media").map((block) => block.type));
    for (const type of ["table", "callout", "image"] as const) expect(media, type).toContain(type);
    const mentions = blocks("mentions").flatMap((block) => block.content.flatMap((span) => (span.mention ? [span.mention.label ?? null] : [])));
    expect(mentions).toEqual([null, "the export work", "[Export] Markdown", null]);
    expect(services.tags.tagsOf("seed-mentions")).toEqual(["demo", "how-to"]);
    // The image is a real PNG of the size it says.
    const image = blocks("media").find((block) => block.type === "image")!;
    const stored = await services.content.get((image.props as { contentId: string }).contentId);
    expect(imageSize(stored!.bytes, "image/png")).toEqual({ width: 2400, height: 1500 });
  });
});
