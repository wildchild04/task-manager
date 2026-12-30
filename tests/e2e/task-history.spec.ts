import { expect, test } from "@playwright/test";

import { agent, openNewTask, resourceName } from "./helpers";

/**
 * Spec coverage:
 * - task-screen: Task history (Everything in the history)
 * - task-history: Recorded task events (Typing is one edit)
 */

test("a task's history shows edits made on its page and an agent's comment", async ({ page, request }, testInfo) => {
  const id = await openNewTask(page, resourceName(testInfo, "History project"), "Search", "work");
  const history = page.getByRole("tab", { name: "History" });
  // Every entry has its time; the page's other lists, such as the breadcrumbs, don't.
  const entries = page.getByRole("listitem").filter({ hasText: /\d{4}, \d{2}:\d{2}/ });

  await page.locator(".editor-empty").click();
  for (const text of ["One", " and two"]) {
    const saved = page.waitForResponse((response) => response.url().endsWith("/api/edits") && response.ok());
    await page.keyboard.type(text);
    await saved;
  }
  await history.click();
  await expect(entries.filter({ hasText: "Edited the description" })).toHaveCount(1);
  await expect(entries.filter({ hasText: /^Created/ })).toContainText("You");

  // Another's change shows without reloading.
  await agent(request, `task/${id}/comment`, { markdown: "On it" });
  await expect(entries.first()).toContainText("Commented");
  await expect(entries.first()).toContainText("builder");
  await expect(entries.first()).toContainText("On it");
});
