import { expect, type Page, test } from "@playwright/test";

import { openHomeDialog, paragraphs, resourceName, writeParagraphs } from "./helpers";

/**
 * Spec coverage:
 * - task-templates: Templates screen, Templates in the create dialogs, Creating from a template
 */

async function createTemplate(page: Page, name: string, appliesTo: string, prefix: string, body: string[]) {
  await page.goto("/templates");
  const dialog = page.getByRole("dialog", { name: "New template" });
  await expect(async () => {
    await page.getByRole("button", { name: "New template" }).click();
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await dialog.getByRole("textbox", { name: "Name" }).fill(name);
  await choose(page, dialog, "Applies to", appliesTo);
  await dialog.getByRole("textbox", { name: "Title prefix" }).fill(prefix);
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page).toHaveURL(/\/templates\/[^/]+$/);
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  await writeParagraphs(page, body);
  await expect(page.locator(".save-status")).toHaveAccessibleName("Saved");
}

async function choose(page: Page, within: ReturnType<Page["getByRole"]> | Page, label: string, option: string) {
  await within.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

async function createProject(page: Page, title: string) {
  await page.goto("/");
  const dialog = await openHomeDialog(page, "New project");
  await dialog.getByRole("textbox", { name: "Title" }).fill(title);
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page).toHaveURL(/\/projects\/[^/]+$/);
  return new URL(page.url()).pathname;
}

test("work starts from a template, which can then change or go without changing it", async ({ page }, testInfo) => {
  const name = resourceName(testInfo, "Bug");
  const project = await createProject(page, resourceName(testInfo, "Templated"));
  await createTemplate(page, name, "Work", "[bug]", ["Steps to reproduce", "Expected"]);
  await page.reload();
  await expect(paragraphs(page)).toHaveText(["Steps to reproduce", "Expected"]);

  await page.goto(`${project}/work`);
  const dialog = page.getByRole("dialog", { name: "New work" });
  await expect(async () => {
    await page.getByRole("button", { name: "New work", exact: true }).click();
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await expect(dialog.getByRole("combobox", { name: "Template" })).toHaveText("Blank");
  await dialog.getByRole("textbox", { name: "Title" }).fill("Login fails");
  await choose(page, dialog, "Template", name);
  await expect(dialog.getByText('Puts "[bug]" in front of the title')).toBeVisible();
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await page.getByRole("link", { name: "[bug] Login fails" }).click();
  await expect(paragraphs(page)).toHaveText(["Steps to reproduce", "Expected"]);
  const task = page.url();

  // Changing what it applies to moves it to the other dialog.
  await page.goto("/templates");
  await page.getByRole("link", { name }).click();
  await expect(page.locator(".page-editor")).toBeVisible();
  await choose(page, page, "Applies to", "Chores");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByRole("form", { name: "Template details" }).getByRole("status")).toHaveText("Saved");
  await page.goto(`${project}/chores`);
  const choreDialog = page.getByRole("dialog", { name: "New chore" });
  await expect(async () => {
    await page.getByRole("button", { name: "New chore", exact: true }).click();
    await expect(choreDialog).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await choreDialog.getByRole("combobox", { name: "Template" }).click();
  await expect(page.getByRole("option", { name, exact: true })).toBeVisible();

  await page.goto("/templates");
  const deletion = page.getByRole("dialog", { name: `Delete "${name}"?` });
  await expect(async () => {
    await page.getByRole("button", { name: `Delete ${name}` }).click();
    await expect(deletion).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await expect(deletion).toContainText("already created from it are kept");
  await deletion.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("link", { name })).toHaveCount(0);

  // Firefox aborts this while the redirect after deleting is still finishing.
  await expect(() => page.goto(task)).toPass();
  await expect(paragraphs(page)).toHaveText(["Steps to reproduce", "Expected"]);
});

test("without templates for what's being created, the dialog doesn't offer any", async ({ page }) => {
  // The other tests here make templates for work, chores and pages only.
  await page.goto(`${await createProject(page, "Untemplated")}/explorations`);
  const dialog = page.getByRole("dialog", { name: "New exploration" });
  await expect(async () => {
    await page.getByRole("button", { name: "New exploration", exact: true }).click();
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await expect(dialog.getByRole("textbox", { name: "Title" })).toBeVisible();
  await expect(dialog.getByRole("combobox", { name: "Template" })).toHaveCount(0);
});

test("pages and library documents start from a page template", async ({ page }, testInfo) => {
  const name = resourceName(testInfo, "Runbook");
  const project = await createProject(page, resourceName(testInfo, "Documented"));
  await createTemplate(page, name, "Pages", "Runbook:", ["When to use this"]);

  await page.goto("/");
  const dialog = await openHomeDialog(page, "New page");
  // A refused form keeps the chosen template.
  await dialog.getByRole("textbox", { name: "Title" }).fill(" ");
  await choose(page, dialog, "Template", name);
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(dialog.getByText("A page needs a title")).toBeVisible();
  await expect(dialog.getByRole("combobox", { name: "Template" })).toHaveText(name);
  await dialog.getByRole("textbox", { name: "Title" }).fill("Restart");
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page).toHaveURL(/\/pages\/[^/]+$/);
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveText("Runbook: Restart");
  await expect(paragraphs(page)).toHaveText(["When to use this"]);

  await page.goto(`${project}/library`);
  const documentDialog = page.getByRole("dialog", { name: "New document" });
  await expect(async () => {
    await page.getByRole("button", { name: "New document" }).click();
    await expect(documentDialog).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await documentDialog.getByRole("textbox", { name: "Title" }).fill("Deploy");
  await choose(page, documentDialog, "Template", name);
  await documentDialog.getByRole("button", { name: "Create", exact: true }).click();
  await page.locator('[data-page-shell="main"]').getByText("Runbook: Deploy").click();
  await expect(paragraphs(page)).toHaveText(["When to use this"]);
});
