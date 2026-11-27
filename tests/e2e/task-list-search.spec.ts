import { expect, test } from "@playwright/test";

import { agentHeaders } from "./accounts";
import { agent, openHomeDialog, resourceName } from "./helpers";

test("task lists and project tabs retain their search query", async ({ page, request }, testInfo) => {
  const projectTitle = resourceName(testInfo, "Searchable project");
  await page.goto("/");
  const dialog = await openHomeDialog(page, "New project");
  await dialog.getByRole("textbox", { name: "Title" }).fill(projectTitle);
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page).toHaveURL(/\/projects\/[^/]+$/);
  const projectPath = new URL(page.url()).pathname.replace(/\/$/, "");
  const projects = await (await request.get("/api/agent/projects", { headers: agentHeaders() })).json();
  const projectId = projects.projects.find((project: { title: string }) => project.title === projectTitle).id;

  await agent(request, "tasks", { project: projectId, kind: "work", title: "Repair search index" });
  await agent(request, "tasks", { project: projectId, kind: "work", title: "Write release notes" });

  await page.goto(`${projectPath}/work`);
  const listSearch = page.getByPlaceholder("Search work by title or state");
  await page.waitForTimeout(500);
  await listSearch.fill("index");
  await expect(page).toHaveURL(/q=index/);
  await expect(page.getByRole("link", { name: "Repair search index" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Write release notes" })).toHaveCount(0);
  await page.reload();
  await expect(listSearch).toHaveValue("index");
  await expect(page.getByRole("link", { name: "Repair search index" })).toBeVisible();

  await page.goto(`${projectPath}?tab=work`);
  const tabSearch = page.getByRole("searchbox", { name: "Search work" });
  await tabSearch.fill("release");
  await expect(page).toHaveURL(/tab=work.*q=release|q=release.*tab=work/);
  await expect(page.getByRole("link", { name: "Write release notes" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Repair search index" })).toHaveCount(0);
});

test("Needs attention searches all matching items before applying its display limit", async ({ page, request }, testInfo) => {
  const projectTitle = resourceName(testInfo, "Attention search");
  await page.goto("/");
  const dialog = await openHomeDialog(page, "New project");
  await dialog.getByRole("textbox", { name: "Title" }).fill(projectTitle);
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page).toHaveURL(/\/projects\/[^/]+$/);
  const projects = await (await request.get("/api/agent/projects", { headers: agentHeaders() })).json();
  const projectId = projects.projects.find((project: { title: string }) => project.title === projectTitle).id;

  const needle = await agent(request, "tasks", { project: projectId, kind: "work", title: "Find this held task" });
  await agent(request, `task/${needle.id}/transition`, { name: "start" });
  for (let index = 0; index < 10; index += 1) {
    const task = await agent(request, "tasks", { project: projectId, kind: "work", title: `Other active task ${index}` });
    await agent(request, `task/${task.id}/transition`, { name: "start" });
  }

  await page.goto("/");
  const search = page.getByRole("searchbox", { name: "Search needs attention" });
  await search.fill("Find this");
  await expect(page.getByRole("link", { name: "Find this held task" })).toBeVisible();
  await expect(page.getByText(/and \d+ more/)).toHaveCount(0);
});
