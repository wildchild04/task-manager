import { expect, type Page, test } from "@playwright/test";

import { agent, resourceName } from "./helpers";

/**
 * Spec coverage:
 * - page-outline: Table of contents (beside the text, folded above it, follows edits, current section, tasks); Jump to heading
 */

const WORDS = Array.from({ length: 12 }, (_, i) => `Paragraph ${i + 1} has some words in it.`).join("\n\n");
const MARKDOWN = ["# Design", WORDS, "## Data model", WORDS, "### Stable IDs", WORDS, "# Wide windows", WORDS, "## Narrow windows", WORDS].join("\n\n");

const rail = (page: Page) => page.getByRole("navigation", { name: "On this page" });
const box = (page: Page) => page.getByRole("navigation", { name: "Contents", exact: true });
const heading = (page: Page, text: string) => page.locator('.editable[data-type="heading"]').filter({ hasText: text });
/** The text of the block holding the caret. */
const caretBlock = (page: Page) => page.evaluate(() => document.activeElement?.textContent);

async function open(page: Page, title: string) {
  await page.goto("/");
  await page.getByRole("link", { name: title, exact: true }).first().click();
  await expect(page.locator(".page-editor")).toBeVisible();
}

/** The heading's text is just below the top bar. */
const atTop = (page: Page, text: string) =>
  expect.poll(async () => (await heading(page, text).boundingBox())!.y).toBeLessThan(130);

test.describe("on a wide window", () => {
  test.use({ viewport: { width: 1440, height: 800 } });

  test("lists the headings beside the text, marks the current one, and goes to them", async ({ page, request }, testInfo) => {
    const title = resourceName(testInfo, "Outlined");
    await agent(request, "pages", { title, markdown: MARKDOWN });
    await open(page, title);
    await expect(box(page)).toBeHidden();
    await expect(rail(page).getByRole("link")).toHaveText(["Design", "Data model", "Stable IDs", "Wide windows", "Narrow windows"]);

    const url = page.url();
    await rail(page).getByRole("link", { name: "Stable IDs" }).click();
    await atTop(page, "Stable IDs");
    expect((await heading(page, "Stable IDs").boundingBox())!.y).toBeGreaterThan(64);
    expect(await caretBlock(page)).toBe("Stable IDs");
    expect(page.url()).toBe(url);
    const current = await heading(page, "Stable IDs").evaluate((el) => el.closest("[data-block]")!.getAttribute("data-block"));
    await expect(rail(page)).toHaveAttribute("data-current", current!);

    // Still in view, and inside the window.
    const place = (await rail(page).boundingBox())!;
    expect(place.y).toBeGreaterThanOrEqual(64);
    expect(place.x + place.width).toBeLessThanOrEqual(1440 - 8);
    const text = (await page.locator(".editor-body").boundingBox())!;
    expect(place.x).toBeGreaterThanOrEqual(text.x + text.width);

    // Follows edits.
    await page.keyboard.type(" forever");
    await expect(rail(page).getByRole("link", { name: "Stable IDs forever" })).toBeVisible();
  });

  test("shows on a task's description only, beside its text", async ({ page, request }, testInfo) => {
    const project = await agent(request, "projects", { title: resourceName(testInfo, "Outline project") });
    const title = resourceName(testInfo, "Outlined task");
    await agent(request, "tasks", { project: project.id, kind: "work", title, description: MARKDOWN });
    await page.goto("/");
    await page.getByRole("combobox", { name: "Search workspace" }).fill(title);
    await page.getByRole("option", { name: title }).click();
    await expect(rail(page).getByRole("link")).toHaveCount(5);
    const place = (await rail(page).boundingBox())!;
    const text = (await page.locator(".editor-body").boundingBox())!;
    expect(place.x).toBeGreaterThanOrEqual(text.x + text.width);

    await page.getByRole("tab", { name: "History" }).click();
    await expect(rail(page)).toBeHidden();
    await page.keyboard.press("ControlOrMeta+Shift+o");
    await expect(page.getByRole("dialog")).toBeHidden();
    await page.getByRole("tab", { name: "Description" }).click();
    await expect(rail(page)).toBeVisible();
  });
});

test("folds above the text on a narrower window", async ({ page, request }, testInfo) => {
  const title = resourceName(testInfo, "Folded");
  await agent(request, "pages", { title, markdown: MARKDOWN });
  await open(page, title);
  await expect(rail(page)).toBeHidden();
  const link = box(page).getByRole("link", { name: "Wide windows" });
  await expect(link).toBeHidden();
  await box(page).getByRole("button", { name: "Contents" }).click();
  await link.click();
  await atTop(page, "Wide windows");
});

test("jumps to a heading from the keyboard", async ({ page, request }, testInfo) => {
  const title = resourceName(testInfo, "Jumpy");
  await agent(request, "pages", { title, markdown: MARKDOWN });
  await open(page, title);
  await page.keyboard.press("ControlOrMeta+Shift+o");
  const dialog = page.getByRole("dialog", { name: "Jump to heading" });
  const rows = dialog.locator("[data-list-item-button]");
  await expect(rows).toHaveCount(5);
  await expect(dialog.getByRole("textbox", { name: "Find a heading" })).toBeFocused();
  await page.keyboard.type("WI");
  await expect(rows).toHaveCount(2);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await atTop(page, "Narrow windows");
  await expect.poll(() => caretBlock(page)).toBe("Narrow windows");
});

test("shows nothing for a page with one heading", async ({ page, request }, testInfo) => {
  const title = resourceName(testInfo, "One heading");
  await agent(request, "pages", { title, markdown: "# Only\n\nText" });
  await open(page, title);
  await expect(heading(page, "Only")).toBeVisible();
  await expect(box(page)).toHaveCount(0);
  await expect(rail(page)).toHaveCount(0);
});
