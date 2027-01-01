import { expect, type Page, test } from "@playwright/test";

import { agent, resourceName } from "./helpers";

/**
 * Spec coverage:
 * - page-viewer: Space around text; Inline code stays inside its line
 */

const CODE = Array.from({ length: 24 }, (_, i) => `\`someFunction${i}()\` and`).join(" ");
const MARKDOWN = [
  "# First",
  "First paragraph",
  "Second paragraph",
  "## Second",
  "### Third",
  "Third paragraph",
  "# Next part",
  "Fourth paragraph",
  "- One\n- Two",
  "> A quote",
  "---",
  "```ts\nconst a = 1;\n```",
  "```python\nb = 2\n```",
  "## With `code` in it",
  "Last paragraph",
].join("\n\n");

/** Where each block's text is, by its first words: its lines without the space around them. */
const lines = (page: Page) =>
  page.locator(".editor-block").evaluateAll((blocks) =>
    Object.fromEntries(
      blocks.map((block) => {
        const text = block.querySelector<HTMLElement>(".editable") ?? block;
        const range = document.createRange();
        range.selectNodeContents(text);
        const rects = [...range.getClientRects()].filter((r) => r.width > 0);
        const top = Math.min(...rects.map((r) => r.top));
        return [(text.textContent ?? "").slice(0, 16), { top, bottom: Math.max(...rects.map((r) => r.bottom)) }];
      }),
    ),
  );

test.describe("a page of headings and paragraphs", () => {
  let path: string;
  test.beforeEach(async ({ request, page }, testInfo) => {
    const title = resourceName(testInfo, "Spacing");
    await agent(request, "pages", { title, markdown: MARKDOWN });
    await page.goto("/");
    await page.getByRole("link", { name: title, exact: true }).first().click();
    await expect(page.locator(".page-editor")).toBeVisible();
    path = new URL(page.url()).pathname;
  });

  test("paragraphs are set apart, and headings stand closer to the text under them", async ({ page }) => {
    const at = await lines(page);
    const gap = (above: string, below: string) => at[below]!.top - at[above]!.bottom;
    expect(gap("First paragraph", "Second paragraph")).toBeGreaterThanOrEqual(12);
    expect(gap("Second paragraph", "Second")).toBeGreaterThan(gap("Third", "Third paragraph") + 8);
    expect(gap("Third paragraph", "Next part")).toBeGreaterThan(gap("First", "First paragraph") + 8);
    // A smaller heading right under another doesn't leave a hole.
    expect(gap("Second", "Third")).toBeLessThan(gap("Second paragraph", "Second"));
  });

  test("code blocks stand apart, with their language above where the code starts", async ({ page }) => {
    const blocks = await page.locator(".editor-code").evaluateAll((codes) =>
      codes.map((code) => {
        const textOf = (selector: string) => {
          const range = document.createRange();
          range.selectNodeContents(code.querySelector(selector)!);
          return range.getBoundingClientRect().left;
        };
        const box = code.querySelector("[data-code-editor-surface]")!.getBoundingClientRect();
        const centre = (selector: string) => {
          const { top, height } = code.querySelector(selector)!.getBoundingClientRect();
          return top + height / 2;
        };
        return {
          top: box.top,
          bottom: box.bottom,
          inset: textOf(".editable") - box.left,
          label: textOf('[aria-label="Code language"]') - box.left,
          handle: centre(".block-handle") - centre("[data-code-editor-header]"),
        };
      }),
    );
    expect(blocks).toHaveLength(2);
    expect(blocks[1]!.top - blocks[0]!.bottom).toBeGreaterThanOrEqual(16);
    for (const { inset, label, handle } of blocks) {
      expect(inset).toBeGreaterThanOrEqual(20);
      expect(Math.abs(label - inset)).toBeLessThanOrEqual(1);
      expect(Math.abs(handle)).toBeLessThanOrEqual(6);
    }
  });

  test("inline code stays inside its line, in paragraphs and headings", async ({ page, request }, testInfo) => {
    const title = resourceName(testInfo, "Inline code");
    await agent(request, "pages", { title, markdown: `# With \`code\` in it\n\n${CODE}` });
    await page.goto("/");
    await page.getByRole("link", { name: title, exact: true }).first().click();
    await expect(page.locator(".editable code")).toHaveCount(25);
    const boxes = await page.locator(".editable code").evaluateAll((codes) =>
      codes.map((code) => ({
        heights: [...code.getClientRects()].map((r) => r.height),
        line: parseFloat(getComputedStyle(code.closest(".editable")!).lineHeight),
      })),
    );
    for (const { heights, line } of boxes) for (const height of heights) expect(height).toBeLessThanOrEqual(line - 2);
    // Nor does it push the paragraph's lines apart.
    const paragraph = page.locator('.editable[data-type="paragraph"]').filter({ hasText: "someFunction0" });
    const extra = await paragraph.evaluate((element) => {
      const style = getComputedStyle(element);
      const height = element.getBoundingClientRect().height - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      return height % parseFloat(style.lineHeight);
    });
    expect(extra).toBeCloseTo(0, 0);
  });

  test("the text doesn't move when the editor takes over from the read-only page", async ({ page, browser, baseURL }) => {
    const places = (p: Page) =>
      p.locator(".editor-block").evaluateAll((blocks) =>
        blocks.map((block) => {
          const { top, height } = block.getBoundingClientRect();
          return [Math.round(top + window.scrollY), Math.round(height)];
        }),
      );
    const context = await browser.newContext({
      javaScriptEnabled: false,
      baseURL,
      viewport: page.viewportSize(),
      storageState: await page.context().storageState(),
    });
    const readOnly = await context.newPage();
    await readOnly.goto(path);
    await expect(readOnly.locator(".editable")).toHaveCount(0);
    expect(await places(readOnly)).toEqual(await places(page));
    await context.close();
  });

  test("a click in the space between paragraphs puts the caret in one of them", async ({ page }) => {
    const second = page.locator('.editable[data-type="paragraph"]').filter({ hasText: "Second paragraph" });
    const box = (await second.boundingBox())!;
    await page.mouse.click(box.x + 40, box.y + 2);
    await expect(second).toBeFocused();
  });

  test("a block dropped in the space above a heading goes there", async ({ page }) => {
    // The whole page in view, so nothing scrolls between measuring and dragging.
    await page.setViewportSize({ width: 1280, height: 1400 });
    const block = (text: string) => page.locator(".editor-body > [data-block]").filter({ hasText: text });
    const last = block("Last paragraph");
    await last.locator(".editable").click();
    const handle = (await last.getByRole("button", { name: "Drag to move, or open block actions" }).boundingBox())!;
    const heading = (await block("Next part").boundingBox())!;
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(heading.x + 60, heading.y + 10, { steps: 12 });
    await page.mouse.up();
    await expect(page.locator(".editor-body > [data-block]").nth(6)).toHaveText("Last paragraph");
    await expect(page.locator(".editor-body > [data-block]").nth(7)).toHaveText("Next part");
  });
});
