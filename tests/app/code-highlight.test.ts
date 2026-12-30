import { describe, expect, it } from "vitest";

import { highlightLanguage } from "../../app/blocks/code-highlight";

describe("highlightLanguage", () => {
  it("knows every language in the code block's menu", () => {
    for (const name of ["ts", "tsx", "js", "json", "sh", "python", "go", "rust", "sql", "html", "css", "yaml", "md"]) {
      expect(highlightLanguage(name), name).toBeDefined();
    }
  });

  it("knows the names agents write, in any case", () => {
    expect(highlightLanguage("typescript")).toBe("typescript");
    expect(highlightLanguage("Bash")).toBe("shellscript");
    expect(highlightLanguage(" yml ")).toBe("yaml");
  });

  it("leaves plain text and other languages without colours", () => {
    for (const name of ["", "ruby", "constructor"]) expect(highlightLanguage(name), name).toBeUndefined();
  });
});
