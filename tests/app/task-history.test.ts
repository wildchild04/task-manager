import Database from "better-sqlite3";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";

import { type AppServices, createInMemoryServices, createServices } from "~/composition";

import { listHistory } from "../../app/lib/agent/functions.server";
import { taskOverviewView } from "../../app/lib/task-overview.server";

describe("a task's history", () => {
  let services: AppServices;
  let minute: number;
  const builder = { kind: "agent", name: "builder" } as const;
  const comment = (id: string, text: string) =>
    services.comments.add({ id, taskId: "chore001", author: builder, blocks: [{ id: `${id}-p`, type: "paragraph", content: [{ text }] }] });
  const lines = (id = "chore001") => taskOverviewView(services, id)!.history.map((e) => [e.label, e.actor, e.note]);

  beforeEach(() => {
    minute = 0;
    services = createInMemoryServices({ now: () => new Date(Date.UTC(2026, 9, 14, 8, minute)).toISOString(), timeZone: "UTC" });
    services.projects.create({ id: "P", title: "Project" });
    services.tasks.create({ id: "work0001", projectId: "P", kind: "work", title: "Search" });
    services.tasks.create({ id: "chore001", projectId: "P", kind: "chore", title: "Backups", actor: builder });
  });

  it("puts every kind of entry in words, newest first", () => {
    minute = 1;
    services.tasks.addReference("chore001", { kind: "task", id: "work0001" });
    minute = 2;
    services.chores.setSchedule("chore001", { type: "time", time: "09:00" });
    minute = 3;
    comment("c1", `Done on staging ${"x".repeat(200)}`);
    minute = 4;
    services.tasks.transition("chore001", "complete", { input: { next: true } });
    expect(lines()).toEqual([
      ["Complete", "You", undefined],
      ["Commented", "builder", expect.stringMatching(/^Done on staging x+…$/)],
      ["Set the schedule", "You", "At 09:00"],
      ["Added a reference", "You", "Search"],
      ["Created", "builder", undefined],
    ]);
    const next = services.tasks.list("P", { kind: "chore", state: "todo" })[0]!;
    expect(lines(next.id)).toEqual([["Created as the next occurrence", "You", undefined]]);
  });

  it("shows what approving did before the approval, though both happen at once", () => {
    services.suggestions.suggestAction({ id: "S", subject: { kind: "task", id: "work0001" }, payload: { action: "transition", name: "cancel" }, author: "builder" });
    minute = 1;
    services.suggestions.approve("S");
    expect(lines("work0001").map(([label]) => label)).toEqual(["Approved the suggestion: cancel it", "Cancel", "Suggested: cancel it", "Created"]);
  });

  it("doesn't repeat a deleted comment or a deleted task's title", () => {
    comment("c1", "Secret");
    services.comments.delete("c1");
    services.tasks.addReference("chore001", { kind: "task", id: "work0001" });
    services.tasks.delete("work0001");
    expect(lines().map(([label, , note]) => [label, note])).toEqual([
      ["Added a reference", "Something deleted since"],
      ["Deleted a comment", undefined],
      ["Commented", undefined],
      ["Created", undefined],
    ]);
  });

  it("pages for agents", () => {
    minute = 1;
    services.tasks.transition("work0001", "start", { actor: builder });
    const first = listHistory(services, "work0001", { limit: 1 });
    expect(first).toMatchObject({
      entries: [{ type: "transition", label: "Start", from: "todo", to: "in_progress", actor: "builder", at: "2026-10-14T08:01:00.000Z" }],
      more: true,
    });
    const second = listHistory(services, "work0001", { limit: 1, cursor: first.cursor });
    expect(second).toMatchObject({ entries: [{ type: "event", label: "Created", actor: "human" }], more: false });
  });

  it("shows when a task from before events was created, without saying by whom", () => {
    const dir = mkdtempSync(join(tmpdir(), "history-"));
    try {
      const path = join(dir, "app.sqlite");
      const stored = createServices(path, { now: () => "2026-10-14T08:00:00.000Z", timeZone: "UTC" });
      stored.projects.create({ id: "P", title: "Project" });
      stored.tasks.create({ id: "old00001", projectId: "P", kind: "work", title: "Old" });
      const db = new Database(path);
      db.exec("DELETE FROM task_events");
      db.close();
      expect(taskOverviewView(stored, "old00001")!.history).toEqual([{ id: "created", label: "Created", at: "14 Oct 2026, 08:00" }]);
      expect(listHistory(stored, "old00001", {}).entries).toEqual([{ id: "created", type: "event", label: "Created", at: "2026-10-14T08:00:00.000Z" }]);
      stored.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
