import { beforeEach, describe, expect, it } from "vitest";

import type { AppServices } from "~/composition";
import type { Operation } from "~/domain/blocks/types";
import { KIND_TAGS, TagError } from "~/domain/tags/tags";

import type { ServicesFactory } from "./project.contract";

export function tagContract(name: string, factory: ServicesFactory) {
  describe(`${name}: page tags contract`, () => {
    let services: AppServices;

    beforeEach(() => {
      services = factory();
      services.blocks.apply([page("a"), page("b")]);
    });

    const page = (id: string, parentId: string | null = null): Operation => ({
      op: "insert",
      block: { id, type: "page", content: [{ text: id }] },
      parentId,
    });
    const add = (pageId: string, ...tags: string[]) => services.tags.change(pageId, { add: tags });
    const refusal = (run: () => unknown) => {
      try {
        run();
      } catch (error) {
        expect(error).toBeInstanceOf(TagError);
        return (error as TagError).code;
      }
      throw new Error("Expected a refusal");
    };

    it("stores tags normalised, once each, and lists them alphabetically", () => {
      expect(add("a", "  On   Call ", "on call", "alarms")).toEqual(["alarms", "on call"]);
      expect(services.tags.change("a", { remove: ["ALARMS", "never there"] })).toEqual(["on call"]);
      expect(services.tags.byPage()).toEqual(new Map([["a", ["on call"]]]));
    });

    it("refuses empty tags, commas and more than 60 characters, changing nothing", () => {
      add("a", "kept");
      for (const bad of [" ", "a,b", "x".repeat(61)]) {
        expect(refusal(() => services.tags.change("a", { add: ["fine", bad], remove: ["kept"] }))).toBe("validation");
      }
      expect(services.tags.tagsOf("a")).toEqual(["kept"]);
      expect(add("a", "x".repeat(60))).toHaveLength(2);
    });

    it("refuses what isn't a page people open", () => {
      const project = services.projects.create({ id: "P", title: "Garden" });
      services.blocks.apply([{ op: "insert", block: { id: "text", type: "paragraph" }, parentId: "a" }]);
      for (const id of ["nope", "text", project.libraryRootId]) expect(refusal(() => add(id, "x"))).toBe("not_found");
      expect(add(project.homePageId, "x")).toEqual(["garden", "x"]);
    });

    it("keeps one document kind per page", () => {
      add("a", "runbook", "alarms");
      expect(add("a", "how-to")).toEqual(["alarms", "how-to"]);
      expect(add("a", "design", "notes")).toEqual(["alarms", "notes"]);
    });

    it("gives a task's description its task's kind instead", () => {
      services.projects.create({ id: "P", title: "Garden" });
      const task = services.tasks.create({ id: "T", projectId: "P", kind: "chore", title: "Water" });
      expect(services.tags.taskKindOf(task.bodyPageId)).toBe("chore");
      expect(services.tags.taskKindOf("a")).toBeUndefined();
      expect(refusal(() => add(task.bodyPageId, "runbook"))).toBe("validation");
      expect(services.tags.tagsOf(task.bodyPageId)).toEqual(["garden"]);
      expect(services.tags.suggestionsFor(task.bodyPageId)).toEqual([]);
    });

    it("tags what's created in a project with its name, as an ordinary tag", () => {
      const project = services.projects.create({ id: "P", title: " My  Garden" });
      const task = services.tasks.create({ id: "T", projectId: "P", kind: "work", title: "Dig" });
      services.blocks.apply([page("doc", project.libraryRootId), page("nested", "doc"), page("sub", project.homePageId), page("deep", "a")]);
      for (const id of [project.homePageId, task.bodyPageId, "doc", "nested", "sub"]) expect(services.tags.tagsOf(id)).toEqual(["my garden"]);
      expect(services.tags.tagsOf("deep")).toEqual([]);
      expect(services.tags.tagsOf(project.libraryRootId)).toEqual([]);

      services.tags.change("doc", { remove: ["my garden"] });
      services.blocks.apply([{ op: "update", id: "doc", content: [{ text: "Renamed" }] }]);
      expect(services.tags.tagsOf("doc")).toEqual([]);
    });

    it("adds no tag for a project whose title can't be one", () => {
      const long = services.projects.create({ id: "P", title: "Plants, trees" });
      expect(services.tags.tagsOf(long.homePageId)).toEqual([]);
    });

    it("drops the tags of deleted pages, tasks and projects", () => {
      services.blocks.apply([page("inner", "a")]);
      add("a", "outer-only");
      add("inner", "inner-only");
      add("b", "kept");
      services.blocks.apply([{ op: "delete", id: "a" }]);
      expect(services.tags.byPage()).toEqual(new Map([["b", ["kept"]]]));

      services.projects.create({ id: "P", title: "Garden" });
      services.tasks.create({ id: "T", projectId: "P", kind: "work", title: "Dig" });
      services.projects.delete("P");
      expect(services.tags.byPage()).toEqual(new Map([["b", ["kept"]]]));
    });

    it("suggests the kinds, then projects and tags in use, without the page's own", () => {
      services.projects.create({ id: "P", title: "Garden" });
      add("a", "zebra", "alarms", "runbook");
      expect(services.tags.suggestionsFor("b")).toEqual([...KIND_TAGS, "alarms", "garden", "zebra"]);
      expect(services.tags.suggestionsFor("a")).toEqual([...KIND_TAGS.filter((tag) => tag !== "runbook"), "garden"]);
    });

    it("advances the change feed once per change, so other tabs follow", () => {
      const before = services.changes.current;
      add("a", "alarms", "design");
      expect(services.changes.current).toBe(before + 1);
      services.blocks.apply([page("c")]);
      expect(services.changes.current).toBe(before + 2);
    });
  });
}
