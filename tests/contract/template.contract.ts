import { beforeEach, describe, expect, it } from "vitest";

import type { AppServices } from "~/composition";
import type { NewBlock, Operation, TreeNode } from "~/domain/blocks/types";
import { withPrefix } from "~/domain/templates/template.service";
import { TemplateError } from "~/domain/templates/types";

import type { ServicesFactory } from "./project.contract";

export function templateContract(name: string, factory: ServicesFactory) {
  describe(`${name}: templates contract`, () => {
    let services: AppServices;

    beforeEach(() => {
      services = factory();
      services.projects.create({ id: "P", title: "Taskhub" });
    });

    const refusal = (run: () => unknown) => {
      try {
        run();
      } catch (error) {
        expect(error).toBeInstanceOf(TemplateError);
        return [(error as TemplateError).code, (error as TemplateError).field];
      }
      throw new Error("Expected a refusal");
    };
    const paragraph = (id: string, text: string): NewBlock => ({ id, type: "paragraph", content: [{ text }] });
    const insert = (block: NewBlock, parentId: string, afterId: string | null = null): Operation => ({ op: "insert", block, parentId, afterId });
    /** A work template whose body has a list item with a paragraph nested in it, then a reference. */
    const bug = () => {
      const template = services.templates.create("bug", { name: "Bug", appliesTo: "work", titlePrefix: "[bug] " });
      services.blocks.apply([
        insert({ id: "steps", type: "bulleted_list_item", content: [{ text: "Steps" }] }, template.bodyPageId),
        insert(paragraph("nested", "First"), "steps"),
        insert({ id: "ref", type: "reference", props: { targetId: "steps" } }, template.bodyPageId, "steps"),
      ]);
      return template;
    };
    const outline = (nodes?: readonly TreeNode[] | null): unknown[] =>
      (nodes ?? []).map(({ block, children }) => [block.type, block.content[0]?.text ?? block.props, outline(children)]);
    const body = (pageId: string) => outline(services.blocks.loadTree(pageId)?.children);
    const BUG_BODY = [
      ["bulleted_list_item", "Steps", [["paragraph", "First", []]]],
      ["reference", { targetId: "steps" }, []],
    ];
    const work = (id: string, title: string, templateId?: string) =>
      services.tasks.create({ id, projectId: "P", kind: "work", title, templateId });

    it("lists templates by what they apply to, then by name", () => {
      for (const [name, appliesTo] of [["Runbook", "page"], ["feature", "work"], ["Bug", "work"], ["Spike", "exploration"]] as const) {
        services.templates.create(name, { name, appliesTo });
      }
      expect(services.templates.list().map((t) => t.name)).toEqual(["Spike", "Bug", "feature", "Runbook"]);
      expect(services.templates.list("work").map((t) => t.name)).toEqual(["Bug", "feature"]);
    });

    it("keeps names unique, ignoring case, among those for the same thing", () => {
      services.templates.create("a", { name: "  Bug   report ", appliesTo: "work", titlePrefix: "  " });
      expect(services.templates.get("a")).toMatchObject({ name: "Bug report", titlePrefix: null });
      expect(refusal(() => services.templates.create("b", { name: "bug report", appliesTo: "work" }))).toEqual(["validation", "name"]);
      services.templates.create("b", { name: "bug report", appliesTo: "chore" });
      expect(refusal(() => services.templates.update("b", { name: "Bug report", appliesTo: "work" }))).toEqual(["validation", "name"]);
      expect(services.templates.update("a", { name: "BUG REPORT", appliesTo: "work" }).name).toBe("BUG REPORT");
    });

    it("refuses invalid fields and unknown templates, storing nothing", () => {
      const create = (input: { name: string; appliesTo: string; titlePrefix?: string }) => refusal(() => services.templates.create("a", input));
      expect(create({ name: " ", appliesTo: "work" })).toEqual(["validation", "name"]);
      expect(create({ name: "x".repeat(101), appliesTo: "work" })).toEqual(["validation", "name"]);
      expect(create({ name: "Bug", appliesTo: "ticket" })).toEqual(["validation", "appliesTo"]);
      expect(create({ name: "Bug", appliesTo: "work", titlePrefix: "x".repeat(51) })).toEqual(["validation", "titlePrefix"]);
      expect(services.templates.list()).toEqual([]);
      expect(refusal(() => services.templates.delete("a"))).toEqual(["not_found", "template"]);
    });

    it("protects the body, which is no workspace page and takes no tags", () => {
      const { bodyPageId } = bug();
      expect(() => services.blocks.apply([{ op: "delete", id: bodyPageId }])).toThrow();
      expect(body(bodyPageId)).toEqual(BUG_BODY);
      expect(services.blocks.listRootPages()).toEqual([]);
      expect(services.tags.taggable(bodyPageId)).toBe(false);
    });

    it("starts a task with the prefix and a copy of the body, with its own block IDs", () => {
      const { bodyPageId } = bug();
      const task = work("t", "Login fails", "bug");
      expect(task.title).toBe("[bug] Login fails");
      expect(body(task.bodyPageId)).toEqual(BUG_BODY);
      const ids = (pageId: string) => services.blocks.getChildren(pageId).map((block) => block.id);
      expect(ids(task.bodyPageId)).not.toEqual(ids(bodyPageId));
      expect(services.tags.tagsOf(task.bodyPageId)).toEqual(["taskhub"]);
    });

    it("leaves what was created alone when the template changes or goes", () => {
      const { bodyPageId } = bug();
      const before = work("before", "One", "bug");
      services.blocks.apply([{ op: "delete", id: "ref" }, { op: "update", id: "steps", content: [{ text: "Changed" }] }]);
      expect(body(before.bodyPageId)).toEqual(BUG_BODY);
      const after = work("after", "Two", "bug");
      expect(body(after.bodyPageId)).toEqual([["bulleted_list_item", "Changed", [["paragraph", "First", []]]]]);

      services.templates.delete("bug");
      expect(services.blocks.getBlock(bodyPageId)).toBeUndefined();
      expect(services.tasks.get("before")!.title).toBe("[bug] One");
      expect(body(before.bodyPageId)).toEqual(BUG_BODY);
    });

    it("refuses a template for something else, or one that's gone, creating nothing", () => {
      bug();
      const chore = () => services.tasks.create({ id: "t", projectId: "P", kind: "chore", title: "Tidy", templateId: "bug" });
      expect(refusal(chore)).toEqual(["validation", "template"]);
      expect(chore).toThrow('The template "Bug" applies to work tasks');
      expect(refusal(() => work("t", "One", "gone"))).toEqual(["not_found", "template"]);
      expect(refusal(() => services.templates.createPage({ id: "page", title: "Page", parentId: null, templateId: "bug" }))).toEqual(["validation", "template"]);
      expect(services.tasks.list("P")).toEqual([]);
      expect(services.blocks.listRootPages()).toEqual([]);
    });

    it("starts pages from a template, after the others, with more content after the copy", () => {
      const { bodyPageId } = services.templates.create("run", { name: "Runbook", appliesTo: "page", titlePrefix: "Runbook:" });
      services.blocks.apply([insert(paragraph("one", "One"), bodyPageId), insert(paragraph("two", "Two"), bodyPageId, "one")]);
      services.templates.createPage({ id: "first", title: "First", parentId: null });
      services.templates.createPage({
        id: "second",
        title: "Restart",
        parentId: null,
        templateId: "run",
        more: (afterId) => [insert(paragraph("three", "Three"), "second", afterId)],
      });
      expect(services.blocks.listRootPages().map((page) => page.content[0]?.text)).toEqual(["First", "Runbook: Restart"]);
      expect(body("second").map((block) => (block as unknown[])[1])).toEqual(["One", "Two", "Three"]);

      const { libraryRootId } = services.projects.get("P")!;
      services.templates.createPage({ id: "doc", title: "Deploy", parentId: libraryRootId, templateId: "run" });
      expect(services.tags.tagsOf("doc")).toEqual(["taskhub"]);
    });
  });
}

describe("withPrefix", () => {
  it.each([
    ["Login", null, "Login"],
    ["Login", "[bug]", "[bug] Login"],
    ["[Bug] Login", "[bug]", "[Bug] Login"],
    ["[bug]Login", "[bug]", "[bug]Login"],
    ["Bug: login", "Bug", "Bug: login"],
    ["Buggy login", "Bug", "Bug Buggy login"],
  ])("%j with %j is %j", (title, prefix, expected) => {
    expect(withPrefix(title, prefix)).toBe(expected);
  });
});
