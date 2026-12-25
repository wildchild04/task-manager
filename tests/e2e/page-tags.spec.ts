import { expect, type Page, test } from "@playwright/test";

import { agent, createWorkspacePage, openNewTask, resourceName } from "./helpers";

/**
 * Spec coverage:
 * - page-tags: Tag picker (add several, cancel, remove, refuse, a task's fixed kind, a project, live updates)
 * - app-shell: Global search (by tag)
 */

const picker = (page: Page) => page.getByRole("group", { name: "Tags", exact: true });
const tags = (page: Page) => picker(page).locator(".MuiChip-label");
const removeTag = (page: Page, tag: string) =>
  picker(page).locator(".MuiChip-root").filter({ hasText: tag }).locator(".MuiChip-deleteIcon").click();

async function openDialog(page: Page) {
  await picker(page).getByRole("button", { name: "Add tag" }).click();
  const dialog = page.getByRole("dialog", { name: "Add tags" });
  const search = dialog.getByRole("combobox", { name: "Find or add a tag" });
  await expect(search).toBeFocused();
  return { dialog, search, collected: dialog.getByRole("group", { name: "Tags to add" }).locator(".MuiChip-label") };
}

test("adds, cancels and removes tags on a page, which others see and search finds", async ({ page, context }, testInfo) => {
  const title = resourceName(testInfo, "Restart the fleet");
  const topic = `topic-${Date.now()}-${testInfo.project.name}`;
  await createWorkspacePage(page, title);
  const other = await context.newPage();
  await other.goto(page.url());
  await expect(picker(other)).toBeVisible();

  const { dialog, search, collected } = await openDialog(page);
  await search.pressSequentially("  Runbook");
  await search.press("Enter");
  await expect(search).toBeFocused();
  // A suggestion, chosen from the list: the page keeps one kind.
  await search.pressSequentially("how");
  await page.getByRole("option", { name: "how-to" }).click();
  await expect(collected).toHaveText(["how-to"]);
  await search.pressSequentially(topic);
  await search.press("Enter");
  await expect(collected).toHaveText(["how-to", topic]);
  await expect(tags(page)).toHaveCount(0);
  await dialog.getByRole("button", { name: "Add tags" }).click();
  await expect(dialog).toBeHidden();
  await expect(tags(page)).toHaveText(["how-to", topic]);
  await expect(tags(other)).toHaveText(["how-to", topic]);

  const again = await openDialog(page);
  await again.search.pressSequentially("design");
  await again.search.press("Enter");
  await again.dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(again.dialog).toBeHidden();

  await removeTag(page, "how-to");
  await expect(tags(page)).toHaveText([topic]);
  await page.reload();
  await expect(tags(page)).toHaveText([topic]);

  await page.getByRole("combobox", { name: "Search workspace" }).fill(topic.slice(0, -2));
  await expect(page.getByRole("option", { name: new RegExp(`Restart the fleet.*Tag: ${topic}`) })).toBeVisible();
});

test("says why a tag is refused, and keeps what was typed", async ({ page }, testInfo) => {
  await createWorkspacePage(page, resourceName(testInfo, "Refusals"));
  const { dialog, search } = await openDialog(page);
  await search.pressSequentially("one, two");
  await search.press("Enter");
  await expect(dialog.getByRole("alert")).toContainText("can't have a comma");
  await expect(search).toHaveValue("one, two");
});

test("shows a task's kind as fixed, and its project's name, on the description only", async ({ page }, testInfo) => {
  const project = resourceName(testInfo, "Tagged");
  await openNewTask(page, project, "Tagged task");
  const name = project.toLowerCase().replace(/\s+/g, " ");
  await expect(tags(page)).toHaveText(["work", name]);
  await expect(picker(page).locator(".MuiChip-root").first().locator(".MuiChip-deleteIcon")).toHaveCount(0);

  const { dialog, search } = await openDialog(page);
  // Typed text needs no Enter.
  await search.pressSequentially("runbook");
  await search.press("Tab");
  await dialog.getByRole("button", { name: "Add tags" }).click();
  await expect(dialog.getByRole("alert")).toContainText("kind of document");
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("tab", { name: "History" }).click();
  await expect(picker(page)).toBeHidden();
});

test("tags a project's home page", async ({ page, request }, testInfo) => {
  const title = resourceName(testInfo, "Tag project");
  await agent(request, "projects", { title });
  await page.goto("/");
  await page.getByRole("link", { name: title }).first().click();
  await expect(tags(page)).toHaveText([title.toLowerCase()]);
  await expect(picker(page).getByRole("button", { name: "Add tag" })).toBeVisible();
  await removeTag(page, title.toLowerCase());
  await expect(tags(page)).toHaveCount(0);
});
