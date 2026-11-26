import { expect, test } from "@playwright/test";

import { agentHeaders } from "./accounts";
import { resourceName } from "./helpers";

test("a human can release an agent-held work task for another agent to take over", async ({ page }, testInfo) => {
  const project = await (
    await page.request.post("/api/agent/projects", { headers: agentHeaders("builder"), data: { title: resourceName(testInfo, "Hold") } })
  ).json();
  const created = await (
    await page.request.post("/api/agent/tasks", {
      headers: agentHeaders("builder"),
      data: { project: project.id, kind: "work", title: "Take over" },
    })
  ).json();
  const listed = await (await page.request.get(`/api/agent/tasks?project=${project.id}`, { headers: agentHeaders("builder") })).json();
  const fullId = listed.tasks.find((task: { id: string }) => task.id === created.id)!.fullId as string;
  const started = await page.request.post(`/api/agent/task/${created.id}/transition`, {
    headers: agentHeaders("builder"),
    data: { name: "start" },
  });
  expect(await started.json()).toEqual({ ok: true, state: "in_progress" });
  expect(await (await page.request.get(`/api/agent/task/${created.id}`, { headers: agentHeaders("builder") })).json()).toMatchObject({ heldBy: "builder" });

  await page.goto(`/tasks/${fullId}`);
  await expect(page.getByText("Held by builder", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Release" }).click();
  await expect
    .poll(async () => (await (await page.request.get(`/api/agent/task/${created.id}`, { headers: agentHeaders("playwright") })).json()).heldBy)
    .toBeUndefined();
  await expect(page.getByText("Held by builder", { exact: true })).toBeHidden();
  await expect(page.getByText("In progress", { exact: true })).toBeVisible();

  const available = await (await page.request.get(`/api/agent/task/${created.id}`, { headers: agentHeaders("playwright") })).json();
  expect(available.transitions).toContain("start");
  await page.request.post(`/api/agent/task/${created.id}/transition`, { headers: agentHeaders("playwright"), data: { name: "start" } });
  const taken = await (await page.request.get(`/api/agent/task/${created.id}`, { headers: agentHeaders("builder") })).json();
  expect(taken.heldBy).toBe("playwright");
});
