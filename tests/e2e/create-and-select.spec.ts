import { expect, test } from "@playwright/test";

import { agent, openHomeDialog, resourceName } from "./helpers";

test("create work from a project home and exploration from its list", async ({ page }, testInfo) => {
  const title = resourceName(testInfo, "Create tasks");
  await page.goto("/");
  const project = await openHomeDialog(page, "New project");
  await project.getByRole("textbox", { name: "Title" }).fill(title);
  await project.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page).toHaveURL(/\/projects\/[^/]+$/);
  const projectPath = new URL(page.url()).pathname;
  await expect(page.getByRole("status", { name: "Saved" }).locator("svg")).toBeVisible();
  await page.getByRole("button", { name: "New task", exact: true }).click();
  await expect(page.getByRole("menuitem")).toHaveText(["New exploration", "New update", "New work", "New chore"]);
  await page.getByRole("menuitem", { name: "New update" }).click();
  const update = page.getByRole("dialog", { name: "New update" });
  await expect(update.getByRole("status")).toContainText("no done work yet");
  await expect(update.getByRole("button", { name: "Create", exact: true })).toBeDisabled();
  await update.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "New task", exact: true }).click();
  await page.getByRole("menuitem", { name: "New work" }).click();
  const work = page.getByRole("dialog", { name: "New work" });
  await work.getByRole("textbox", { name: "Title" }).fill("Dig the beds");
  await work.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page).toHaveURL(/\/tasks\/[^/]+$/);
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveText("Dig the beds");

  await page.goto(`${projectPath}/explorations`);
  await page.getByRole("button", { name: "New exploration" }).click();
  const exploration = page.getByRole("dialog", { name: "New exploration" });
  await exploration.getByRole("textbox", { name: "Title" }).fill("Prune in winter");
  await exploration.getByRole("button", { name: "Create", exact: true }).click();
  await expect(exploration).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Prune in winter" })).toBeVisible();
  await expect(page.getByPlaceholder("Search explorations by title or state")).toBeVisible();
});

test("click a divider to select and delete it, then undo", async ({ page, request }, testInfo) => {
  const title = resourceName(testInfo, "Selectable divider");
  await agent(request, "pages", { title, markdown: "Before\n\n---\n\nAfter" });
  await page.goto("/");
  await page.getByRole("link", { name: title, exact: true }).first().click();
  const divider = page.locator(".editor-body [data-block]").filter({ has: page.locator("hr") });
  await divider.locator("hr").click();
  await expect(divider).toHaveAttribute("data-selected", "true");
  await page.keyboard.press("Backspace");
  await expect(divider).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect(divider).toHaveCount(1);
});

