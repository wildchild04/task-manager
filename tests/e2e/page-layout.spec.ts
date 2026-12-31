import { expect, test } from "@playwright/test";

import { agentHeaders } from "./accounts";
import { agent, resourceName } from "./helpers";

/**
 * Spec coverage:
 * - block-editor: Mention labels
 * - app-shell: App shell and navigation (the page scrolls as a whole, with no inner scroll bar under the top bar)
 */

test("document pages widen at large viewport breakpoints", async ({ page, request }, testInfo) => {
  const title = resourceName(testInfo, "Responsive document");
  await agent(request, "pages", { title, markdown: "Document content" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.getByRole("link", { name: title, exact: true }).first().click();
  const documentPage = page.locator(".document-page");
  for (const [width, expected] of [[1280, 760], [1600, 920], [2200, 1080], [2800, 1240]] as const) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(async () => (await documentPage.boundingBox())?.width).toBe(expected);
  }
});

test("a page ending in a code block scrolls with the window, not inside the shell", async ({ page, request }, testInfo) => {
  const title = resourceName(testInfo, "Ends in code");
  const lines = Array.from({ length: 40 }, (_, i) => `line ${i + 1}`).join("\n");
  await agent(request, "pages", { title, markdown: `Some text first.\n\n\`\`\`ruby\n${lines}\n\`\`\`\n` });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.getByRole("link", { name: title }).first().click();
  await expect(page.locator(".editor-code")).toBeVisible();

  // The code surface's "Copied" announcer is 1px, not as tall as the code block, so nothing hangs below the page.
  const main = page.locator('[data-page-shell="main"]');
  const overflow = await main.evaluate((element) => element.scrollHeight - element.clientHeight);
  expect(overflow).toBeLessThanOrEqual(1);
  const status = page.locator('.editor-code span[role="status"]');
  expect(await status.evaluate((element) => element.getBoundingClientRect().height)).toBeLessThanOrEqual(1);
});

test("a long mention wraps inside an editor table cell", async ({ page, request }, testInfo) => {
  const longTitle = resourceName(testInfo, `A very long task title ${"withoutbreaks".repeat(12)}`);
  const target = await agent(request, "pages", { title: longTitle });
  const title = resourceName(testInfo, "Mention table");
  await agent(request, "pages", {
    title,
    markdown: `| Mention | Other |\n| --- | --- |\n| @[${longTitle}](page:${target.id}) | Value |`,
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.getByRole("link", { name: title, exact: true }).first().click();
  const mention = page.locator('.editable[data-type="table_cell"] .mention');
  await expect(mention).toHaveCount(1);
  const dimensions = await mention.evaluate((element) => {
    const cell = element.closest("td, th")!;
    const table = element.closest("table")!;
    const range = document.createRange();
    range.selectNode(element);
    return { lines: range.getClientRects().length, cellWidth: cell.getBoundingClientRect().width, tableWidth: table.getBoundingClientRect().width, available: table.parentElement!.clientWidth };
  });
  expect(dimensions.lines).toBeGreaterThan(1);
  expect(dimensions.cellWidth).toBeLessThan(dimensions.available);
  expect(dimensions.tableWidth).toBeLessThanOrEqual(dimensions.available + 1);
});

test("a mention shows its label, with the full title on hover, until it's reset", async ({ page, request }, testInfo) => {
  const target = await agent(request, "pages", { title: resourceName(testInfo, "A mention's long title") });
  const longTitle = resourceName(testInfo, "A mention's long title");
  const title = resourceName(testInfo, "Mention labels");
  const created = await agent(request, "pages", { title, markdown: `See @[Kiro](page:${target.id})` });
  const read = async () => (await (await request.get(`/api/agent/page/${created.id}`, { headers: agentHeaders("builder") })).json()).markdown;
  await page.goto("/");
  await page.getByRole("link", { name: title, exact: true }).first().click();
  const mention = page.locator(".editor-body .editable .mention");
  await expect(mention).toHaveAttribute("data-title", "Kiro");
  await expect(mention).toHaveAttribute("title", longTitle);

  const editLabel = async () => {
    await page.mouse.move(0, 0);
    await expect(page.getByRole("button", { name: "Edit label" })).toHaveCount(0);
    await mention.hover();
    await page.getByRole("button", { name: "Edit label" }).click();
    const field = page.getByRole("dialog", { name: "Mention label" }).getByRole("textbox", { name: "Label" });
    await expect(field).toBeFocused();
    return field;
  };
  const cancelled = await editLabel();
  await expect(cancelled).toHaveValue("Kiro");
  await cancelled.fill("Never saved");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(mention).toHaveAttribute("data-title", "Kiro");

  await (await editLabel()).fill("Short");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(mention).toHaveAttribute("data-title", "Short");
  await expect(mention).toHaveAttribute("title", longTitle);
  await expect.poll(read).toBe(`See @[Short](page:${target.id})`);

  await page.mouse.move(0, 0);
  await expect(page.getByRole("button", { name: "Reset to title" })).toHaveCount(0);
  await mention.hover();
  await page.getByRole("button", { name: "Reset to title" }).click();
  await expect(mention).toHaveAttribute("data-title", longTitle);
  await expect(mention).not.toHaveAttribute("title");
  await expect.poll(read).toBe(`See @[${longTitle}](page:${target.id})`);
  await mention.click();
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveText(longTitle);
});

test("wide content scrolls or wraps in its own block, never the window sideways", async ({ page, request }, testInfo) => {
  const title = resourceName(testInfo, "Wide content");
  const word = "withoutbreaks".repeat(30);
  const cells = (text: string) => `| ${Array.from({ length: 14 }, (_, i) => `${text}${i}`).join(" | ")} |`;
  const markdown = [
    `# ${word}`,
    word,
    `- ${word}`,
    `Some \`${word}\` inline`,
    `${cells("Column ")}\n${cells("---").replace(/\d/g, "")}\n${cells("value")}`,
    `\`\`\`ts\nconst x = "${word}";\n\`\`\``,
    "## Second",
  ].join("\n\n");
  // In the sidebar too.
  await agent(request, "pages", { title: resourceName(testInfo, word) });
  await agent(request, "pages", { title, markdown });
  await page.goto("/");
  await page.getByRole("link", { name: title, exact: true }).first().click();
  await expect(page.locator(".editor-code")).toBeVisible();
  for (const width of [1440, 1280, 1000, 390]) {
    await page.setViewportSize({ width, height: 800 });
    const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await expect.poll(sideways, `at ${width}px`).toBeLessThanOrEqual(0);
  }
});

test("the top bar's search box stays clear of what's beside it at every width", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Vim mode" })).toBeVisible();
  // As long an email as the account button shows.
  await page.locator(".account-email").evaluate((element) => (element.textContent = "a.very.long.name.for.an.account@example.com"));
  for (const width of [1600, 1280, 1250, 1249, 1000, 900, 899, 700, 500, 390]) {
    await page.setViewportSize({ width, height: 700 });
    // Phones have no mouse, so they aren't offered Vim mode.
    if (width === 390) await page.getByRole("button", { name: "Vim mode" }).evaluate((button) => (button.style.display = "none"));
    const overlaps = () =>
      page.evaluate(() => {
        const search = document.querySelector(".global-search")!.getBoundingClientRect();
        return [...document.querySelectorAll("header button, .workspace-shell-title")]
          .filter((element) => !element.closest(".global-search"))
          .map((element) => ({ name: element.getAttribute("aria-label") ?? element.textContent, box: element.getBoundingClientRect() }))
          .filter(({ box }) => box.width > 0 && box.left < search.right && box.right > search.left)
          .map(({ name }) => name);
      });
    await expect.poll(overlaps, `at ${width}px`).toEqual([]);
  }
});
