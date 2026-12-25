import { describe, expect, it } from "vitest";

import { createInMemoryServices } from "~/composition";
import type { NewBlock } from "~/domain/blocks/types";
import { stateFromTree } from "~/editor/editor-state";
import { currentHeading, headingsOf } from "~/editor/outline";

describe("headingsOf", () => {
  const services = createInMemoryServices();
  const add = (parentId: string | null, block: NewBlock) =>
    services.blocks.apply([
      { op: "insert", block, parentId, afterId: parentId ? (services.blocks.getChildren(parentId).at(-1)?.id ?? null) : null },
    ]);
  add(null, { id: "page", type: "page", content: [{ text: "Page" }] });
  add("page", { id: "a", type: "heading", props: { level: 1 }, content: [{ text: "With " }, { text: "code", marks: ["code"] }] });
  add("page", { id: "text", type: "paragraph", content: [{ text: "Not this" }] });
  add("page", { id: "toggle", type: "toggle", content: [{ text: "More" }] });
  add("toggle", { id: "b", type: "heading", props: { level: 3 }, content: [] });
  const state = stateFromTree(services.blocks.loadTree("page")!);

  it("lists headings in order, with their level and plain text", () => {
    expect(headingsOf(state, new Set())).toEqual([
      { id: "a", text: "With code", level: 1 },
      { id: "b", text: "Untitled heading", level: 3 },
    ]);
  });

  it("leaves out what a closed toggle hides", () => {
    expect(headingsOf(state, new Set(["toggle"])).map((h) => h.id)).toEqual(["a"]);
  });
});

describe("currentHeading", () => {
  it("is the last heading above the line, or the last one at the end of the page", () => {
    expect(currentHeading([200, 400], 80, false)).toBe(-1);
    expect(currentHeading([-300, 80, 400], 80, false)).toBe(1);
    expect(currentHeading([-300, 80, 400], 80, true)).toBe(2);
  });
});
