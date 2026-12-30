import { describe, expect, it } from "vitest";

import { diffLines, highlightLanguage } from "../../app/blocks/code-highlight";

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

describe("diffLines", () => {
  const kinds = (code: string) => diffLines(code).map((line) => line.kind);

  it("marks added and removed lines, and where the change is", () => {
    const code = "diff --git a/x.ts b/x.ts\nindex 1a2b3c4..5d6e7f8 100644\n--- a/x.ts\n+++ b/x.ts\n@@ -1,2 +1,2 @@\n-old\n+new\n same\n";
    expect(kinds(code)).toEqual(["meta", "meta", "meta", "meta", "meta", "removed", "added", undefined, undefined]);
    expect(diffLines(code).map((line) => line.text).join("\n")).toBe(code);
  });

  it("doesn't take a changed line of dashes or pluses for a file header", () => {
    expect(kinds("--- a comment in SQL\n same")).toEqual(["removed", undefined]);
    expect(kinds(" same\n+++ counter")).toEqual([undefined, "added"]);
  });
});
