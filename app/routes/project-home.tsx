import { Button, Chip, Link, List, Menu, Stack, Switch, Tabs, TextField, Typography } from "@wildchild/design-system";
import { useState } from "react";
import { data, Link as RouterLink, redirect, useNavigate, useSearchParams } from "react-router";

import { Blocks } from "../blocks/block-view";
import { MentionTargetsContext } from "../blocks/rich-text";
import { ActionSuggestionBars } from "../components/action-suggestion-bar";
import { DeleteProjectButton, DeleteProjectDialog } from "../components/delete-project";
import { NotFound } from "../components/not-found";
import { NewTaskDialog } from "../components/new-task-dialog";
import { allIds, PageTree } from "../components/page-tree";
import { TagPicker } from "../components/tag-picker";
import { PageEditor } from "../editor/page-editor";
import { pageTagsView } from "../lib/page-tags.server";
import { actionSuggestionItems } from "../lib/action-suggestions.server";
import { editablePage } from "../lib/page-edit.server";
import { useHydrated } from "../lib/use-hydrated";
import { TASK_LISTS, type TaskListSlug } from "../lib/format";
import { projectDeletion, projectHomeView, type ProjectTabId, type ProjectTabView } from "../lib/projects.server";
import { services } from "../lib/services.server";
import type { Route } from "./+types/project-home";

export function loader({ params }: Route.LoaderArgs) {
  const view = projectHomeView(services, params.projectId);
  const homePageId = services.projects.get(params.projectId)?.homePageId;
  return view && homePageId
    ? {
        view,
        editable: editablePage(services, "project", params.projectId) ?? null,
        deletion: projectDeletion(services, params.projectId)!,
        actions: actionSuggestionItems(services, homePageId),
        tags: pageTagsView(services, homePageId),
      }
    : data({ view: null, editable: null, deletion: null, actions: [], tags: null }, { status: 404 });
}

/** Deletes the project (`intent=delete-project`) with everything in it, and goes home. */
export async function action({ params, request }: Route.ActionArgs) {
  const form = await request.formData();
  if (form.get("intent") !== "delete-project" || !services.projects.get(params.projectId)) throw data(null, { status: 404 });
  services.projects.delete(params.projectId);
  return redirect("/");
}

export function meta({ data }: Route.MetaArgs) {
  return [{ title: data?.view?.project.title ?? "Not found" }];
}

type TabId = "description" | ProjectTabId | "library";

/** A task tab: its items with their marker and detail, and a link to the full list. */
function TaskTab({
  tab,
  showCompleted,
  onShowCompleted,
  query,
  onQueryChange,
}: {
  tab: ProjectTabView;
  showCompleted: boolean;
  onShowCompleted: (checked: boolean) => void;
  query: string;
  onQueryChange: (value: string) => void;
}) {
  const needle = query.trim().toLowerCase();
  const matches = (item: ProjectTabView["items"][number]) =>
    !needle || [item.title, item.detail, item.chip?.label].filter(Boolean).some((value) => value!.toLowerCase().includes(needle));
  const items = tab.items.filter(matches);
  const completed = tab.completed.filter(matches);
  const rows = (items: ProjectTabView["items"]) => items.map((item) => ({
    id: item.id,
    primary: <Link component={RouterLink} to={item.href} variant="standalone">{item.title}</Link>,
    secondary: item.detail,
    ...(item.chip ? { action: <Chip label={item.chip.label} color={item.chip.color} size="small" variant="outlined" /> } : {}),
  }));
  return (
    <Stack spacing={1}>
      <TextField
        ariaLabel={`Search ${tab.title.toLowerCase()}`}
        type="search"
        size="small"
        fullWidth
        value={query}
        placeholder={`Search ${tab.title.toLowerCase()}`}
        onChange={(event) => onQueryChange(event.target.value)}
      />
      <Switch label={`Show completed (${tab.completed.length})`} checked={showCompleted} onChange={onShowCompleted} />
      {items.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          {needle ? `No ${tab.title.toLowerCase()} match "${query.trim()}".` : `No ${showCompleted && completed.length ? "active " : ""}${tab.title.toLowerCase()} here.`}
        </Typography>
      ) : (
        <List dense items={rows(items)} />
      )}
      {showCompleted && completed.length > 0 && (
        <section aria-label="Completed">
          <Typography variant="h2">Completed</Typography>
          <List dense items={rows(completed)} />
        </section>
      )}
      <Link component={RouterLink} to={tab.listHref} variant="standalone">
        {`All ${tab.title.toLowerCase()} →`}
      </Link>
    </Stack>
  );
}

export default function ProjectHome({ loaderData }: Route.ComponentProps) {
  const { view, editable, deletion, actions, tags } = loaderData;
  const hydrated = useHydrated();
  const [statusSlot, setStatusSlot] = useState<HTMLElement | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [newTask, setNewTask] = useState<TaskListSlug | null>(null);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  if (!view) return <NotFound />;

  const documents = allIds(view.library).length;
  const label = (title: string, count: number) => (count ? `${title} (${count})` : title);
  const options: { value: TabId; label: string }[] = [
    { value: "description", label: "Description" },
    ...view.tabs.map((tab) => ({ value: tab.id, label: label(tab.title, tab.items.length) })),
    { value: "library", label: label("Library", documents) },
  ];
  const requested = searchParams.get("tab");
  const tab: TabId = options.some((o) => o.value === requested) ? (requested as TabId) : "description";
  const openTab = (value: string) =>
    setSearchParams(
      (params) => {
        if (value === "description") params.delete("tab");
        else params.set("tab", value);
        return params;
      },
      { replace: true, preventScrollReset: true },
    );
  const taskTab = view.tabs.find((t) => t.id === tab);
  const showCompleted = searchParams.get("completed") === "1";
  const query = searchParams.get("q") ?? "";
  const onShowCompleted = (checked: boolean) => setSearchParams((params) => {
    if (checked) params.set("completed", "1");
    else params.delete("completed");
    return params;
  }, { replace: true, preventScrollReset: true });
  const onQueryChange = (value: string) => setSearchParams((params) => {
    if (value) params.set("q", value);
    else params.delete("q");
    return params;
  }, { replace: true, preventScrollReset: true });

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline">
        <Typography variant="h1">{view.project.title}</Typography>
        <Stack direction="row" alignItems="center" spacing={1}>
          <Button onClick={(event) => setMenuAnchor(event.currentTarget)}>New task</Button>
          <Menu open={menuAnchor !== null} anchorEl={menuAnchor} onClose={() => setMenuAnchor(null)}
            options={(Object.keys(TASK_LISTS) as TaskListSlug[]).map((slug) => ({ value: slug, label: `New ${TASK_LISTS[slug].singular}` }))}
            onSelect={(value) => { setMenuAnchor(null); setNewTask(value as TaskListSlug); }} />
          <span ref={setStatusSlot} />
          {deletion && <DeleteProjectButton deletion={deletion} />}
        </Stack>
      </Stack>
      {newTask && <NewTaskDialog projectId={view.project.id} slug={newTask} doneWork={view.doneWork} onClose={() => setNewTask(null)} onCreated={(id) => void navigate(`/tasks/${id}`)} />}
      {/* An agent's suggested rename or deletion of the project, under its title and delete button. */}
      <ActionSuggestionBars
        items={actions}
        actions={["rename", "delete"]}
        confirmDelete={(props) => deletion && <DeleteProjectDialog deletion={deletion} {...props} />}
      />
      {/* Quick glance: what's to do, in progress, open and due. */}
      <Stack direction="row" spacing={1} useFlexGap wrap="wrap">
        {view.glance.map((chip) => (
          <Chip
            key={chip.label}
            label={chip.label}
            size="small"
            variant="outlined"
            {...(chip.color ? { color: chip.color } : {})}
          />
        ))}
      </Stack>
      <Tabs ariaLabel="Project sections" variant="scrollable" value={tab} options={options} onChange={openTab} />
      {tab === "description" && tags && <TagPicker key={tags.pageId} view={tags} />}
      {/* The description is edited in place; the editor stays mounted while other tabs are open. */}
      {hydrated && editable ? (
        <PageEditor key={editable.id} page={editable} statusSlot={statusSlot} hideBody={tab !== "description"} />
      ) : (
        tab === "description" &&
        (view.home && view.home.blocks.length > 0 ? (
          <article>
            <MentionTargetsContext.Provider value={view.home.mentions}>
              <Blocks blocks={view.home.blocks} />
            </MentionTargetsContext.Provider>
          </article>
        ) : (
          <Typography variant="body2" color="text.secondary">
            No description yet.
          </Typography>
        ))
      )}
      {taskTab && <TaskTab tab={taskTab} showCompleted={showCompleted} onShowCompleted={onShowCompleted} query={query} onQueryChange={onQueryChange} />}
      {tab === "library" && (
        <Stack spacing={1}>
          {view.library.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              The knowledge library is empty.
            </Typography>
          ) : (
            <PageTree ariaLabel="Knowledge library" nodes={view.library} activePageId={null} />
          )}
          <Link component={RouterLink} to={`/projects/${view.project.id}/library`} variant="standalone">
            Open the library →
          </Link>
        </Stack>
      )}
    </Stack>
  );
}
