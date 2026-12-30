import mermaid from "mermaid";
import { describe, expect, it } from "vitest";

import { diagramError } from "../../app/blocks/mermaid-diagram";

const errorOf = (code: string) => mermaid.render("test", code).then(() => "drawn", diagramError);

describe("diagramError", () => {
  it("says where the code is wrong, in one line", async () => {
    expect(await errorOf("graph TD\n  A -->")).toMatch(/^Error at line 2, column \d+: [^\n]+$/);
  });

  it("says how to start when there's no kind of diagram", async () => {
    expect(await errorOf("hello")).toContain("graph TD");
  });

  it("has something to say about any error", () => {
    expect(diagramError(new Error(""))).toBe("Something went wrong.");
  });
});
