import { describe, expect, it } from "vitest";

import { HISTORY, seed } from "../../scripts/seed-data";
import { createInMemoryServices } from "~/composition";
import { taskOverviewView } from "../../app/lib/task-overview.server";
import { TASK_KINDS } from "~/domain/tasks/types";

describe("seed", () => {
  it("seeds an empty database with the pages and a project with every kind of task", () => {
    const services = createInMemoryServices();
    expect(seed(services)).toEqual({ pages: true, reading: true, suggestions: true, project: true, history: true });
    expect(services.blocks.listRootPages().map((p) => p.content[0]?.text)).toEqual(["Welcome", "Block showcase", "Long read", "Suggestions"]);
    expect(services.suggestions.listPending().map((s) => s.action).sort()).toEqual(["delete", "insert", "insert", "insert", "replace"]);
    const tasks = services.tasks.list("seed-project");
    for (const kind of TASK_KINDS) expect(tasks.some((t) => t.kind === kind), kind).toBe(true);
    const workStates = new Set(tasks.filter((t) => t.kind === "work").map((t) => t.state));
    expect([...workStates].sort()).toEqual(["cancelled", "done", "in_progress", "todo"]);
    expect(services.library.getLibraryTree("seed-project")?.[0]?.children.length).toBeGreaterThan(0);
  });

  it("adds nothing the second time", () => {
    const services = createInMemoryServices();
    seed(services);
    const count = services.tasks.list("seed-project").length;
    expect(seed(services)).toEqual({ pages: false, reading: false, suggestions: false, project: false, history: false });
    expect(services.blocks.listRootPages()).toHaveLength(4);
    expect(services.suggestions.listPending()).toHaveLength(5);
    expect(services.projects.list()).toHaveLength(1);
    expect(services.tasks.list("seed-project")).toHaveLength(count);
  });

  it("adds only what is missing to a database seeded before it existed", () => {
    const services = createInMemoryServices();
    seed(services);
    const pages = services.blocks.listRootPages().slice(0, 2);
    const older = createInMemoryServices();
    // Recreate an older database: the first two pages exist, the others and the project do not.
    older.blocks.apply(
      pages.map((p, i) => ({ op: "insert" as const, block: { id: p.id, type: "page" as const, content: p.content }, parentId: null, afterId: pages[i - 1]?.id ?? null })),
    );
    expect(seed(older)).toEqual({ pages: false, reading: true, suggestions: true, project: true, history: true });
    expect(older.blocks.listRootPages()).toHaveLength(4);
    expect(older.projects.get("seed-project")).toBeDefined();
  });

  it("gives tasks a history over several days, ending at the real time", () => {
    let time: string | undefined;
    const now = () => time ?? new Date().toISOString();
    const services = createInMemoryServices({ now });
    seed(services, (at) => (time = at));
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

  it("adds the history to a database seeded before it existed", () => {
    const services = createInMemoryServices();
    seed(services);
    for (const taskId of Object.values(HISTORY)) services.tasks.delete(taskId);
    expect(seed(services)).toEqual({ pages: false, reading: false, suggestions: false, project: false, history: true });
  });

  it("includes returned work, an overdue chore and an urgent chore for the dashboard", () => {
    const services = createInMemoryServices();
    seed(services);
    const dashboard = services.dashboard.getDashboard("seed-project")!;
    expect(dashboard.find((s) => s.id === "returned-work")?.count).toBe(1);
    const chores = dashboard.find((s) => s.id === "chores")!;
    expect(chores.items.filter((i) => i.urgent).length).toBeGreaterThanOrEqual(2);
  });
});
