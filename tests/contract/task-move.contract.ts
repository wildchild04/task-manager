import { beforeEach, describe, expect, it } from "vitest";

import type { AppServices, ServiceOptions } from "~/composition";
import { TaskError } from "~/domain/tasks/errors";

export function taskMoveContract(name: string, factory: (options: ServiceOptions) => AppServices) {
  describe(`${name}: moving tasks`, () => {
    let services: AppServices;
    let minute: number;
    const at = (m: number) => new Date(Date.UTC(2026, 9, 14, 8, m)).toISOString();
    const projectOf = (id: string) => services.tasks.get(id)!.projectId;
    const tagsOf = (id: string) => services.tags.tagsOf(services.tasks.get(id)!.bodyPageId);

    beforeEach(() => {
      minute = 0;
      services = factory({ now: () => at(minute), timeZone: "UTC" });
      services.projects.create({ id: "A", title: "Alpha" });
      services.projects.create({ id: "B", title: "Beta" });
      services.tasks.create({ id: "W", projectId: "A", kind: "work", title: "Work" });
    });

    it("moves a task with everything it has, and records it", () => {
      services.comments.add({ id: "C", taskId: "W", blocks: [{ id: "p", type: "paragraph", content: [{ text: "Hi" }] }] });
      services.tasks.create({ id: "R", projectId: "A", kind: "work", title: "Refers" });
      services.tasks.addReference("R", { kind: "task", id: "W" });
      services.tasks.transition("W", "start", { actor: { kind: "agent", name: "builder" } });
      minute = 5;
      expect(services.tasks.move("W", "B")).toMatchObject({ id: "W", projectId: "B", state: "in_progress", title: "Work", updatedAt: at(5) });
      expect(services.tasks.list("A").map((t) => t.id)).toEqual(["R"]);
      expect(services.tasks.list("B").map((t) => t.id)).toEqual(["W"]);
      expect(services.comments.list("W")).toHaveLength(1);
      expect(services.tasks.holder("W")).toBe("builder");
      expect(services.tasks.relations("R")[0]!.target).toMatchObject({ status: "ok", title: "Work" });
      expect(services.tasks.events("W").at(-1)).toMatchObject({ type: "moved", detail: "Beta", targetId: "B", actor: { kind: "human" } });
    });

    it("takes the whole lineage along, from any task in it", () => {
      services.tasks.create({ id: "E", projectId: "A", kind: "exploration", title: "Idea" });
      services.tasks.transition("E", "promote", { input: { workId: "W1", title: "Do it" } });
      services.tasks.transition("W1", "start");
      services.tasks.transition("W1", "complete");
      services.tasks.create({ id: "U", projectId: "A", kind: "update", title: "More", iteratesOn: "W1" });
      expect(services.tasks.movesWith("W1").map((t) => t.id).sort()).toEqual(["E", "U"]);
      minute = 5;
      services.tasks.move("W1", "B");
      expect(["E", "W1", "U"].map(projectOf)).toEqual(["B", "B", "B"]);
      expect(projectOf("W")).toBe("A");
      expect(services.tasks.get("E")!.updatedAt).toBe(at(0));
      expect(services.tasks.events("U").at(-1)!.type).toBe("moved");
    });

    it("takes a chore's whole series along, and the next one follows", () => {
      const attributes = { schedule: { type: "interval", amount: 1, unit: "days" } };
      services.tasks.create({ id: "C1", projectId: "A", kind: "chore", title: "Water", attributes });
      services.tasks.create({ id: "C9", projectId: "A", kind: "chore", title: "Other", attributes });
      services.tasks.transition("C1", "complete", { input: { next: true } });
      const second = services.chores.series("C1").at(-1)!.id;
      services.tasks.move(second, "B");
      services.tasks.transition(second, "complete", { input: { next: true } });
      expect(services.chores.series("C1").map((t) => t.projectId)).toEqual(["B", "B", "B"]);
      expect(projectOf("C9")).toBe("A");
    });

    it("swaps the project's tag, unless it had been taken off", () => {
      const pageOf = (id: string) => services.tasks.get(id)!.bodyPageId;
      services.tags.change(pageOf("W"), { add: ["infra"] });
      services.tasks.move("W", "B");
      expect(tagsOf("W")).toEqual(["beta", "infra"]);
      services.tags.change(pageOf("W"), { remove: ["beta"] });
      services.tasks.move("W", "A");
      expect(tagsOf("W")).toEqual(["infra"]);
    });

    it("refuses an unknown project and the one it's in", () => {
      const code = (run: () => unknown) => {
        try {
          run();
        } catch (error) {
          return (error as TaskError).code;
        }
      };
      expect(code(() => services.tasks.move("W", "nope"))).toBe("not_found");
      expect(code(() => services.tasks.move("W", "A"))).toBe("validation");
      expect(services.tasks.events("W")).toHaveLength(1);
    });
  });
}
