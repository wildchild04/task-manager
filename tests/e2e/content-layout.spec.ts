import { expect, type Locator, type Page, test } from "@playwright/test";

import { agent, openNewTask, resourceName } from "./helpers";

/**
 * Spec coverage:
 * - page-viewer: Code colours, Diffs, Diagrams; block-editor: Code colours while editing
 * - page-viewer, block-editor: Long code lines wrap (read-only and while editing)
 * - block-editor: Editing tables (the controls sit outside the table's sideways scroll)
 * - agent-suggestions: Reviewing suggestions on a page (a wide table stays inside), Undoing an approval or rejection (spacing)
 */

const LONG_LINE = `const message = "${"a long line of code ".repeat(12)}";`;
const LONG_WORD = `const id = "${"x".repeat(200)}";`;
const CODE = `${LONG_LINE}\n${LONG_WORD}\nconst last = 1;`;
const row = (cells: string[]) => `| ${cells.join(" | ")} |`;
const table = (columns: number) =>
  [row(Array.from({ length: columns }, (_, i) => `H${i}`)), row(Array(columns).fill("---")), row(Array.from({ length: columns }, (_, i) => `\`identifier_${i}\``))].join("\n");

async function openPage(page: Page, title: string) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.getByRole("link", { name: title, exact: true }).first().click();
  await expect(page.locator(".page-editor")).toBeVisible();
}

const overflow = (locator: Locator) =>
  locator.evaluate((element) => ({ x: element.scrollWidth - element.clientWidth, y: element.scrollHeight - element.clientHeight }));

/** Where a code block's last line ("… last …") is, in its text or its coloured copy: the same when both wrapped at the same points. */
const lastLine = (block: Locator, selector: string) =>
  block.locator(selector).evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    while (walker.nextNode()) nodes.push(walker.currentNode as Text);
    const text = nodes.map((node) => node.data).join("");
    let offset = text.indexOf("last");
    const node = nodes.find((n) => (offset < n.data.length ? true : ((offset -= n.data.length), false)))!;
    const range = document.createRange();
    range.setStart(node, offset);
    range.setEnd(node, offset + 1);
    const { x, y } = range.getBoundingClientRect();
    return { x: Math.round(x), y: Math.round(y) };
  });

test("long code lines wrap while editing, with the colours under the text", async ({ page, request }, testInfo) => {
  const title = resourceName(testInfo, "Wrapped code");
  await agent(request, "pages", { title, markdown: `\`\`\`ts\n${CODE}\n\`\`\`` });
  await openPage(page, title);
  const block = page.locator(".editor-code");
  await expect(block.locator(".shiki-code span[style]").first()).toBeAttached();
  await expect.poll(() => overflow(block.locator("[data-code-editor-content]"))).toEqual({ x: 0, y: 0 });

  expect(await lastLine(block, ".editor-code-highlight")).toEqual(await lastLine(block, ".editable"));
  await expect(block.locator(".editable")).toHaveText(CODE, { useInnerText: false });
});

/** The text colours in a code block's coloured copy. */
const colours = (block: Locator) =>
  block.locator(".shiki-code span[style]").evaluateAll((spans) => [...new Set(spans.map((span) => getComputedStyle(span).color))].sort());

test("code is coloured by its language as it's typed, in light and dark mode", async ({ page, request }, testInfo) => {
  const title = resourceName(testInfo, "Code colours");
  const samples = { go: "func main() { return 1 }", rust: "fn main() { let x = 1; }", bash: 'echo "$HOME" | sort', ruby: "puts 'hi'" };
  await agent(request, "pages", { title, markdown: Object.entries(samples).map(([name, code]) => `\`\`\`${name}\n${code}\n\`\`\``).join("\n\n") });
  await openPage(page, title);
  const block = (name: string) => page.locator(".editor-code").filter({ has: page.getByRole("textbox", { name: `Code, ${name}` }) });
  for (const name of ["go", "rust", "bash"]) await expect.poll(async () => (await colours(block(name))).length, name).toBeGreaterThan(1);
  // One without a highlighter is plain, and readable.
  await expect(block("ruby").locator(".shiki-code")).toHaveText(samples.ruby);
  expect(await colours(block("ruby"))).toEqual([]);

  // The text itself is transparent, so its coloured copy has to be there in the same frame.
  await block("go").locator(".editable").click();
  await page.keyboard.press("End");
  await page.evaluate(() => {
    const root = [...document.querySelectorAll(".editor-code")].find((code) => code.querySelector('[aria-label="Code, go"]'))!;
    const behind: string[] = ((window as unknown as { behind: string[] }).behind = []);
    const check = () => {
      const text = root.querySelector(".editable")!.textContent!;
      const copy = root.querySelector(".shiki-code")!.textContent!;
      if (text !== copy) behind.push(`${text} / ${copy}`);
      requestAnimationFrame(() => setTimeout(check));
    };
    requestAnimationFrame(() => setTimeout(check));
  });
  await page.keyboard.type(' // "done"');
  await expect(block("go").locator(".shiki-code")).toHaveText(`${samples.go} // "done"`);
  expect(await page.evaluate(() => (window as unknown as { behind: string[] }).behind)).toEqual([]);

  const light = await colours(block("go"));
  await page.getByRole("switch", { name: /dark|theme|mode/i }).click();
  await expect.poll(() => colours(block("go"))).not.toEqual(light);
  expect((await colours(block("go"))).length).toBeGreaterThan(1);
});

test("a diff's added and removed lines are tinted, in the editor as they're typed and read-only", async ({ page, request }, testInfo) => {
  const title = resourceName(testInfo, "Diff");
  const code = `--- a/x.ts\n+++ b/x.ts\n@@ -1,3 +1,3 @@\n-${"old words ".repeat(20)}\n+${"y".repeat(200)}\n\n same last`;
  const markdown = `\`\`\`diff\n${code}\n\`\`\``;
  const created = await agent(request, "pages", { title, markdown });
  await agent(request, "suggest", { page: created.id, action: "insert", markdown });
  await openPage(page, title);
  const tint = (line: Locator) => line.evaluate((element) => getComputedStyle(element).backgroundColor);
  const none = "rgba(0, 0, 0, 0)";
  const editor = page.locator(".editor-code");
  const readOnly = page.getByLabel("builder: Suggests adding").getByRole("region", { name: "Code, diff" });
  for (const block of [editor, readOnly]) {
    await expect(block.locator(".diff-added")).toHaveText(`+${"y".repeat(200)}`);
    await expect(block.locator(".diff-removed")).toHaveCount(1);
    await expect(block.locator(".diff-meta")).toHaveCount(3);
    const [added, removed] = [await tint(block.locator(".diff-added")), await tint(block.locator(".diff-removed"))];
    expect(new Set([added, removed, none]).size).toBe(3);
    expect(await tint(block.locator(".diff-meta").first())).toBe(none);
  }
  // Wrapped and empty lines keep the copy under the text.
  expect(await lastLine(editor, ".editor-code-highlight")).toEqual(await lastLine(editor, ".editable"));

  await editor.locator(".editable").click();
  await page.keyboard.press(process.platform === "darwin" ? "Meta+ArrowDown" : "Control+End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("+typed");
  await expect(editor.locator(".diff-added").last()).toHaveText("+typed");
  await expect(editor.locator(".editable")).toHaveText(`${code}\n+typed`, { useInnerText: false });
  await expect(editor.getByRole("button", { name: "Code language" })).toHaveText("diff");
});

test("a Mermaid block shows its diagram under the code, following it as it's typed", async ({ page, request }, testInfo) => {
  const mermaidRequests: string[] = [];
  page.on("request", (sent) => void (/mermaid|dompurify/.test(sent.url()) && !sent.url().includes("mermaid-diagram") && mermaidRequests.push(sent.url())));
  const title = resourceName(testInfo, "Diagram");
  const markdown = "```mermaid\ngraph TD\n  A[Start] --> B[Finish]\n```";
  const created = await agent(request, "pages", { title, markdown });
  await page.goto("/");
  await expect(page.getByRole("link", { name: title, exact: true }).first()).toBeVisible();
  expect(mermaidRequests).toEqual([]);

  await openPage(page, title);
  const editor = page.locator(".editor-code");
  const diagram = editor.getByRole("figure", { name: "Diagram" });
  await expect(diagram.locator("svg")).toContainText("Start");
  await expect(diagram.locator("svg")).toContainText("Finish");
  // It's inside the block, under the code.
  const [text, figure, block] = [await editor.locator(".editable").boundingBox(), await diagram.boundingBox(), await editor.boundingBox()];
  expect(figure!.y).toBeGreaterThanOrEqual(text!.y + text!.height);
  expect(figure!.y + figure!.height).toBeLessThanOrEqual(block!.y + block!.height);

  // While it's broken it says so and keeps the last drawing; then it follows the code.
  await editor.locator(".editable").click();
  await page.keyboard.press(process.platform === "darwin" ? "Meta+ArrowDown" : "Control+End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("B -->");
  await expect(diagram).toContainText("This diagram can't be drawn. Error at line 3");
  await expect(diagram.locator("svg")).toContainText("Finish");
  await page.keyboard.type(" C[Party]");
  await expect(diagram.locator("svg")).toContainText("Party");
  await expect(diagram).not.toContainText("can't be drawn");
  await expect(editor.locator(".editable")).toBeFocused();

  const light = await diagram.locator("svg").getAttribute("style");
  await page.getByRole("switch", { name: "Toggle dark mode" }).click();
  await expect.poll(() => diagram.locator("svg").getAttribute("style")).not.toBe(light);

  // Read-only, as in a suggestion.
  await agent(request, "suggest", { page: created.id, action: "insert", markdown: "```mermaid\nsequenceDiagram\n  Alice->>Bob: Hi\n```" });
  await page.reload();
  const suggested = page.getByLabel("builder: Suggests adding").getByRole("region", { name: "Code, mermaid" });
  await expect(suggested.locator(".mermaid-drawing svg")).toContainText("Alice");
  await expect(suggested.locator(".shiki-code")).toContainText("Alice->>Bob: Hi");
});

test("a diagram can't run scripts, link away or load anything from elsewhere", async ({ page, request }, testInfo) => {
  const elsewhere: string[] = [];
  await page.route(/evil\.example/, (route) => (elsewhere.push(route.request().url()), route.abort()));
  page.on("dialog", (dialog) => (elsewhere.push(`dialog ${dialog.message()}`), void dialog.dismiss()));
  const title = resourceName(testInfo, "Hostile diagram");
  const code = [
    `%%{init: {"securityLevel": "loose", "themeCSS": "@import url(https://evil.example/x.css);"}}%%`,
    "graph TD",
    `  A["<img src=x onerror=alert(1)>"] --> B[Linked]`,
    `  B --> P@{ img: "https://evil.example/x.png", label: "Picture" }`,
    `  click B "https://evil.example/"`,
    `  click A call alert()`,
  ].join("\n");
  await agent(request, "pages", { title, markdown: `\`\`\`mermaid\n${code}\n\`\`\`` });
  await openPage(page, title);
  const drawing = page.locator(".mermaid-drawing");
  await expect(drawing.locator("svg")).toContainText("Linked");
  await expect(drawing.locator("svg")).toContainText("Picture");
  await expect(drawing.locator("a, image, img, script, style, foreignObject")).toHaveCount(0);
  expect(await drawing.locator("*").evaluateAll((all) => all.flatMap((element) => element.getAttributeNames()).filter((name) => /^on|href/.test(name)))).toEqual([]);
  await drawing.getByText("Linked").click();
  await page.waitForTimeout(300);
  expect(elsewhere).toEqual([]);
});

test("a read-only code block has its language and copy button, and wraps long lines", async ({ page, request }, testInfo) => {
  const title = resourceName(testInfo, "Read-only code");
  const created = await agent(request, "pages", { title, markdown: "Text" });
  await agent(request, "suggest", { page: created.id, action: "insert", markdown: `\`\`\`ts\n${CODE}\n\`\`\`` });
  await openPage(page, title);
  const code = page.getByLabel("builder: Suggests adding").getByRole("region", { name: "Code, ts" });
  await expect(code.locator(".shiki-code span[style]").first()).toBeAttached();
  await expect(code).toContainText("ts");
  await expect(code.getByRole("button", { name: "Copy code" })).toBeVisible();
  expect(await overflow(code.locator("[data-code-editor-content]"))).toEqual({ x: 0, y: 0 });
  expect((await overflow(code.locator(".shiki-code"))).x).toBe(0);
  expect((await code.locator(".shiki-code").innerText()).trimEnd()).toBe(CODE);
});

test("a table that fits has no scroll bar, and a wide one scrolls without its controls", async ({ page, request }, testInfo) => {
  const title = resourceName(testInfo, "Table frames");
  await agent(request, "pages", { title, markdown: `${table(3)}\n\nBetween\n\n${table(10)}` });
  await openPage(page, title);
  const frames = page.locator(".editor-table .MuiTableContainer-root");
  await expect(frames).toHaveCount(2);
  expect(await overflow(frames.first())).toEqual({ x: 0, y: 0 });

  const wide = frames.nth(1);
  expect((await overflow(wide)).x).toBeGreaterThan(0);
  expect((await overflow(wide)).y).toBe(0);
  const addRow = page.locator(".editor-table").nth(1).getByRole("button", { name: "+ Row" });
  const before = await addRow.boundingBox();
  await wide.evaluate((element) => element.scrollTo({ left: 300 }));
  expect(await wide.evaluate((element) => element.scrollLeft)).toBe(300);
  expect(await addRow.boundingBox()).toEqual(before);
});

test("a wide table in a suggestion scrolls inside it", async ({ page, request }, testInfo) => {
  const title = resourceName(testInfo, "Wide suggestion");
  const created = await agent(request, "pages", { title, markdown: "Text" });
  await agent(request, "suggest", { page: created.id, action: "insert", markdown: table(10) });
  await openPage(page, title);
  const box = page.getByLabel("builder: Suggests adding");
  const frame = box.locator(".MuiTableContainer-root");
  await expect(frame).toBeVisible();
  expect((await overflow(frame)).x).toBeGreaterThan(0);
  const [outer, inner] = [await box.boundingBox(), await frame.boundingBox()];
  expect(inner!.x).toBeGreaterThanOrEqual(outer!.x);
  expect(inner!.x + inner!.width).toBeLessThanOrEqual(outer!.x + outer!.width);
});

test("the confirmation after a decision is spaced from what's around it", async ({ page, request }, testInfo) => {
  const id = await openNewTask(page, resourceName(testInfo, "Alert project"), "Spaced alert");
  await agent(request, "suggest", { task: id, action: "insert", markdown: "Approved text" });
  await page.getByLabel("builder: Suggests adding").getByRole("button", { name: "Approve" }).click();
  const alert = page.getByRole("status").filter({ hasText: "Suggestion approved" });
  await expect(alert).toBeVisible();
  const gaps = await alert.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const editor = element.closest(".page-editor")!;
    let above = -Infinity;
    let below = Infinity;
    for (const other of editor.querySelectorAll("*")) {
      if (element.contains(other) || other.contains(element) || other.closest(".visually-hidden, .block-handle, .block-add, .block-zoom")) continue;
      const rect = other.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 1) continue;
      if (rect.bottom <= box.top + 1) above = Math.max(above, rect.bottom);
      if (rect.top >= box.bottom - 1) below = Math.min(below, rect.top);
    }
    return { above: box.top - above, below: below - box.bottom };
  });
  expect(gaps.above).toBeGreaterThanOrEqual(8);
  expect(gaps.below).toBeGreaterThanOrEqual(8);
});
