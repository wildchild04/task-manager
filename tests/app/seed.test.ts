import { describe, expect, it } from "vitest";

import { seed } from "../../scripts/seed-data";
import { createInMemoryServices } from "~/composition";
import { TASK_KINDS } from "~/domain/tasks/types";

describe("seed", () => {
  it("seeds an empty database with the pages and a project with every kind of task", () => {
    const services = createInMemoryServices();
    expect(seed(services)).toEqual({ pages: true, reading: true, suggestions: true, project: true });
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
    expect(seed(services)).toEqual({ pages: false, reading: false, suggestions: false, project: false });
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
    expect(seed(older)).toEqual({ pages: false, reading: true, suggestions: true, project: true });
    expect(older.blocks.listRootPages()).toHaveLength(4);
    expect(older.projects.get("seed-project")).toBeDefined();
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
