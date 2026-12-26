import { describe, expect, it } from "vitest";

import { createInMemoryServices } from "~/composition";
import type { NewBlock } from "~/domain/blocks/types";
import { stateFromTree } from "~/editor/editor-state";
import { headingsOf } from "~/editor/outline";
import { countBySection, stepFrom, suggestionAnchor, suggestionOrder } from "~/editor/suggestion-marks";

describe("suggestions of a page", () => {
  const services = createInMemoryServices();
  const add = (parentId: string | null, block: NewBlock) =>
    services.blocks.apply([
      { op: "insert", block, parentId, afterId: parentId ? (services.blocks.getChildren(parentId).at(-1)?.id ?? null) : null },
    ]);
  const heading = (id: string): NewBlock => ({ id, type: "heading", props: { level: 1 }, content: [{ text: id }] });
  const paragraph = (id: string): NewBlock => ({ id, type: "paragraph", content: [{ text: id }] });
  add(null, { id: "page", type: "page", content: [{ text: "Page" }] });
  add("page", paragraph("intro"));
  add("page", heading("One"));
  add("page", paragraph("text"));
  add("page", { id: "toggle", type: "toggle", content: [{ text: "More" }] });
  add("toggle", heading("Inside"));
  add("toggle", paragraph("deep"));
  add("page", heading("Two"));
  const suggest = (id: string, where: { afterId: string } | { targetId: string }) =>
    services.suggestions.suggest({
      id,
      pageId: "page",
      author: "builder",
      ...("afterId" in where ? { ...where, action: "insert", blocks: [paragraph(`${id}-new`)] } : { ...where, action: "delete" }),
    });
  suggest("s-deep", { afterId: "deep" });
  suggest("s-text", { targetId: "text" });
  suggest("s-intro", { afterId: "intro" });
  const state = stateFromTree(services.blocks.loadTree("page")!);

  it("come in reading order, closed toggles included, each at the block it's about", () => {
    expect(suggestionOrder(state)).toEqual(["s-intro", "s-text", "s-deep"]);
    expect(suggestionAnchor(state, "s-text")).toBe("text");
    expect(suggestionAnchor(state, "s-intro")).toBe("s-intro");
  });

  it("count for the listed heading before them; none before the first", () => {
    expect(countBySection(state, headingsOf(state, new Set()))).toEqual(new Map([["One", 1], ["Inside", 1]]));
    // Closed, the toggle hides its heading, so its suggestion counts for the one before.
    expect(countBySection(state, headingsOf(state, new Set(["toggle"])))).toEqual(new Map([["One", 2]]));
  });
});

describe("stepFrom", () => {
  it("finds the next below the line and the previous above it, wrapping around", () => {
    expect(stepFrom([-300, 100, 500], 100, 1)).toBe(2);
    expect(stepFrom([-300, 100, 500], 100, -1)).toBe(0);
    expect(stepFrom([-300, -100], 100, 1)).toBe(0);
    expect(stepFrom([200, 500], 100, -1)).toBe(1);
    // Off by less than scrolling rounds to.
    expect(stepFrom([100.6, 500], 100, 1)).toBe(1);
  });
});
