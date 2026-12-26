import { type APIRequestContext, expect, type Locator, type Page, test, type TestInfo } from "@playwright/test";

import { agentHeaders } from "./accounts";
import { agent, resourceName } from "./helpers";

/**
 * Spec coverage:
 * - agent-suggestions: Finding suggestions on a page (badges, previous and next, the shortcut, closed toggles)
 * - page-outline: Suggestions in the table of contents (beside the text, folded, Jump to heading)
 */

const LINES = (name: string) => Array.from({ length: 10 }, (_, i) => `${name} line ${i + 1}.`).join("\n\n");
const MARKDOWN = ["Goals", "Model", "Naming", "Risks"].map((name) => `# ${name}\n\n${LINES(name)}`).join("\n\n");

/** A page with a replace under Goals, an insert under Model and a delete near the end of Risks, open in the editor. */
async function openReviewed(page: Page, request: APIRequestContext, testInfo: TestInfo, name: string) {
  const title = resourceName(testInfo, name);
  const { id } = await agent(request, "pages", { title, markdown: MARKDOWN });
  const read = await request.get(`/api/agent/page/${id}?anchors=true&maxChars=20000`, { headers: agentHeaders("builder") });
  const { markdown } = (await read.json()) as { markdown: string };
  const block = (text: string) => new RegExp(`${text}\\. \\^([\\w-]+)`).exec(markdown)![1];
  await agent(request, "suggest", { page: id, action: "replace", target: block("Goals line 3"), markdown: "Better" });
  await agent(request, "suggest", { page: id, action: "insert", after: block("Model line 5"), markdown: "Added" });
  await agent(request, "suggest", { page: id, action: "delete", target: block("Risks line 9") });
  await page.goto("/");
  await page.getByRole("link", { name: title, exact: true }).first().click();
  await expect(page.getByText("3 suggestions to review")).toBeVisible();
}

const text = (page: Page, value: string) => page.locator(".editable").getByText(value, { exact: true });
const inserted = (page: Page) => page.getByLabel("builder: Suggests adding");
const bar = (page: Page) => page.locator(".suggestions-bar");

/** It's right under the review bar, which is right under the top bar. */
async function belowBar(page: Page, target: Locator) {
  await expect
    .poll(async () => {
      const place = (await target.boundingBox())!;
      const above = (await bar(page).boundingBox())!;
      return Math.round(place.y - (above.y + above.height));
    })
    .toBeLessThan(40);
  const above = (await bar(page).boundingBox())!;
  expect(Math.abs(above.y - 64)).toBeLessThan(4);
  expect((await target.boundingBox())!.y).toBeGreaterThanOrEqual(above.y + above.height);
}

test("next and previous go through the suggestions, from the bar and the keyboard", async ({ page, request }, testInfo) => {
  await openReviewed(page, request, testInfo, "Stepped");
  const url = page.url();
  const next = page.getByRole("button", { name: "Next suggestion" });
  const previous = page.getByRole("button", { name: "Previous suggestion" });
  const last = text(page, "Risks line 9.");

  await next.click();
  await belowBar(page, text(page, "Goals line 3."));
  await next.click();
  await belowBar(page, inserted(page));
  await previous.click();
  await belowBar(page, text(page, "Goals line 3."));
  // The one before the first is the last, which the end of the page keeps lower down; the one after that is the first.
  await previous.click();
  await expect(last).toBeInViewport();
  await next.click();
  await belowBar(page, text(page, "Goals line 3."));

  await page.keyboard.press("ControlOrMeta+Alt+BracketRight");
  await belowBar(page, inserted(page));
  await page.keyboard.press("ControlOrMeta+Alt+BracketLeft");
  await belowBar(page, text(page, "Goals line 3."));
  expect(page.url()).toBe(url);

  // From wherever the page is scrolled to.
  await text(page, "Naming line 5.").scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 200));
  await next.click();
  await expect(last).toBeInViewport();
});

test("each has a badge by the block it's about, inside the window, which goes to it", async ({ page, request }, testInfo) => {
  await openReviewed(page, request, testInfo, "Badged");
  const badge = page.getByRole("button", { name: "Go to suggestion, builder: Suggests replacing" });
  for (const width of [390, 1000, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.locator(".suggestion-badges")).toHaveCount(3);
    const place = (await badge.boundingBox())!;
    const about = (await text(page, "Goals line 3.").boundingBox())!;
    expect(Math.abs(place.y - about.y), `at ${width}px`).toBeLessThan(30);
    expect(place.x + place.width, `at ${width}px`).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `at ${width}px`).toBeLessThanOrEqual(0);
  }
  await badge.click();
  await belowBar(page, text(page, "Goals line 3."));

  await page.getByLabel("builder: Suggests replacing").getByRole("button", { name: "Reject" }).click();
  await expect(badge).toHaveCount(0);
  await expect(page.getByText("2 suggestions to review")).toBeVisible();
});

test("the table of contents and Jump to heading say which sections have some", async ({ page, request }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await openReviewed(page, request, testInfo, "Counted");
  const rail = page.getByRole("navigation", { name: "On this page" });
  await expect(rail.getByRole("link")).toHaveText(["Goals ✎ 1", "Model ✎ 1", "Naming", "Risks ✎ 1"]);

  await page.keyboard.press("ControlOrMeta+Shift+o");
  const dialog = page.getByRole("dialog", { name: "Jump to heading" });
  const rows = dialog.locator("[data-list-item-button]");
  await expect(rows).toHaveCount(4);
  await dialog.getByRole("switch", { name: "Only sections with suggestions" }).click();
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(1)).toContainText("✎ 1 suggestion");
  await rows.nth(1).click();
  await belowBar(page, page.locator('.editable[data-type="heading"]').getByText("Model"));

  await inserted(page).getByRole("button", { name: "Approve" }).click();
  await expect(rail.getByRole("link")).toHaveText(["Goals ✎ 1", "Model", "Naming", "Risks ✎ 1"]);

  await page.setViewportSize({ width: 1000, height: 800 });
  const box = page.getByRole("navigation", { name: "Contents", exact: true });
  await box.getByRole("button", { name: "Contents" }).click();
  await expect(box.getByText("1 suggestion")).toHaveCount(2);
});

test("on a task, the bar doesn't cover the table of contents", async ({ page, request }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  const project = await agent(request, "projects", { title: resourceName(testInfo, "Reviewed project") });
  const title = resourceName(testInfo, "Reviewed task");
  const task = await agent(request, "tasks", { project: project.id, kind: "work", title, description: MARKDOWN });
  await agent(request, "suggest", { task: task.id, action: "insert", markdown: "Added" });
  await page.goto("/");
  await page.getByRole("combobox", { name: "Search workspace" }).fill(title);
  await page.getByRole("option", { name: title }).click();
  await page.getByRole("button", { name: "Next suggestion" }).click();
  await expect(inserted(page)).toBeInViewport();
  const above = (await bar(page).boundingBox())!;
  const rail = (await page.getByRole("navigation", { name: "On this page" }).boundingBox())!;
  expect(rail.y).toBeGreaterThanOrEqual(above.y + above.height);
});

test("going to one inside a closed toggle opens it", async ({ page, request }, testInfo) => {
  const title = resourceName(testInfo, "Folded away");
  const { id } = await agent(request, "pages", { title, markdown: "# Notes\n\nHidden line." });
  const read = await request.get(`/api/agent/page/${id}?anchors=true`, { headers: agentHeaders("builder") });
  const target = /Hidden line\. \^([\w-]+)/.exec(((await read.json()) as { markdown: string }).markdown)![1]!;
  await agent(request, "suggest", { page: id, action: "delete", target });
  await page.goto("/");
  await page.getByRole("link", { name: title, exact: true }).first().click();
  await expect(text(page, "Hidden line.")).toBeVisible();

  // Agents can't make toggles, so the line is moved into one as the editor would.
  const line = (await page.locator(`.editor-body [data-block^="${target}"]`).getAttribute("data-block"))!;
  const suggestion = (await page.locator(".editor-body [data-block]").last().getAttribute("data-block"))!;
  const pageId = new URL(page.url()).pathname.split("/").at(-1)!;
  const toggle = { id: crypto.randomUUID(), type: "toggle", content: [{ text: "More" }] };
  const batch = [
    { op: "insert", block: toggle, parentId: pageId, afterId: suggestion },
    { op: "move", id: line, parentId: toggle.id, afterId: null },
    { op: "move", id: suggestion, parentId: toggle.id, afterId: line },
  ];
  const saved = await page.request.post("/api/edits", { data: { surface: "page", id: pageId, batch } });
  expect(await saved.json()).toMatchObject({ ok: true });
  await page.reload();
  await expect(page.getByText("1 suggestion to review")).toBeVisible();
  await expect(text(page, "Hidden line.")).toBeHidden();
  await page.getByRole("button", { name: "Next suggestion" }).click();
  await expect(text(page, "Hidden line.")).toBeVisible();
});
