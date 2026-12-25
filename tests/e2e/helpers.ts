import { type APIRequestContext, expect, type Page, type TestInfo } from "@playwright/test";

import { agentHeaders } from "./accounts";

export async function openHomeDialog(page: Page, name: "New page" | "New project") {
  const button = page.getByRole("heading", { name: "Home", exact: true }).locator("xpath=..").getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog", { name });
  // Retry only when the dialog has not opened; this avoids assuming a fixed
  // client-startup delay while testing the observable UI state.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    await button.click();
    try {
      await expect(dialog).toBeVisible({ timeout: 1_000 });
      return dialog;
    } catch {
      // The first click can land during hydration; retry once after it settles.
    }
  }
  await expect(dialog).toBeVisible();
  return dialog;
}

export async function createWorkspacePage(page: Page, title: string) {
  await page.goto("/");
  const dialog = await openHomeDialog(page, "New page");
  await dialog.getByRole("textbox", { name: "Title" }).fill(title);
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page).toHaveURL(/\/pages\/[^/]+$/);
  await expect(page.locator(".page-editor")).toBeVisible();
}

export async function saveTitle(page: Page, title: string) {
  const titleBox = page.getByRole("textbox", { name: "Title" });
  // A slash-created page navigates before the editor's document listeners have
  // necessarily attached. Retry the observable save, rather than sleeping and
  // risking text that the browser inserted but the editor never received.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await titleBox.click();
    await page.keyboard.press("ControlOrMeta+a");
    const saved = page.waitForResponse((response) => response.url().endsWith("/api/edits") && response.ok(), { timeout: 2_000 });
    await page.keyboard.type(title);
    try {
      await saved;
      await expect(titleBox).toHaveText(title);
      return;
    } catch {
      // The client was still hydrating; retry the actual editor operation.
    }
  }
  throw new Error("The new page title was not saved");
}

/** Moves the caret to its line's start. On a Mac, Home doesn't move it in Firefox; Cmd+← does in every browser. */
export async function caretToLineStart(page: Page) {
  await page.keyboard.press(process.platform === "darwin" ? "Meta+ArrowLeft" : "Home");
}

export async function writeParagraphs(page: Page, values: string[]) {
  await page.locator(".editor-empty").click();
  const first = page.locator('.editor-body .editable[data-type="paragraph"]');
  await first.click();
  for (const [index, value] of values.entries()) {
    await page.keyboard.type(value);
    if (index < values.length - 1) await page.keyboard.press("Enter");
  }
}

export const paragraphs = (page: Page) => page.locator('.editor-body .editable[data-type="paragraph"]');

// The web server is shared by Playwright projects, repeats and retries, so
// fixtures must identify each of those passes within the SQLite database.
export const resourceName = (testInfo: TestInfo, title: string) =>
  `${title} (${testInfo.project.name} repeat ${testInfo.repeatEachIndex} retry ${testInfo.retry})`;


/** Calls the agent API, as the MCP server does, and expects it to succeed. */
export async function agent(request: APIRequestContext, path: string, body: unknown): Promise<Record<string, any>> {
  const response = await request.post(`/api/agent/${path}`, { headers: agentHeaders("builder"), data: body });
  expect(response.ok(), await response.text()).toBe(true);
  return (await response.json()) as Record<string, any>;
}

/** Creates a project with one work task (or exploration), opens the task and returns its short ID for the agent API. */
export async function openNewTask(
  page: Page,
  project: string,
  title: string,
  kind: "work" | "exploration" = "work",
): Promise<string> {
  await page.goto("/");
  const dialog = await openHomeDialog(page, "New project");
  await dialog.getByRole("textbox", { name: "Title" }).fill(project);
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page).toHaveURL(/\/projects\/[^/]+$/);
  await page.goto(`${new URL(page.url()).pathname.replace(/\/$/, "")}/${kind === "work" ? "work" : "explorations"}`);
  await page.getByRole("button", { name: `New ${kind}`, exact: true }).click();
  const taskDialog = page.getByRole("dialog", { name: `New ${kind}` });
  await taskDialog.getByRole("textbox", { name: "Title" }).fill(title);
  await taskDialog.getByRole("button", { name: "Create", exact: true }).click();
  await page.getByRole("link", { name: title }).click();
  await expect(page).toHaveURL(/\/tasks\/[^/]+$/);
  await expect(page.locator(".page-editor")).toBeVisible();
  return new URL(page.url()).pathname.split("/").at(-1)!.slice(0, 8);
}
