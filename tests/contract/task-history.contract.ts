import { beforeEach, describe, expect, it } from "vitest";

import type { AppServices, ServiceOptions } from "~/composition";
import type { Actor } from "~/domain/tasks/types";

const builder: Actor = { kind: "agent", name: "builder" };
const para = (id: string, text: string) => ({ id, type: "paragraph" as const, content: [{ text }] });

export function taskHistoryContract(name: string, factory: (options: ServiceOptions) => AppServices) {
  describe(`${name}: task events`, () => {
    let services: AppServices;
    let minute: number;

    beforeEach(() => {
      minute = 0;
      services = factory({ now: () => new Date(Date.UTC(2026, 9, 14, 8, minute)).toISOString(), timeZone: "UTC" });
      services.projects.create({ id: "P", title: "Project" });
      services.tasks.create({ id: "W", projectId: "P", kind: "work", title: "Work" });
    });

    const body = (taskId = "W") => services.tasks.get(taskId)!.bodyPageId;
    const events = (taskId = "W") => services.tasks.events(taskId).map((e) => [e.type, e.actor.kind === "agent" ? e.actor.name : "human", e.detail]);
    const since = (count: number, taskId = "W") => events(taskId).slice(count);
    const write = (id: string, text: string, actor?: Actor) =>
      services.tasks.editBody("W", [{ op: "insert", block: para(id, text), parentId: body() }], actor);

    it("records who created a task, also when a transition did", () => {
      services.tasks.create({ id: "E", projectId: "P", kind: "exploration", title: "Idea", actor: builder });
      services.tasks.transition("E", "promote", { input: { workId: "W2", title: "Do it" } });
      expect(events()).toEqual([["created", "human", null]]);
      expect(events("E")).toEqual([["created", "builder", null]]);
      expect(events("W2")).toEqual([["created", "human", "promote"]]);
    });

    it("keeps edits by the same actor within 10 minutes as one, at the last one's time", () => {
      write("a", "One");
      minute = 9;
      write("b", "Two");
      minute = 18;
      write("c", "Three");
      expect(since(1)).toEqual([["description_edited", "human", null]]);
      expect(services.tasks.events("W").at(-1)!.at).toBe("2026-10-14T08:18:00.000Z");
      write("d", "Four", builder);
      minute = 28;
      write("e", "Five", builder);
      expect(since(1).map(([, actor]) => actor)).toEqual(["human", "builder", "builder"]);
    });

    it("keeps edits before and after a transition apart", () => {
      write("a", "One");
      minute = 1;
      services.tasks.transition("W", "start");
      minute = 2;
      write("b", "Two");
      expect(since(1)).toHaveLength(2);
    });

    it("tells a rename from an edit, with the latest title", () => {
      const rename = (text: string) => services.tasks.editBody("W", [{ op: "update", id: body(), content: [{ text }] }]);
      rename("Wor");
      rename("Work, renamed");
      rename("Work, renamed");
      expect(since(1)).toEqual([["renamed", "human", "Work, renamed"]]);
    });

    it("records comments and findings, but not the comment a return posts", () => {
      services.comments.add({ id: "C", taskId: "W", author: builder, blocks: [para("p", "Hi")] });
      services.comments.edit("C", [{ op: "update", id: "p", content: [{ text: "Hello" }] }]);
      services.comments.delete("C");
      services.tasks.transition("W", "start");
      services.tasks.transition("W", "return", { input: { reason: "Blocked" } });
      expect(services.comments.list("W")).toHaveLength(1);
      expect(since(1)).toEqual([["comment_added", "builder", null], ["comment_edited", "human", null], ["comment_deleted", "human", null]]);

      services.tasks.create({ id: "E", projectId: "P", kind: "exploration", title: "Idea" });
      services.comments.add({ id: "F", taskId: "E", kind: "finding", author: builder, blocks: [para("f", "Found")] });
      services.comments.replace("F", [para("g", "Found more")], builder);
      expect(since(1, "E")).toEqual([["finding_added", "builder", null], ["finding_edited", "builder", null]]);
    });

    it("records references, tags, urgency and schedule, only when they change", () => {
      services.tasks.create({ id: "C", projectId: "P", kind: "chore", title: "Chore" });
      services.tasks.addReference("C", { kind: "task", id: "W" });
      services.tasks.removeReference("C", { kind: "task", id: "W" });
      services.tags.change(body("C"), { add: ["ops", "infra"] }, builder);
      services.tags.change(body("C"), { add: ["ops"], remove: ["never there"] });
      services.chores.setUrgency("C", "urgent");
      services.chores.setUrgency("C", "urgent");
      const schedule = { type: "time" as const, time: "09:00" };
      services.chores.setSchedule("C", schedule);
      services.chores.setSchedule("C", null);
      services.chores.setSchedule("C", null);
      expect(since(1, "C")).toEqual([
        ["reference_added", "human", "task"],
        ["reference_removed", "human", "task"],
        ["tags_changed", "builder", expect.stringMatching(/^added (ops, infra|infra, ops)$/)],
        ["urgency_set", "human", "urgent"],
        ["schedule_set", "human", JSON.stringify(schedule)],
        ["schedule_removed", "human", null],
      ]);
    });

    it("records what happened to suggestions, and what approving one changed", () => {
      const author = "builder";
      services.suggestions.suggest({ id: "S", pageId: body(), action: "insert", blocks: [para("s", "More")], author });
      services.suggestions.requestChanges("S", "Shorter, please");
      services.suggestions.revise({ id: "S", author, note: "Done" });
      services.suggestions.approve("S");
      services.suggestions.reopen("S");
      services.suggestions.reject("S");
      const added = "an addition to the description";
      expect(since(1)).toEqual([
        ["suggestion_made", "builder", added],
        ["suggestion_feedback", "human", "Shorter, please"],
        ["suggestion_revised", "builder", added],
        ["suggestion_approved", "human", added],
        ["suggestion_reopened", "human", added],
        ["suggestion_rejected", "human", added],
      ]);
      services.suggestions.suggestAction({ id: "R", subject: { kind: "task", id: "W" }, payload: { action: "rename", title: "Better" }, author });
      services.suggestions.approve("R");
      expect(since(7)).toEqual([
        ["suggestion_made", "builder", "rename it to “Better”"],
        ["renamed", "human", "Better"],
        ["suggestion_approved", "human", "rename it to “Better”"],
      ]);
    });

    it("records nothing for a refused change, nor for pages that aren't tasks", () => {
      expect(() => services.tasks.editBody("W", [{ op: "delete", id: "missing" }])).toThrow();
      expect(() => services.tasks.addReference("W", { kind: "task", id: "W" })).toThrow();
      expect(events()).toHaveLength(1);
      const { homePageId } = services.projects.get("P")!;
      services.suggestions.suggest({ id: "S", pageId: homePageId, action: "insert", blocks: [para("s", "More")], author: "builder" });
      services.suggestions.approve("S");
      expect(events()).toHaveLength(1);
    });

    it("goes with its task, also when a suggestion deletes it", () => {
      write("a", "One");
      services.suggestions.suggestAction({ id: "D", subject: { kind: "task", id: "W" }, payload: { action: "delete" }, author: "builder" });
      services.suggestions.approve("D");
      expect(services.tasks.get("W")).toBeUndefined();
      expect(events()).toEqual([]);
    });
  });
}
