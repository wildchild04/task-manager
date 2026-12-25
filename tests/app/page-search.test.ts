import { beforeEach, describe, expect, it } from "vitest";

import { allPages, globalSearch, searchPages, workspacePageTree } from "../../app/lib/page-search.server";
import { type AppServices, createInMemoryServices } from "~/composition";

describe("page search", () => {
  let services: AppServices;

  beforeEach(() => {
    services = createInMemoryServices();
    services.projects.create({ id: "P", title: "Taskhub" });
    const library = services.projects.get("P")!.libraryRootId;
    services.blocks.apply([
      { op: "insert", block: { id: "arch", type: "page", content: [{ text: "Architecture" }] }, parentId: library },
      { op: "insert", block: { id: "auth", type: "page", content: [{ text: "Auth design" }] }, parentId: "arch" },
      { op: "insert", block: { id: "wp", type: "page", content: [{ text: "Welcome" }] }, parentId: null },
      { op: "insert", block: { id: "tog", type: "toggle", content: [{ text: "More" }] }, parentId: "wp" },
      { op: "insert", block: { id: "sub", type: "page", content: [{ text: "Search notes" }] }, parentId: "tog" },
    ]);
    services.tasks.create({ id: "W", projectId: "P", kind: "work", title: "Architecture review" });
  });

  it("lists workspace pages, project homes and library documents at any depth, with their place, but not task bodies", () => {
    expect(allPages(services)).toEqual([
      { id: "wp", title: "Welcome", place: "Pages", href: "/pages/wp" },
      { id: "sub", title: "Search notes", place: "Pages › Welcome", href: "/pages/sub" },
      { id: services.projects.get("P")!.homePageId, title: "Taskhub", place: "Project", href: "/projects/P" },
      { id: "arch", title: "Architecture", place: "Taskhub", href: "/pages/arch" },
      { id: "auth", title: "Auth design", place: "Taskhub › Architecture", href: "/pages/auth" },
    ]);
  });

  it("builds the workspace page tree with pages nested anywhere in their parent, in reading order", () => {
    services.blocks.apply([
      { op: "insert", block: { id: "deep", type: "page", content: [{ text: "Deep" }] }, parentId: "sub" },
      { op: "insert", block: { id: "top", type: "page", content: [{ text: "Top note" }] }, parentId: "wp" },
    ]);
    expect(workspacePageTree(services)).toEqual([
      {
        id: "wp",
        title: "Welcome",
        children: [
          { id: "top", title: "Top note", children: [] },
          { id: "sub", title: "Search notes", children: [{ id: "deep", title: "Deep", children: [] }] },
        ],
      },
    ]);
  });

  it("matches anywhere in the title, ignoring case, earliest match first", () => {
    const task = services.tasks.get("W")!;
    expect(searchPages(services, "ar").map((p) => p.href)).toEqual(["/pages/arch", "/tasks/W", "/pages/sub"]);
    expect(searchPages(services, "DESIGN").map((p) => p.id)).toEqual(["auth"]);
    expect(searchPages(services, "")).toHaveLength(6);
    expect(searchPages(services, "review")).toEqual([
      { id: task.bodyPageId, title: "Architecture review", place: "Task · work · Taskhub", href: "/tasks/W" },
    ]);
    expect(searchPages(services, "", 2)).toHaveLength(2);
  });

  it("searches route IDs by prefix before title matches, without changing mention IDs", () => {
    services.projects.create({ id: "abcd-project", title: "Another project" });
    services.tasks.create({ id: "abcd-task", projectId: "P", kind: "work", title: "Review" });
    services.blocks.apply([
      { op: "insert", block: { id: "abcd", type: "page", content: [{ text: "Exact" }] }, parentId: null },
      { op: "insert", block: { id: "other", type: "page", content: [{ text: "ABCD in title" }] }, parentId: null },
    ]);
    const results = globalSearch(services, "AbCd");
    expect(results.map((r) => r.href)).toEqual(["/pages/abcd", "/projects/abcd-project", "/tasks/abcd-task", "/pages/other"]);
    expect(results.slice(0, 3).map((r) => r.matchedId)).toEqual(["abcd", "abcd-project", "abcd-task"]);
    expect(results[3]!.matchedId).toBeUndefined();
    expect(globalSearch(services, "bcd-task")).toEqual([]);
    expect(globalSearch(services, "abc").map((r) => r.href)).toEqual(["/pages/other"]);
    expect(globalSearch(services, "   ")).toEqual([]);
    expect(globalSearch(services, "taskhub").map((r) => r.href)).toContain("/projects/P");
    expect(searchPages(services, "Review")[0]!.id).toBe(services.tasks.get("abcd-task")!.bodyPageId);
  });

  it("finds pages, tasks and projects by the start of a tag, after title matches", () => {
    services.blocks.apply([{ op: "insert", block: { id: "run", type: "page", content: [{ text: "Alarms today" }] }, parentId: null }]);
    services.tags.change("wp", { add: ["alarms-old"] });
    services.tags.change("auth", { add: ["alarms"] });
    expect(globalSearch(services, "Alarms").map((r) => [r.href, r.matchedTag])).toEqual([
      ["/pages/run", undefined],
      ["/pages/auth", "alarms"],
      ["/pages/wp", "alarms-old"],
    ]);
    expect(globalSearch(services, "larms-old")).toEqual([]);
    // A task's kind counts as a tag, and a project's pages have its name.
    expect(globalSearch(services, "work").map((r) => [r.href, r.matchedTag])).toEqual([["/tasks/W", "work"]]);
    expect(globalSearch(services, "taskhub").map((r) => r.href)).toEqual(["/projects/P", "/pages/arch", "/tasks/W", "/pages/auth"]);
  });

  it("limits results to 20 and ranks title matches by earliest position", () => {
    for (let i = 0; i < 25; i++) {
      services.blocks.apply([{ op: "insert", block: { id: `page-${i}`, type: "page", content: [{ text: `Needle ${i}` }] }, parentId: null }]);
    }
    expect(globalSearch(services, "needle")).toHaveLength(20);
    expect(globalSearch(services, "arch").map((r) => r.href).slice(0, 2)).toEqual(["/pages/arch", "/tasks/W"]);
  });
});
