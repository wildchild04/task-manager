import {
  Button,
  Chip,
  Link,
  Stack,
  Table,
  TableAddRow,
  type TableColumn,
  Tabs,
  Typography,
} from "@wildchild/design-system";
import { useEffect, useState } from "react";
import { data, Link as RouterLink, useFetcher, useNavigate } from "react-router";

import { NewTaskDialog } from "../components/new-task-dialog";
import { NotFound } from "../components/not-found";
import { isTaskListSlug } from "../lib/format";
import type { ActionResult } from "../lib/forms.server";
import { services } from "../lib/services.server";
import { createTaskAction, type TaskListView, type TaskRowView, taskListView } from "../lib/task-lists.server";
import type { Route } from "./+types/task-list";

export function loader({ params, request }: Route.LoaderArgs) {
  const state = new URL(request.url).searchParams.get("state");
  const view = isTaskListSlug(params.list) ? taskListView(services, params.projectId, params.list, state) : undefined;
  return view ? { view } : data({ view: null }, { status: 404 });
}

export async function action({ params, request }: Route.ActionArgs) {
  if (!isTaskListSlug(params.list)) throw data(null, { status: 404 });
  return createTaskAction(services, params.projectId, params.list, await request.formData());
}

export function meta({ data }: Route.MetaArgs) {
  return [{ title: data?.view ? `${data.view.list.title} · ${data.view.project.title}` : "Not found" }];
}

function columnsFor(view: TaskListView): TableColumn<TaskRowView>[] {
  const columns: TableColumn<TaskRowView>[] = [
    {
      id: "title",
      header: "Title",
      cell: (row) => (
        <Link component={RouterLink} to={`/tasks/${row.id}`} variant="standalone">
          {row.title}
        </Link>
      ),
    },
    {
      id: "state",
      header: "State",
      cell: (row) => <Chip label={row.stateLabel} color={row.stateColor} size="small" variant="outlined" />,
    },
  ];
  if (view.list.kind === "chore") {
    columns.push(
      {
        id: "urgent",
        header: "Urgency",
        cell: (row) => (row.urgent ? <Chip label="Urgent" color="error" size="small" /> : "Normal"),
      },
      { id: "due", header: "Due", cell: (row) => row.due ?? "—" },
    );
  }
  columns.push({ id: "updated", header: "Updated", cell: (row) => row.updated });
  return columns;
}

/**
 * Quick add by title, for explorations and work. What's typed also filters the
 * list (held by the list); it clears after each task is created.
 */
function QuickAdd({ singular, value, onChange }: { singular: string; value: string; onChange: (value: string) => void }) {
  const fetcher = useFetcher<ActionResult>();
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) onChange("");
  }, [fetcher.state, fetcher.data, onChange]);
  const error = fetcher.data && !fetcher.data.ok ? fetcher.data.fieldErrors.title : undefined;

  return (
    <fetcher.Form method="post">
      <TableAddRow
        name="title"
        value={value}
        onChange={onChange}
        ariaLabel={`New ${singular} title`}
        placeholder={`Add ${singular === "work" ? "work" : `an ${singular}`}…`}
        submitting={fetcher.state !== "idle"}
        helperText={error}
      />
    </fetcher.Form>
  );
}

export default function TaskList({ loaderData }: Route.ComponentProps) {
  const { view } = loaderData;
  const navigate = useNavigate();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [typed, setTyped] = useState("");
  if (!view) return <NotFound />;

  const usesDialog = view.list.kind === "update" || view.list.kind === "chore";
  const filter = usesDialog ? "" : typed.trim().toLowerCase();
  // Typing matches titles and state names ("to do", "in progress").
  const matches = (row: TaskRowView) => row.title.toLowerCase().includes(filter) || row.stateLabel.toLowerCase().includes(filter);
  const rows = filter ? view.rows.filter(matches) : view.rows;

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h1">{view.list.title}</Typography>
        <Button onClick={() => setDialogOpen(true)}>New {view.list.singular}</Button>
      </Stack>
      <Tabs
        ariaLabel="Filter by state"
        value={view.filter}
        options={view.filters}
        onChange={(value) => void navigate(`?state=${value}`)}
      />
      <Table
        rows={rows}
        columns={columnsFor(view)}
        getRowId={(row) => row.id}
        emptyState={
          filter ? `Nothing matches "${typed.trim()}". Press Enter to add it.` : `No ${view.list.title.toLowerCase()} here.`
        }
        addRow={usesDialog ? undefined : <QuickAdd singular={view.list.singular} value={typed} onChange={setTyped} />}
        addRowPosition="top"
      />
      {dialogOpen && <NewTaskDialog projectId={view.project.id} slug={view.list.slug} doneWork={view.doneWork} onClose={() => setDialogOpen(false)} />}
    </Stack>
  );
}
