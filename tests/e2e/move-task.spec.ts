import { expect, test } from "@playwright/test";

import { agent, openNewTask, resourceName } from "./helpers";

/**
 * Spec coverage:
 * - task-screen: Moving a task (Moving promoted work)
 */

test("a task moves to another project with its lineage", async ({ page, request }, testInfo) => {
  const target = resourceName(testInfo, "Right project");
  await agent(request, "projects", { title: target });
  const id = await openNewTask(page, resourceName(testInfo, "Wrong project"), "Misplaced idea", "exploration");
  await agent(request, `task/${id}/transition`, { name: "promote", title: "Misplaced work" });

  await page.getByRole("button", { name: "Move…" }).click();
  const dialog = page.getByRole("dialog", { name: "Move this exploration" });
  await expect(dialog).toContainText("Its lineage moves with it: 1 other task.");
  await dialog.getByRole("combobox", { name: "Project" }).click();
  await page.getByRole("option", { name: target }).click();
  await dialog.getByRole("button", { name: "Move", exact: true }).click();
  await expect(dialog).toHaveCount(0);

  // The page stays, under its new project.
  const project = page.getByRole("navigation", { name: /breadcrumb/i }).getByRole("link", { name: target });
  await expect(project).toBeVisible();
  await page.getByRole("tab", { name: "History" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: `Moved to ${target}` })).toHaveCount(1);
  await page.goto(`${await project.getAttribute("href")}/work`);
  await expect(page.getByRole("link", { name: "Misplaced work" })).toBeVisible();
});
